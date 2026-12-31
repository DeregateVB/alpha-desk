import {
  BANKRUPTCY_LOSS_DAYS,
  FORMER_STOCKS_KEPT,
  IPO_BETA,
  IPO_SHARE_PRICE,
  IPO_VOLATILITY,
  TICKS_PER_DAY,
} from '../data/config'
import type {
  AccountId,
  AccountState,
  AssetId,
  CompanyId,
  EventTarget,
  CompanyState,
  Constituent,
  EtfDefinition,
  GameModifiers,
  GameState,
  Holding,
  ListingsState,
  StockListing,
} from '../types/game'
import { ASSETS_BY_ID } from '../data/assets'
import type { ActionResult } from './actions'
import { releaseBosses } from './bossStage'
import { getLastingProfit, getResults } from './company'
import { settleOptionsOn, settlePositions, swapPositions } from './desk'
import { getMainGood, getSector } from './goods'
import { getPassingTrouble } from './companyEffects'
import { getPassingCosts, getUsualPriceEarnings } from './investors'
import { refillFund } from './fundMembers'
import { enter, takeFirm } from './rivalFirm'
import { record } from './journal'
import { getMarket } from './listings'
import { computeEtfPrice } from './market'
import { getStory } from './origins'
import { getControl } from './ownership'
import { judgeLeaving } from './ruleResults'
import { inheritContracts } from './tradeContracts'

/**
 * Companies that join and leave the stock market. Everything that can hold or
 * watch a stock is settled in `LEAVING_STEPS`, one step per system.
 */

const BILLION = 1_000_000_000

/**
 * Lists the shares of a company that already exists, at a price that fits its
 * earnings. The same function serves the player and everyone else. It moves no
 * money: that is up to the caller. `floatShare` is the part of the shares that can be
 * traded, and all of them if it is missing.
 */
export function goPublic(
  state: GameState,
  companyId: CompanyId,
  floatShare?: number,
): ActionResult {
  const company = Object.hasOwn(state.companies, companyId) ? state.companies[companyId] : undefined
  if (!company) return { ok: false, error: 'Unknown company.' }
  const market = getMarket(state)
  if (market.byId.has(companyId)) return { ok: false, error: `${company.name} is already listed.` }

  const product = getMainGood(company)
  const sector = getSector(company)
  if (!product || !sector) return { ok: false, error: `${company.name} makes nothing to invest in.` }
  const { revenueAnnual, netMargin } = company
  const profit = getLastingProfit(state, company)
  if (profit <= 0 || revenueAnnual * netMargin <= 0) {
    return { ok: false, error: `${company.name} has to earn a profit first.` }
  }

  const priceEarnings = getUsualPriceEarnings(state, sector)
  // The base price belongs to the plain business, which may do better or worse now.
  const price = IPO_SHARE_PRICE
  const expectedProfit = profit + getPassingCosts(getPassingTrouble(company))
  const basePrice = (price * revenueAnnual * netMargin) / expectedProfit
  const listing: StockListing = {
    id: companyId,
    ticker: makeTicker(state, company.name),
    name: company.name,
    sector,
    product,
    basePrice,
    price,
    marketCapBn: (priceEarnings * revenueAnnual * netMargin) / BILLION,
    priceEarnings,
    netMargin,
    volatility: IPO_VOLATILITY,
    beta: IPO_BETA,
    dividendYield: 0,
    ...(floatShare !== undefined && { floatShare }),
  }
  const next: GameState = {
    ...state,
    listings: { ...state.listings, added: [...state.listings.added, listing] },
    assets: { ...state.assets, [companyId]: { price, history: [price], moves: {} } },
  }
  const story = getStory(company)
  return {
    ok: true,
    state: record(next, {
      kind: 'listed',
      subjectId: companyId,
      label: story ? `New on the stock market: ${story.headline}` : 'New on the stock market',
      targetId: companyId,
    }),
  }
}

/** Four letters from the name. A number makes it unique, also among former stocks. */
function makeTicker(state: GameState, name: string): string {
  const taken = new Set([
    ...getMarket(state).assets.map((def) => def.ticker),
    ...Object.values(state.listings.removed).map(({ ticker }) => ticker),
  ])
  const base = name.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'CO'
  let ticker = base
  for (let n = 2; taken.has(ticker); n++) ticker = `${base.slice(0, 3)}${n}`
  return ticker
}

/** A stock that leaves, and what each share pays out. */
interface Leaving {
  assetId: AssetId
  sector: string
  payout: number
  /** Shares of another company instead of money, for each share. */
  swap?: { assetId: AssetId; ratio: number }
  /** For an account that gets something else than everyone. */
  getPayout: (accountId: AccountId) => number
}

type LeavingStep = (state: GameState, leaving: Leaving) => GameState

/** Traders close their positions, so the result counts for them. */
const settleDesk: LeavingStep = (state, { assetId, swap, getPayout }) =>
  swap ? swapPositions(state, assetId, swap) : settlePositions(state, assetId, getPayout)

/** Calls and puts end with the stock, at what its shares are paid out with or exchanged for. */
const settleContracts: LeavingStep = (state, { assetId, swap, getPayout }) =>
  settleOptionsOn(state, assetId, swap ? () => state.assets[assetId]?.price ?? 0 : getPayout)

/** Every account gets the payout for all its shares, and dividends earned so far. */
const settleAccounts: LeavingStep = (state, { assetId, swap, getPayout }) => {
  const accounts = { ...state.accounts }
  for (const account of Object.values(state.accounts)) {
    const holding = account.holdings[assetId]
    accounts[account.id] =
      swap && holding && holding.shares > 0
        ? addShares(settleAccount(account, assetId, holding.costBasis / holding.shares), swap, holding)
        : settleAccount(account, assetId, getPayout(account.id))
  }
  return { ...state, accounts }
}

/** New shares for old ones. The money that they cost stays the same, so there is no result yet. */
function addShares(
  account: AccountState,
  { assetId, ratio }: NonNullable<Leaving['swap']>,
  { shares, costBasis }: Holding,
): AccountState {
  const own = account.holdings[assetId]
  return {
    ...account,
    cash: account.cash - costBasis,
    holdings: {
      ...account.holdings,
      [assetId]: {
        shares: (own?.shares ?? 0) + shares * ratio,
        costBasis: (own?.costBasis ?? 0) + costBasis,
      },
    },
  }
}

function settleAccount(account: AccountState, assetId: AssetId, payout: number): AccountState {
  const { [assetId]: holding, ...holdings } = account.holdings
  const { [assetId]: accrued = 0, ...accruedDividends } = account.accruedDividends
  const received = (holding?.shares ?? 0) * payout
  return {
    ...account,
    cash: account.cash + received + accrued,
    holdings,
    accruedDividends,
    stats: {
      ...account.stats,
      totalDividends: account.stats.totalDividends + accrued,
      realizedPnl: account.stats.realizedPnl + received - (holding?.costBasis ?? 0),
    },
  }
}

/** A fund loses what its shares lost, then buys what else fits: by its rule, or the next largest stock. */
const settleFunds: LeavingStep = (state, leaving) => {
  const funds = { ...state.listings.funds }
  const assets = { ...state.assets }
  const { byId } = getMarket(state)
  for (const fund of getMarket(state).etfs) {
    if (fund.constituents.some(({ assetId }) => assetId === leaving.assetId)) {
      const constituents = replaceConstituent(state, fund, leaving)
      funds[fund.id] = constituents
      // At once, so nobody can trade at the old price.
      const asset = assets[fund.id]
      const price = computeEtfPrice({ ...fund, constituents }, state.assets, byId)
      if (asset) assets[fund.id] = { ...asset, price }
    }
  }
  return { ...state, assets, listings: { ...state.listings, funds } }
}

/**
 * Weights count shares at base prices, so buying at today's price has to divide by
 * the growth since then. That way the fund's own price does not jump.
 */
function replaceConstituent(
  state: GameState,
  { constituents, rule }: EtfDefinition,
  { assetId: goneId, sector, payout }: Leaving,
): Constituent[] {
  const market = getMarket(state)
  const getGrowth = (id: AssetId) =>
    (state.assets[id]?.price ?? 0) / (market.byId.get(id)?.basePrice ?? 1)
  const gone = constituents.find(({ assetId }) => assetId === goneId)
  const rest = constituents.filter(({ assetId }) => assetId !== goneId)
  if (!gone) return rest

  const getSize = (id: AssetId, shares: number) => (state.assets[id]?.price ?? 0) * shares
  const [next] = market.stocks
    .filter(({ id }) => id !== goneId && !rest.some(({ assetId }) => assetId === id))
    .sort(
      (a, b) =>
        Number(b.sector === sector) - Number(a.sector === sector) ||
        getSize(b.id, b.company.sharesOutstanding) - getSize(a.id, a.company.sharesOutstanding),
    )
  const left = rest.reduce((sum, { assetId, weight }) => sum + weight * getGrowth(assetId), 0)
  const value = left + gone.weight * (payout / (market.byId.get(goneId)?.basePrice ?? 1))
  if (value <= 0) return rest
  if (rule) return refillFund(state, rule, value, goneId)

  const total = constituents.reduce((sum, { weight }) => sum + weight, 0)
  const share = next ? gone.weight / total : 0
  const kept = left > 0 ? (value * (1 - share)) / left : 0
  const result = rest.map((c) => ({ ...c, weight: c.weight * kept }))
  if (next) {
    const amount = left > 0 ? value * share : value
    result.push({ assetId: next.id, weight: amount / getGrowth(next.id) })
  }
  return result
}

/** Whoever covered only this stock covers its sector from now on, or the stock that they got for it. */
const settleStaff: LeavingStep = (state, { assetId, swap, sector }) => ({
  ...state,
  staff: state.staff.map((member) =>
    member.assignment.scope === 'ticker' && member.assignment.assetId === assetId
      ? { ...member, assignment: swap ? { scope: 'ticker', assetId: swap.assetId } : { scope: 'sector', sector } }
      : member,
  ),
})

/** A rule for only this stock stays, but the player has to look at it first. */
const settleRules: LeavingStep = (state, { assetId, sector }) => ({
  ...state,
  automation: {
    ...state.automation,
    rules: state.automation.rules.map((rule) =>
      rule.target.scope === 'ticker' && rule.target.assetId === assetId
        ? { ...rule, enabled: false, target: { scope: 'sector', sector } }
        : rule,
    ),
  },
})

/** What a rule bought or sold is judged now, because later there is no price. */
const settleRuleOrders: LeavingStep = (state, { assetId, payout }) => judgeLeaving(state, assetId, payout)

const settleEvents: LeavingStep = (state, { assetId }) => {
  const stays = ({ target }: { target: EventTarget }) =>
    target.reach !== 'company' || target.assetId !== assetId
  const { active, upcoming } = state.events
  return {
    ...state,
    events: { ...state.events, active: active.filter(stays), upcoming: upcoming.filter(stays) },
    tips: { ...state.tips, tips: state.tips.tips.filter(stays) },
  }
}

const settleReports: LeavingStep = (state, { assetId }) => {
  const { [assetId]: _gone, ...reports } = state.reports
  return { ...state, reports }
}

/**
 * A stock of the registry has to stay, or it would be back on the market. Of the others
 * only the latest matter, or a save would grow for as long as the game goes on.
 */
function forgetOldest(removed: ListingsState['removed']): ListingsState['removed'] {
  const newcomers = Object.keys(removed).filter((id) => !ASSETS_BY_ID.has(id))
  const old = new Set(newcomers.slice(0, Math.max(0, newcomers.length - FORMER_STOCKS_KEPT)))
  return old.size === 0
    ? removed
    : Object.fromEntries(Object.entries(removed).filter(([id]) => !old.has(id)))
}

/** Runs last, because the other steps still need to look the stock up. */
const removeListing: LeavingStep = (state, { assetId }) => {
  const { [assetId]: _gone, ...assets } = state.assets
  const def = getMarket(state).byId.get(assetId)
  const { added, removed, boughtBack } = state.listings
  const { [assetId]: _shares, ...others } = boughtBack ?? {}
  return {
    ...state,
    assets,
    listings: {
      ...state.listings,
      added: added.filter(({ id }) => id !== assetId),
      removed: forgetOldest({
        ...removed,
        [assetId]: { ticker: def?.ticker ?? '', name: def?.name ?? '' },
      }),
      ...(boughtBack && { boughtBack: others }),
    },
  }
}

/** A stock that is gone can never be bought back. */
function forgetSales(state: GameState, assetId: AssetId): GameState {
  const { sold, turnedDown } = state.desk
  if (![sold, turnedDown].some((words) => Object.values(words).some((own) => own[assetId]))) return state
  const forget = (words: typeof sold): typeof sold =>
    Object.fromEntries(
      Object.entries(words).flatMap(([traderId, own]) => {
        const kept = Object.entries(own).filter(([id]) => id !== assetId)
        return kept.length > 0 ? [[traderId, Object.fromEntries(kept)] as const] : []
      }),
    )
  return { ...state, desk: { ...state.desk, sold: forget(sold), turnedDown: forget(turnedDown) } }
}

const settleSales: LeavingStep = (state, { assetId }) => forgetSales(state, assetId)

/** What a stock leaves behind in any trading firm. */
const FIRM_STEPS: readonly LeavingStep[] = [settleContracts, settleDesk, settleAccounts, settleStaff, settleEvents, settleSales]

/** Rivals own shares too, and get what everybody gets. */
const settleRivals: LeavingStep = (state, leaving) => {
  const usual = { ...leaving, getPayout: () => leaving.payout }
  const list = state.rivals.list.map((rival) => {
    const settled = FIRM_STEPS.reduce((view, step) => step(view, usual), enter(state, rival.firm))
    return { ...rival, firm: takeFirm(settled) }
  })
  return { ...state, rivals: { ...state.rivals, list } }
}

/** A system that holds or watches stocks needs one step here. Desk before accounts. */
const LEAVING_STEPS: readonly LeavingStep[] = [
  settleContracts,
  settleDesk,
  settleSales,
  settleAccounts,
  settleFunds,
  settleStaff,
  settleRules,
  settleRuleOrders,
  settleEvents,
  settleReports,
  settleRivals,
  removeListing,
]

/** Settles everything about a stock and removes it. Does nothing for other ids. */
function leaveMarket(
  state: GameState,
  assetId: AssetId,
  payout: number,
  exceptions: Readonly<Record<AccountId, number>> = {},
  swap?: Leaving['swap'],
): GameState {
  const def = getMarket(state).byId.get(assetId)
  if (def?.kind !== 'stock') return state
  const clean = (value: number) => (Number.isFinite(value) ? Math.max(0, value) : 0)
  const leaving: Leaving = {
    assetId,
    sector: def.sector,
    payout: clean(payout),
    ...(swap && { swap }),
    getPayout: (accountId) => clean(exceptions[accountId] ?? payout),
  }
  return LEAVING_STEPS.reduce((current, step) => step(current, leaving), state)
}

/**
 * Takes a stock off the market. The company goes on without it, as after a full
 * takeover. Every share pays `payout`, without fees. `exceptions` holds the payout of
 * accounts that get something else.
 */
export function delist(
  state: GameState,
  assetId: AssetId,
  payout: number,
  exceptions?: Readonly<Record<AccountId, number>>,
): GameState {
  const next = leaveMarket(state, assetId, payout, exceptions)
  if (next === state) return state
  return record(next, {
    kind: 'delisted',
    subjectId: assetId,
    label: 'Leaves the stock market',
    targetId: assetId,
  })
}

/**
 * One listed company takes in another. Its shares pay cash, or turn into shares of the buyer,
 * which had bought them back before, so nobody's part gets smaller. The caller puts the
 * two businesses together. Whatever the smaller one owned belongs to the buyer.
 */
export function absorbStock(
  before: GameState,
  goneId: CompanyId,
  buyerId: CompanyId,
  offer: { cash: number } | { shares: number },
): GameState {
  const state = releaseBosses(before, goneId)
  const swap = 'shares' in offer ? { assetId: buyerId, ratio: offer.shares } : undefined
  const payout = 'cash' in offer ? offer.cash : offer.shares * (state.assets[buyerId]?.price ?? 0)
  const next = leaveMarket(state, goneId, payout, {}, swap)
  const companies: Record<CompanyId, CompanyState> = {}
  for (const [id, other] of Object.entries(next.companies)) {
    if (id !== goneId) companies[id] = forgetCompany(other, goneId, buyerId)
  }
  return { ...next, companies, trade: inheritContracts(next.trade, goneId, buyerId) }
}

/** The end of a company. Its shares are worth nothing, and what it owned is on its own. */
export function closeCompany(before: GameState, companyId: CompanyId, reason?: string): GameState {
  const state = releaseBosses(before, companyId)
  const company = Object.hasOwn(state.companies, companyId) ? state.companies[companyId] : undefined
  if (!company) return state
  const wasListed = getMarket(state).byId.has(companyId)
  const next = leaveMarket(state, companyId, 0)

  const companies: Record<CompanyId, CompanyState> = {}
  for (const [id, other] of Object.entries(next.companies)) {
    if (id !== companyId) companies[id] = forgetCompany(other, companyId)
  }
  const closed = rememberClosed({ ...next, companies }, companyId, getSector(company))
  // Nobody knew a company without a stock, so its end is no news, except to its owner.
  if (!wasListed) {
    return getControl(state.companies, companyId) === 'subsidiary'
      ? record(closed, {
          kind: 'subsidiaryClosed',
          subjectId: companyId,
          label: reason ?? `${company.name} went bankrupt`,
        })
      : closed
  }
  return record(closed, {
    kind: 'bankrupt',
    subjectId: companyId,
    label: 'Bankrupt',
    targetId: companyId,
  })
}

/** So that the people and customers of a bankrupt company can turn up again. */
function rememberClosed(state: GameState, id: AssetId, sector: string | undefined): GameState {
  const former = state.listings.removed[id]
  if (!former || !sector) return state
  const removed = { ...state.listings.removed, [id]: { ...former, closed: { sector, tick: state.tick } } }
  return { ...state, listings: { ...state.listings, removed } }
}

function forgetCompany(
  company: CompanyState,
  goneId: CompanyId,
  heirId: CompanyId | null = null,
): CompanyState {
  const isOwned = company.ownerId === goneId
  const isSupplied = company.lines.some(({ suppliers }) =>
    Object.values(suppliers).includes(goneId),
  )
  if (!isOwned && !isSupplied) return company
  return {
    ...company,
    ownerId: isOwned ? heirId : company.ownerId,
    lines: company.lines.map((line) => ({
      ...line,
      suppliers: Object.fromEntries(
        Object.entries(line.suppliers).filter(([, supplierId]) => supplierId !== goneId),
      ),
    })),
  }
}

/**
 * Once per market day. A company that has lost money for `BANKRUPTCY_LOSS_DAYS` has
 * to close, and each good day takes one bad day back. The player's own company never
 * closes by itself: whether that can happen is up to the game around it.
 */
export function processBankruptcies(
  state: GameState,
  _dt: number,
  _mods: GameModifiers,
): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const changed: Record<CompanyId, CompanyState> = {}
  const closing: CompanyId[] = []
  for (const [id, company] of Object.entries(state.companies)) {
    const isLosing = getResults(state, company).profitAnnual < 0
    const lossDays = isLosing ? company.lossDays + 1 : Math.max(0, company.lossDays - 1)
    if (lossDays === company.lossDays) continue
    changed[id] = { ...company, lossDays }
    if (lossDays >= BANKRUPTCY_LOSS_DAYS && getControl(state.companies, id) !== 'main') {
      closing.push(id)
    }
  }
  if (Object.keys(changed).length === 0) return state
  const next = { ...state, companies: { ...state.companies, ...changed } }
  return closing.reduce((current, id) => closeCompany(current, id), next)
}
