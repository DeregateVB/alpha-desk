import { getSkillCeiling } from './mastery'
import {
  ADVICE_LIMIT,
  GEM_FIRM_SHARE,
  GEM_KEEP_YEARS,
  GEM_REVIEW_DAYS,
  GEM_SMALLEST_PART,
  GEM_TALK_DAYS,
  GEM_TRADER_SHARE,
  MAX_SKILL,
  MIN_SKILL,
  MIN_STAKE,
  RESEARCH_MAX_BOOST,
  SCOUT_HORIZON_YEARS,
  SCOUT_HURDLE,
  STAKE_SALE_COST,
  TASTE_WATCH,
  TICKS_PER_DAY,
} from '../data/config'
import type { CompanyId, Find, GameState, Stake, StakeKeeper, StaffMember } from '../types/game'
import { FIRM_ID, getAccount } from './accounts'
import { investInFind, sellStake } from './actions/firm'
import { decide, type Leanings, type Option } from './decision'
import { isStake } from './deals'
import { getTraderBudget, mustRaiseCash } from './desk/trader'
import { getSector } from './goods'
import { getDemand } from './growth'
import { record } from './journal'
import { getFieldBonus } from './knowledge'
import { getNature } from './person'
import { getInvestable } from './reserve'
import { nextUniform } from './rng'
import { getHype, getMaxStake, lookAhead } from './scouting'
import { getEffectiveness, isWorking } from './staffMember'
import { canDo } from './staffTasks'
import { getStakesWorth, getStakeWorth } from './stakes'
import { isFeatureOn } from './switches'
import { getAccountWorth } from './worth'

/**
 * Traders decide about hidden gems. The analyst who found one tells a trader about it, then
 * the next one, until somebody buys or the owners stop waiting. Whoever bought it looks after
 * it and sells it again. All luck comes from `scouting`, so the market never changes.
 */

/** What draws somebody to a company that nobody knows, or keeps them away. */
const GEM_LEANS: Leanings = { small: 1, big: -1, bold: 0.5 }

/** Traders who may have parts of small companies for the firm. Whoever follows a single stock has no time for it. */
const isGemTrader = (member: StaffMember): boolean =>
  canDo(member, 'trade') && member.accountId === FIRM_ID && member.assignment.scope !== 'ticker'

/** What one trader could put into a find now. Such money is stuck, so it has limits of its own. */
export function getGemMoney(state: GameState, trader: StaffMember, find: Find): number {
  const account = getAccount(state, FIRM_ID)
  if (!account) return 0
  const own = state.stakes.filter(({ keeper }) => keeper?.id === trader.id).reduce((sum, stake) => sum + getStakeWorth(state, stake), 0)
  return Math.max(
    0,
    Math.min(
      getTraderBudget(state, trader).limit * GEM_TRADER_SHARE - own,
      getAccountWorth(state, account) * GEM_FIRM_SHARE - getStakesWorth(state, FIRM_ID),
      getInvestable(state, account).cash,
      getMaxStake(state, find),
    ),
  )
}

function rollScouting(state: GameState): { state: GameState; luck: number } {
  const { rngState, value } = nextUniform(state.scouting.rngState)
  return { state: { ...state, scouting: { ...state.scouting, rngState } }, luck: value }
}

/** One of them, and sooner somebody who likes small companies. */
function pickTrader(state: GameState, traders: readonly StaffMember[]): { state: GameState; trader: StaffMember | undefined } {
  if (traders.length === 0) return { state, trader: undefined }
  const { state: next, luck } = rollScouting(state)
  const weights = traders.map((trader) => {
    const { small = 0, big = 0 } = getNature(trader)
    return TASTE_WATCH ** (small - big)
  })
  let left = luck * weights.reduce((sum, weight) => sum + weight, 0)
  const index = weights.findIndex((weight) => (left -= weight) < 0)
  return { state: next, trader: traders[index] ?? traders.at(-1) }
}

function choose<T>(state: GameState, trader: StaffMember, option: Option<T>, skill: number) {
  const { rngState, picked } = decide(state.scouting.rngState, [{ ...option, isKnown: true }], skill, getNature(trader))
  return { state: { ...state, scouting: { ...state.scouting, rngState } }, picked }
}

/** How well they judge a company of this industry, without help. */
function getGemSkill(state: GameState, trader: StaffMember, companyId: CompanyId): number {
  const company = state.companies[companyId]
  const sector = company && getSector(company)
  const bonus = sector ? getFieldBonus(state, trader, sector).skill : 0
  return Math.min(getSkillCeiling(trader), Math.max(MIN_SKILL, (getEffectiveness(trader) + bonus) * MAX_SKILL))
}

/** Tells one more trader about a find. They buy, or say no for good. */
function offer(state: GameState, find: Find): GameState {
  const { state: next, trader } = pickTrader(
    state,
    state.staff.filter(
      (member) =>
        isGemTrader(member) &&
        isWorking(member) &&
        !find.refused.some(({ id }) => id === member.id) &&
        getGemMoney(state, member, find) >= MIN_STAKE,
    ),
  )
  const company = next.companies[find.companyId]
  if (!trader || !company) return next
  const readDemand = getDemand(next)
  const alone = getGemSkill(next, trader, find.companyId)
  // The analyst has shown them what they saw, the same help as with a stock.
  const help = Math.min(ADVICE_LIMIT, (RESEARCH_MAX_BOOST * find.skill) / MAX_SKILL)
  const outcome = lookAhead(next, find.companyId, company, readDemand) / find.asked
  const { state: decided, picked } = choose(
    next,
    trader,
    {
      choice: find,
      value: outcome * (1 - STAKE_SALE_COST) - 1 - SCOUT_HURDLE,
      scale: 1,
      temptation: getHype(next, find.companyId, readDemand),
      leans: GEM_LEANS,
      skill: alone + Math.max(0, MAX_SKILL - alone) * help,
      alone,
    },
    alone,
  )
  if (!picked) {
    const refused = [...find.refused, { id: trader.id, name: trader.name }]
    const finds = decided.scouting.finds.map((other) => (other.id === find.id ? { ...other, refused } : other))
    return { ...decided, scouting: { ...decided.scouting, finds } }
  }
  // The surer they are, the more of it.
  const sureness = Math.min(1, Math.max(GEM_SMALLEST_PART, picked.estimate))
  const most = getGemMoney(decided, trader, find)
  const amount = Math.max(MIN_STAKE, Math.floor((most * sureness) / 10) * 10)
  const keeper: StakeKeeper = {
    id: trader.id,
    name: trader.name,
    // What they really expect, without what they would like.
    estimate: Math.max(0, picked.estimate - picked.pull + 1 + SCOUT_HURDLE),
    reason: picked.reason,
    isConvinced: picked.help === 'convinced' || picked.help === 'found',
  }
  const bought = investInFind(decided, find.id, amount, keeper)
  if (!bought.ok) return decided
  return record(bought.state, { kind: 'gemBought', subjectId: trader.id, label: `${trader.name} bought a part of ${company.name}, a small company` })
}

/** Sells a stake if they believe that the money does better elsewhere, or if the firm needs it now. */
function review(state: GameState, stake: Stake, trader: StaffMember, isNeeded: boolean): GameState {
  const company = state.companies[stake.companyId]
  const worth = getStakeWorth(state, stake)
  // Nobody buys a part of a company that loses money.
  if (!company || worth <= 0) return state
  let next = state
  if (!isNeeded) {
    const future = (lookAhead(state, stake.companyId, company, getDemand(state), GEM_KEEP_YEARS) * stake.share) / worth
    const hurdle = (SCOUT_HURDLE * GEM_KEEP_YEARS) / SCOUT_HORIZON_YEARS
    const decision = choose(
      state,
      trader,
      {
        choice: stake,
        value: 1 + hurdle - future,
        scale: GEM_KEEP_YEARS / SCOUT_HORIZON_YEARS,
        leans: { hold: -1, run: worth > stake.paid ? -1 : 0 },
      },
      getGemSkill(state, trader, stake.companyId),
    )
    next = decision.state
    if (!decision.picked) return next
  }
  const sold = sellStake(next, stake.companyId)
  if (!sold.ok) return next
  const result = worth * (1 - STAKE_SALE_COST) >= stake.paid ? 'with a gain' : 'at a loss'
  return record(sold.state, { kind: 'gemSold', subjectId: trader.id, label: `${trader.name} sold the part of ${stake.name} ${result}` })
}

/** Stakes of the firm that belong to no deal. Those of a deal are the dealmaker's. */
function careForStakes(state: GameState): GameState {
  const day = state.tick / TICKS_PER_DAY
  for (const { companyId } of state.stakes) {
    const stake = state.stakes.find((other) => other.companyId === companyId && other.accountId === FIRM_ID)
    if (!stake || state.deals.held.some((held) => isStake(held) && held.subjectId === companyId)) continue
    const keeper = state.staff.find((member) => member.id === stake.keeper?.id && canDo(member, 'trade'))
    if (!keeper) {
      // From an older save, or its trader has left.
      const { state: next, trader } = pickTrader(state, state.staff.filter((member) => isGemTrader(member) && isWorking(member)))
      if (!trader) continue
      const taken: Stake = { ...stake, keeper: { id: trader.id, name: trader.name, estimate: null, reason: null, isConvinced: false } }
      state = { ...next, stakes: next.stakes.map((other) => (other === stake ? taken : other)) }
      continue
    }
    const account = getAccount(state, FIRM_ID)
    const isNeeded = !!account && (account.upkeep.unpaid > 0 || mustRaiseCash(state, account))
    const age = day - Math.floor(stake.boughtTick / TICKS_PER_DAY)
    const isDue = age > 0 && age % GEM_REVIEW_DAYS === 0
    if (isWorking(keeper) && (isNeeded || isDue)) state = review(state, stake, keeper, isNeeded)
  }
  return state
}

/** Once per market day. Also on without the feature, so that nobody is left with a stake for good. */
export function runGems(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  let next = state.stakes.length > 0 ? careForStakes(state) : state
  if (!isFeatureOn('hiddenGems')) return next
  for (const find of state.scouting.finds) {
    const age = Math.floor((state.tick - find.foundTick) / TICKS_PER_DAY)
    if (age > 0 && age % GEM_TALK_DAYS === 0) next = offer(next, find)
  }
  return next
}
