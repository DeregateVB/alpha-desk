import { DAYS_PER_YEAR, GIANT_REVENUE, LISTING_SPARE, SPIN_OFF_GIANT, SPIN_OFF_PART, SPIN_OFF_RATE, TICKS_PER_DAY } from '../data/config'
import { STOCKS } from '../data/assets'
import { FIRST_NAMES, LAST_NAMES } from '../data/recruits'
import type { AccountState, AssetId, CompanyId, CompanyState, GameModifiers, GameState, ListingsState, ProductLine, StockDefinition } from '../types/game'
import { getResults } from './company'
import { findCompanyName, getStockGaps } from './founding'
import { getSector } from './goods'
import { findLeader } from './growth'
import { record } from './journal'
import { getMarket } from './listings'
import { computeEtfPrice } from './market'
import { getDealState } from './mergers'
import { getControl } from './ownership'
import { enter, takeFirm } from './rivalFirm'
import { createRolls } from './rng'
import { covers } from './staffMember'
import { goPublic } from './stockMarket'
import { isFeatureOn } from './switches'

/**
 * A listed company gives a part of its business its own stock. Everybody who holds the company gets
 * shares of the new one for nothing, and the old ones are worth as much less, so on that day nobody
 * wins or loses. It only happens where the market misses a stock, so there are never more than at
 * the start of the game.
 */

interface Plan {
  parentId: CompanyId
  line: ProductLine
  /** Of the sales of the company. */
  part: number
}

/** What a company could give up: a whole product, or some of the only one if it is a giant. */
function findPart({ lines, revenueAnnual }: CompanyState, isMissing: (line: ProductLine) => boolean): Omit<Plan, 'parentId'> | null {
  if (lines.length === 1 && revenueAnnual >= GIANT_REVENUE) {
    const [line] = lines
    return line && isMissing(line) ? { line, part: SPIN_OFF_GIANT } : null
  }
  const fitting = lines.filter((line) => line.share >= SPIN_OFF_PART.least && line.share <= SPIN_OFF_PART.most && isMissing(line))
  const [line] = fitting.sort((a, b) => a.share - b.share)
  return line ? { line, part: line.share } : null
}

function findPlans(state: GameState): Plan[] {
  const gaps = getStockGaps(state)
  // The same rule as for companies that go public: an industry may be a little fuller while others have nobody.
  const least = getMarket(state).stocks.length < STOCKS.length ? -LISTING_SPARE : 0
  const isMissing = (line: ProductLine) => (gaps.get(getSector({ lines: [line] }) ?? '') ?? least) > least
  return getMarket(state).stocks.flatMap(({ id }) => {
    const company = state.companies[id]
    if (!company || company.factory || company.ownerId !== null || company.lossDays > 0) return []
    if (getControl(state.companies, id) !== 'other' || getDealState(state, id) !== 'none') return []
    const found = getResults(state, company).profitAnnual > 0 ? findPart(company, isMissing) : null
    return found ? [{ parentId: id, ...found }] : []
  })
}

/** Two companies out of one. Together they sell, earn and owe as much as before. */
export function splitCompany(company: CompanyState, { line, part }: Pick<Plan, 'line' | 'part'>): { parent: CompanyState; child: Omit<CompanyState, 'name' | 'leader'> } {
  const others = company.lines.filter((other) => other !== line)
  const rest = others.length > 0 ? others.map((other) => ({ ...other, share: other.share / (1 - part) })) : company.lines
  const { fixedCostsAnnual } = company
  const scale = (share: number) => ({
    revenueAnnual: company.revenueAnnual * share,
    demandAnnual: company.demandAnnual * share,
    ...(fixedCostsAnnual !== undefined && { fixedCostsAnnual: fixedCostsAnnual * share }),
  })
  return {
    parent: { ...company, ...scale(1 - part), lines: rest },
    child: {
      ownerId: null,
      netMargin: company.netMargin,
      strain: company.strain,
      trust: company.trust,
      lines: [{ ...line, share: 1 }],
      workers: null,
      departments: {},
      lossDays: 0,
      ...(company.brand && { brand: company.brand }),
      ...scale(part),
    },
  }
}

/** What each old share turns into. */
interface Split {
  parentId: AssetId
  childId: AssetId
  /** New shares for each old one. */
  ratio: number
  /** Part of the old price that went to the new stock. */
  part: number
}

function splitAccount(account: AccountState, { parentId, childId, ratio, part }: Split): AccountState {
  const holding = account.holdings[parentId]
  if (!holding || holding.shares <= 0) return account
  return {
    ...account,
    holdings: {
      ...account.holdings,
      [parentId]: { ...holding, costBasis: holding.costBasis * (1 - part) },
      [childId]: { shares: holding.shares * ratio, costBasis: holding.costBasis * part },
    },
  }
}

/** Everything that a trading firm keeps about the stock. */
function splitFirm(state: GameState, split: Split, child: StockDefinition): GameState {
  const { parentId, childId, ratio, part } = split
  const kept = 1 - part
  const positions = state.desk.positions.flatMap((position) => {
    if (position.assetId !== parentId) return [position]
    const { thought, bar: _bar, isAway: _isAway, income: _income, ...plain } = position
    const trader = state.staff.find(({ id }) => id === position.traderId)
    const isAway = trader !== undefined && !covers(trader.assignment, child)
    return [
      { ...position, costBasis: position.costBasis * kept, ...(thought && { thought: { ...thought, price: thought.price * kept } }) },
      // It came by itself, so there is no thought behind it, and no fee.
      { ...plain, assetId: childId, shares: position.shares * ratio, costBasis: position.costBasis * part, costs: 0, ...(isAway && { isAway }) },
    ]
  })
  const reprice = (words: GameState['desk']['sold']): GameState['desk']['sold'] =>
    Object.fromEntries(
      Object.entries(words).map(([id, own]) => {
        const word = own[parentId]
        return [id, word ? { ...own, [parentId]: { ...word, price: word.price * kept } } : own]
      }),
    )
  const { sold, turnedDown } = state.desk
  return {
    ...state,
    accounts: { ...state.accounts, ...Object.fromEntries(Object.entries(state.accounts).map(([id, account]) => [id, splitAccount(account, split)])) },
    desk: { ...state.desk, positions, sold: reprice(sold), turnedDown: reprice(turnedDown) },
    automation: {
      ...state.automation,
      // Rules are judged by what is left in the stock that they chose.
      results: { ...state.automation.results, open: state.automation.results.open.map((order) => (order.assetId === parentId ? { ...order, total: order.total * kept } : order)) },
    },
    // The same bet on the old stock: a lower price to reach, and as many more shares.
    ...(state.options && {
      options: {
        ...state.options,
        contracts: state.options.contracts.map((contract) =>
          contract.assetId === parentId ? { ...contract, strike: contract.strike * kept, units: contract.units / kept } : contract,
        ),
      },
    }),
  }
}

/** A fund that held the old stock holds both now, and is worth the same. */
function splitFunds(state: GameState, { parentId, childId, part }: Split, priceBefore: number): ListingsState['funds'] {
  const { byId, etfs } = getMarket(state)
  const [parent, child] = [byId.get(parentId), byId.get(childId)]
  const price = state.assets[childId]?.price
  if (!parent || !child || !price) return state.listings.funds
  const funds = { ...state.listings.funds }
  for (const { id, constituents } of etfs) {
    const old = constituents.find(({ assetId }) => assetId === parentId)
    if (!old) continue
    const weight = (old.weight * (priceBefore / parent.basePrice) * part * child.basePrice) / price
    funds[id] = [...constituents, { assetId: childId, weight }]
  }
  return funds
}

/** Null if it cannot be done, such as for a part that would be worth more than most of the company. */
export function spinOff(state: GameState, { parentId, line, part: salesPart }: Plan, childId: CompanyId, roll: () => number): GameState | null {
  const company = state.companies[parentId]
  const asset = state.assets[parentId]
  const def = getMarket(state).byId.get(parentId)
  const sector = getSector({ lines: [line] })
  const name = sector && findCompanyName(state, sector, [roll(), roll(), roll()])
  if (!company || !asset || def?.kind !== 'stock' || !name) return null

  const { parent, child } = splitCompany(company, { line, part: salesPart })
  const choose = (names: readonly string[]) => names[Math.floor(roll() * names.length)] ?? ''
  const { leader } = findLeader(Math.floor(roll() * 4294967296))
  const founder = `${choose(FIRST_NAMES)} ${choose(LAST_NAMES)}`
  const newcomer: CompanyState = { ...child, name, leader, origin: { id: 'spin-off', founder, other: company.name, tick: state.tick } }
  const listed = goPublic({ ...state, companies: { ...state.companies, [parentId]: parent, [childId]: newcomer } }, childId)
  if (!listed.ok) return null

  let next = listed.state
  const childDef = getMarket(next).byId.get(childId)
  if (childDef?.kind !== 'stock') return null
  const shares = childDef.company.sharesOutstanding
  const ratio = shares / def.company.sharesOutstanding
  const part = (ratio * (next.assets[childId]?.price ?? 0)) / asset.price
  if (!(part > 0) || part > 2 * SPIN_OFF_PART.most * (1 - salesPart)) return null
  const split: Split = { parentId, childId, ratio, part }

  const { reports, assets } = next
  const report = reports[parentId]
  next = splitFirm(
    {
      ...next,
      assets: { ...assets, [parentId]: { ...asset, price: asset.price * (1 - part), history: asset.history.map((price) => price * (1 - part)) } },
      // Investors know which sales went away, so nobody takes it for a loss of customers.
      reports: report
        ? { ...reports, [parentId]: { ...report, revenueAnnual: report.revenueAnnual * (1 - salesPart), profitAnnual: report.profitAnnual * (1 - salesPart), troubleAnnual: report.troubleAnnual * (1 - salesPart) } }
        : reports,
      // Whoever buys that product now gets it from the new company.
      trade: next.trade.map((contract) =>
        contract.supplierId === parentId && contract.goodId === line.goodId && !parent.lines.some(({ goodId }) => goodId === line.goodId) ? { ...contract, supplierId: childId } : contract,
      ),
    },
    split,
    childDef,
  )
  next = { ...next, listings: { ...next.listings, funds: splitFunds(next, split, asset.price) } }
  const list = next.rivals.list.map((rival) => ({ ...rival, firm: takeFirm(splitFirm(enter(next, rival.firm), split, childDef)) }))
  next = { ...next, rivals: { ...next.rivals, list } }
  // The prices of funds are the same as before, up to what rounding does.
  const { byId, etfs } = getMarket(next)
  const settled = { ...next.assets }
  for (const fund of etfs) {
    const own = settled[fund.id]
    if (own && fund.constituents.some(({ assetId }) => assetId === childId)) settled[fund.id] = { ...own, price: computeEtfPrice(fund, next.assets, byId) }
  }
  return record({ ...next, assets: settled }, { kind: 'spunOff', subjectId: childId, label: `${name} is a company of its own now`, targetId: parentId })
}

/** Once per market day: while the market misses stocks, maybe one comes out of another company. */
export function runSpinOffs(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const missing = STOCKS.length - getMarket(state).stocks.length
  if (missing <= 0 || !isFeatureOn('founding')) return state
  // Numbers of its own, so a day without one changes nothing else in the world.
  const roll = createRolls(`spin-off-${state.seed}-${state.tick}`)
  if (roll() >= (SPIN_OFF_RATE * missing) / DAYS_PER_YEAR) return state
  const plans = findPlans(state)
  const plan = plans[Math.floor(roll() * plans.length)]
  return (plan && spinOff(state, plan, `spun-${state.tick / TICKS_PER_DAY}`, roll)) ?? state
}
