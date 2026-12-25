import {
  ASKED_PROFIT_FLOOR,
  GROWTH_HOPE_LIMIT,
  GROWTH_HOPE_YEARS,
  OWNER_MARKUP,
  PRIVATE_DISCOUNT,
  STAKE_HISTORY_DAYS,
  STAKE_HISTORY_LENGTH,
  STAKE_SALE_COST,
  TICKS_PER_DAY,
} from '../data/config'
import type { AccountId, CompanyId, CompanyState, DeskPosition, GameState, Stake } from '../types/game'
import { getAccount, setAccount } from './accounts'
import { getLastingProfit } from './company'
import { getSector } from './goods'
import { getUsualPriceEarnings } from './investors'
import { record } from './journal'
import { getMarket } from './listings'

/**
 * Parts of companies that have no stock. A stake only says how much of a company
 * belongs to an account, so the company itself never knows about it. How someone came
 * across the company does not matter here.
 */

type World = Pick<GameState, 'companies' | 'goods' | 'listings'>

/** What buyers pay for one dollar of its yearly profit. */
const getProfitMultiple = (state: World, company: CompanyState): number =>
  getUsualPriceEarnings(state, getSector(company)) * PRIVATE_DISCOUNT

/** What a whole company without a stock is worth now. Nothing while it loses money. */
export const getPrivateWorth = (state: World, company: CompanyState): number =>
  Math.max(0, getLastingProfit(state, company)) * getProfitMultiple(state, company)

/**
 * What the owners want for the whole company. They know what everyone can see: what it
 * earns, and how fast it grows (`growthAnnual`, as a log). Their hopes are not in it.
 */
export function getAskedPrice(state: World, company: CompanyState, growthAnnual: number): number {
  const usualProfit = company.revenueAnnual * company.netMargin
  const profit = Math.max(getLastingProfit(state, company), usualProfit * ASKED_PROFIT_FLOOR)
  const growth = Math.min(GROWTH_HOPE_LIMIT, Math.max(0, growthAnnual))
  const hope = Math.exp(growth * GROWTH_HOPE_YEARS)
  return profit * getProfitMultiple(state, company) * hope * OWNER_MARKUP
}

export function getStakeWorth(state: World, { companyId, share }: Stake): number {
  const company = Object.hasOwn(state.companies, companyId) ? state.companies[companyId] : undefined
  return company ? share * getPrivateWorth(state, company) : 0
}

/** What selling a stake brings, after costs. */
export const getStakeSaleValue = (state: World, stake: Stake): number =>
  getStakeWorth(state, stake) * (1 - STAKE_SALE_COST)

/** All stakes of one account together. */
export const getStakesWorth = (state: World & Pick<GameState, 'stakes'>, id: AccountId): number =>
  state.stakes.reduce(
    (sum, stake) => (stake.accountId === id ? sum + getStakeWorth(state, stake) : sum),
    0,
  )

export const findStake = (
  { stakes }: Pick<GameState, 'stakes'>,
  companyId: CompanyId,
  accountId: AccountId,
): Stake | undefined =>
  stakes.find((stake) => stake.companyId === companyId && stake.accountId === accountId)

/** The company went public, so the stake turns into that part of its shares. */
function turnIntoShares(state: GameState, stake: Stake, sharesOutstanding: number): GameState {
  const account = getAccount(state, stake.accountId)
  if (!account) return state
  const held = account.holdings[stake.companyId] ?? { shares: 0, costBasis: 0 }
  const holding = {
    shares: held.shares + stake.share * sharesOutstanding,
    costBasis: held.costBasis + stake.paid,
  }
  const next = setAccount(state, {
    ...account,
    holdings: { ...account.holdings, [stake.companyId]: holding },
  })
  const keeper = state.staff.find(({ id, accountId }) => id === stake.keeper?.id && accountId === stake.accountId)
  if (!keeper) return next
  // From now on it is a trade like any other.
  const position: DeskPosition = {
    traderId: keeper.id,
    accountId: stake.accountId,
    assetId: stake.companyId,
    shares: stake.share * sharesOutstanding,
    costBasis: stake.paid,
    costs: 0,
    openedTick: state.tick,
    research: null,
  }
  const listed = { ...next, desk: { ...next.desk, positions: [...next.desk.positions, position] } }
  return record(listed, { kind: 'gemListed', subjectId: keeper.id, label: `${stake.name} is on the stock market now, and ${keeper.name} has a part of it` })
}

/** The company is gone, and the money with it. */
function writeOff(state: GameState, { accountId, companyId, name, paid }: Stake): GameState {
  const account = getAccount(state, accountId)
  const stats = account && { ...account.stats, realizedPnl: account.stats.realizedPnl - paid }
  const next = account && stats ? setAccount(state, { ...account, stats }) : state
  return record(next, { kind: 'stakeLost', subjectId: companyId, label: `${name} went bankrupt` })
}

/**
 * Once per market day: stakes follow what happened to their companies. It looks at
 * the result and not at the cause, so nothing else has to know that stakes exist.
 */
export function updateStakes(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0 || state.stakes.length === 0) return state
  const { byId } = getMarket(state)
  const remembers = (state.tick / TICKS_PER_DAY) % STAKE_HISTORY_DAYS === 0
  let next = state
  const stakes: Stake[] = []
  for (const stake of state.stakes) {
    const def = byId.get(stake.companyId)
    if (def?.kind === 'stock') {
      next = turnIntoShares(next, stake, def.company.sharesOutstanding)
    } else if (!Object.hasOwn(state.companies, stake.companyId)) {
      next = writeOff(next, stake)
    } else if (remembers) {
      const history = [...stake.history, getStakeWorth(state, stake)].slice(-STAKE_HISTORY_LENGTH)
      stakes.push({ ...stake, history })
    } else {
      stakes.push(stake)
    }
  }
  return next === state && !remembers ? state : { ...next, stakes }
}
