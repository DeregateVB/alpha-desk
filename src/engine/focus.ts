import { ASSET_SECTORS } from '../data/assets'
import {
  CALLING_ASIDE,
  DESK_HORIZON_DAYS,
  DESK_HURDLE,
  DESK_HYPE_SCALE,
  DAYS_PER_YEAR,
  FOCUS_CALLING,
  FOCUS_DAYS,
  FOCUS_DREAM,
  FOCUS_FORESIGHT_DAYS,
  FOCUS_FRESH_CHANCES,
  FOCUS_INSIDE_WISH,
  FOCUS_JUDGMENT_SCALE,
  FOCUS_RISK,
  FOCUS_SCOUTING,
  FOCUS_TODAY,
  FOCUS_TURNOVER,
  FOCUS_WISH,
  FOCUS_WISH_DAYS,
  KNOWLEDGE_CONTACT_DISCOUNT,
  MARKET_VOLATILITY,
  MAX_SKILL,
  PICTURE_CHANCES,
  TICKS_PER_DAY,
  USUAL_DIGGING,
  USUAL_WATCHLIST,
} from '../data/config'
import type {
  AssetDefinition,
  FocusPlan,
  FocusState,
  GameModifiers,
  GameState,
  StaffAssignment,
  StaffMember,
  StaffRole,
} from '../types/game'
import { getHelpDesk } from './accounts'
import { getAdviceAttention, getAdviceFactor, getAdviceQuality, getBestSplit } from './advice'
import { findJobOf } from './clients'
import { decide, type Leanings, type Option } from './decision'
import { getPositionShare, getResearchStrength, getTraderBudget } from './desk'
import { getDepth, getExpertBook, getForesight, getHome } from './experts'
import { getPictured } from './eyes'
import { getFieldBonus, type FieldBonus } from './knowledge'
import { getDreamMatch, getGoalLeanings } from './lifeGoals'
import { getMarket } from './listings'
import { getModifiers } from './modifiers'
import { getPersonModifiers } from './person'
import { getPositions } from './positions'
import { rememberEach } from './remember'
import { nextUniform } from './rng'
import { canScout } from './scouting'
import { getHype, getOutlooks, SIGNALS, type Outlook } from './signals'
import { covers, getEffectiveness, isWorking } from './staffMember'
import { getRoundTripCosts } from './trading'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'
import { getWatchlist } from './watchlist'

/**
 * What people work on: one stock, one industry or the whole market. They choose it
 * themselves every now and then, and skill decides how well. The player can only say
 * what they would like (`suggestFocus`), which pulls at the choice as a leaning.
 */

export function createFocus(seed: number): FocusState {
  return {
    // Mixed, so that a choice does not follow the same numbers as the market.
    rngState: (seed ^ 0x1b873593) >>> 0,
    plans: {},
  }
}

/** Why someone picked their focus. */
const REASONS: Readonly<Record<string, string>> = {
  asked: 'Because you asked for it',
  dream: 'It is what they want from life',
  calling: 'They feel at home there',
  temptation: 'Everybody talks about it',
  skill: 'It fits their skills best',
  chances: 'They see more to gain there',
  safety: 'Less can go wrong there',
}

/** What an assignment is worth to a person, in dollars until the next look, and what it consists of. */
interface Appeal {
  total: number
  /** What could be gained at top skill. */
  chances: number
  skill: number
  risk: number
  temptation: number
}

interface Desk {
  state: GameState
  mods: GameModifiers
  getOutlook: (def: AssetDefinition) => Outlook
  /** For analysts: how each trader does without the one who thinks about it. */
  getClient: (trader: StaffMember) => Client
}

/** The same for every idea of an analyst, so it is worked out once and not for each. */
interface Client {
  limit: number
  covered: { def: AssetDefinition; /** The best help that others give them there. */ known: number }[]
}

function createClientReader(state: GameState, member: StaffMember): Desk['getClient'] {
  const others = state.staff
    .filter((m) => canDo(m, 'advise') && m.accountId === member.accountId && m.id !== member.id)
    .map((other) => ({ other, getStrength: rememberEach((sector: string) => getResearchStrength(state, other, sector)) }))
  return rememberEach((trader) => {
    const helpers = others.map((helper) => ({ ...helper, factor: getAdviceFactor(state, helper.other, trader.id) }))
    return {
      limit: getTraderBudget(state, trader).limit,
      covered: getCovered(state, trader.assignment).map((def) => ({
        def,
        known: helpers.reduce(
          (most, { other, getStrength, factor }) =>
            covers(other.assignment, def) ? Math.max(most, getStrength(def.sector) * factor) : most,
          0,
        ),
      })),
    }
  })
}

/** How a role judges assignments, and how much money it is about. */
interface FocusJudge {
  getStake: (desk: Desk, member: StaffMember) => number
  /** `member` is the person as they would be with the assignment. */
  getAppeal: (desk: Desk, member: StaffMember, stake: number) => Appeal
}

const getCovered = (state: GameState, assignment: StaffAssignment): AssetDefinition[] =>
  getMarket(state).assets.filter((def) => covers(assignment, def))

const trader: FocusJudge = {
  getStake: ({ state }, member) => getTraderBudget(state, member).limit,
  getAppeal: ({ state, getOutlook }, member, usual) => {
    const ahead = getForesight(member)
    // Whoever knows a field handles more money there, if there is more.
    const { limit, handles, allowed } = getTraderBudget(state, member)
    const book = getExpertBook(state, member, ahead) / getExpertBook(state, member)
    const stake = usual > 0 ? Math.max(limit, Math.min(allowed, handles * book)) : 0
    // Nobody can follow more, so a larger market is no better.
    const covered = getWatchlist(state, member)
    const known = covered.map((def) => getFieldBonus(state, member, def.sector, ahead))
    const average = (read: (bonus: FieldBonus) => number) =>
      known.reduce((sum, bonus) => sum + read(bonus), 0) / Math.max(1, known.length)
    const share = getPositionShare(member, covered.length)
    const best = covered
      .map((def) => ({
        gain: Math.max(0, getOutlook(def).expected - DESK_HURDLE),
        hype: Math.max(0, DESK_HYPE_SCALE * getHype(state, def)),
        volatility: def.kind === 'stock' ? def.volatility : MARKET_VOLATILITY,
      }))
      .sort((a, b) => b.gain - a.gain)
      .slice(0, Math.ceil(1 / share))
    let [gain, hype, variance] = [0, 0, 0]
    for (const asset of best) {
      gain += asset.gain * share
      hype += asset.hype * share
      variance += (asset.volatility * share) ** 2
    }
    const skill = Math.min(1, getEffectiveness(member) + average((bonus) => bonus.skill))
    // Today's chances pass. The more someone follows, the more new ones they see.
    const isPictured = getPictured(state)
    const pictured = covered.filter(isPictured).length / Math.max(1, covered.length)
    const fresh = FOCUS_FRESH_CHANCES * Math.sqrt(covered.length / USUAL_WATCHLIST) * (1 + PICTURE_CHANCES * pictured)
    // Contacts help with each purchase. All money in one stock leaves few of them.
    const contacts =
      average((bonus) => bonus.contacts) * KNOWLEDGE_CONTACT_DISCOUNT * FOCUS_TURNOVER * (1 - share)
    const chances = (FOCUS_TODAY * gain + fresh + contacts) * stake
    const risk = (FOCUS_RISK * variance * DESK_HORIZON_DAYS * stake) / DAYS_PER_YEAR
    const temptation = FOCUS_TODAY * hype * stake * getPersonModifiers(member).temptationMult
    return { total: chances * skill - risk, chances, skill, risk, temptation }
  },
}

/**
 * An analyst is worth what traders of the same money learn from them, where nobody helps
 * yet. Whoever looks at a single stock finds no hidden gems.
 */
const analyst: FocusJudge = {
  getStake: ({ state, getClient }, { accountId }) =>
    state.staff
      .filter((m) => canDo(m, 'trade') && getHelpDesk(m.accountId) === accountId)
      .reduce((sum, m) => sum + getClient(m).limit, 0),
  getAppeal: ({ state, getClient }, member, stake) => {
    const getStrength = rememberEach((sector: string) => getResearchStrength(state, member, sector, FOCUS_FORESIGHT_DAYS))
    // What help at full strength would bring with each trader.
    const worths: number[] = []
    for (const m of state.staff) {
      if (!canDo(m, 'trade') || getHelpDesk(m.accountId) !== member.accountId) continue
      const { covered, limit } = getClient(m)
      const quality = getAdviceQuality(state, member, m.id)
      let help = 0
      for (const { def, known } of covered) {
        if (covers(member.assignment, def)) help += Math.max(0, getStrength(def.sector) * quality - known)
      }
      worths.push((limit * help) / Math.max(1, covered.length))
    }
    // Their time is limited, so a field with one trader who needs them can be enough.
    const helping = isFeatureOn('analystTime')
      ? getBestSplit(worths, Math.round(getAdviceAttention(member) * (1 - USUAL_DIGGING)))
      : worths.reduce((sum, worth) => sum + worth, 0)
    const chances = helping + (canScout(member) ? FOCUS_SCOUTING * stake : 0)
    // Help is already the skill that counts.
    return { total: chances, chances, skill: 1, risk: 0, temptation: 0 }
  },
}

/** Who has a focus. A role without an entry works on everything. */
const JUDGES: Readonly<Partial<Record<StaffRole, FocusJudge>>> = { trader, analyst }

const isSame = (a: StaffAssignment, b: StaffAssignment): boolean =>
  JSON.stringify(a) === JSON.stringify(b)

/** 1 for exactly what the player asked for, and less for a part of it. */
function getWishMatch(state: GameState, wish: StaffAssignment, option: StaffAssignment): number {
  if (wish.scope === option.scope) return isSame(wish, option) ? 1 : 0
  if (wish.scope !== 'sector' || option.scope !== 'ticker') return 0
  const def = getMarket(state).byId.get(option.assetId)
  return def && covers(wish, def) ? FOCUS_INSIDE_WISH : 0
}

/** Everything a person could work on. */
export function getAssignments(state: GameState): StaffAssignment[] {
  return [
    { scope: 'macro' },
    ...ASSET_SECTORS.map((sector) => ({ scope: 'sector' as const, sector })),
    ...getMarket(state).assets.map((def) => ({ scope: 'ticker' as const, assetId: def.id })),
  ]
}

/**
 * What a person thinks about. A whole working life for one stock only comes to mind if
 * their desk knows it already. Otherwise one of hundreds would always look great by
 * mistake, and a larger market would make everyone choose worse.
 */
function getIdeas(state: GameState, member: StaffMember, wish: StaffAssignment | null): StaffAssignment[] {
  const known = new Set(
    state.desk.positions.filter((p) => p.accountId === member.accountId).map(({ assetId }) => assetId),
  )
  return getAssignments(state).filter((idea) => {
    if (wish !== null && getWishMatch(state, wish, idea) > 0) return true
    // Some industries hold a single fund, which is no wider than a stock.
    const [first, second] = getCovered(state, idea)
    return second !== undefined || (first !== undefined && known.has(first.id))
  })
}

interface FocusChoice {
  assignment: StaffAssignment
  reason: string
}

function getOptions(
  desk: Desk,
  member: StaffMember,
  judge: FocusJudge,
  wish: StaffAssignment | null,
): Option<FocusChoice>[] {
  const { state, mods } = desk
  const stake = judge.getStake(desk, member)
  if (stake <= 0) return []
  const now = judge.getAppeal(desk, member, stake)
  const positions = getPositions(state, member)
  return getIdeas(state, member, wish)
    .filter((assignment) => !isSame(assignment, member.assignment))
    .map((assignment) => {
      const next = judge.getAppeal(desk, { ...member, assignment }, stake)
      // Whatever they no longer look after has to be sold, and something else bought.
      const moved = positions.reduce((sum, { assetId, shares }) => {
        const def = getMarket(state).byId.get(assetId)
        const stays = def && covers(assignment, def)
        return stays ? sum : sum + shares * (state.assets[assetId]?.price ?? 0)
      }, 0)
      const { fee, slippage } = getRoundTripCosts(moved, mods)
      const parts = {
        skill: (next.skill - now.skill) * next.chances,
        chances: (next.chances - now.chances) * now.skill,
        safety: now.risk - next.risk,
      }
      const reason = parts.skill >= Math.max(parts.chances, parts.safety)
        ? 'skill'
        : parts.chances >= parts.safety ? 'chances' : 'safety'
      return {
        choice: { assignment, reason },
        value: next.total - now.total - (moved > 0 ? fee + slippage : 0),
        temptation: next.temptation - now.temptation,
        scale: stake * FOCUS_JUDGMENT_SCALE,
        leans: {
          ...(wish && {
            asked:
              FOCUS_WISH *
              (getWishMatch(state, wish, assignment) - getWishMatch(state, wish, member.assignment)),
          }),
          dream: FOCUS_DREAM * (getDreamMatch(state, member.id, assignment) - getDreamMatch(state, member.id, member.assignment)),
          calling: FOCUS_CALLING * (getHome(state, member, assignment) - getHome(state, member, member.assignment)),
        },
      }
    })
}

/** What pulls at the choice. Whoever was asked for something, or follows a dream, thinks less of what they like. */
function getFocusLeanings(state: GameState, member: StaffMember, isAsked: boolean): Leanings {
  const goal = getGoalLeanings(state, member.id)
  return {
    ...goal,
    calling: getDepth(member) * (isAsked || goal.dream ? CALLING_ASIDE : 1),
    ...(isAsked && { asked: 1 }),
  }
}

/** Once per market day: whoever has worked on something for a while looks at it again. */
export function chooseFocus(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const people = state.staff.filter(({ role }) => JUDGES[role])
  if (people.length === 0 && Object.keys(state.focus.plans).length === 0) return state

  let { rngState } = state.focus
  const plans: Record<string, FocusPlan> = {}
  const due: StaffMember[] = []
  for (const person of people) {
    const plan = state.focus.plans[person.id]
    if (plan) plans[person.id] = plan
    // On loan they work on what the client wants.
    if ((plan?.nextTick ?? 0) > state.tick || !isWorking(person) || findJobOf(state, person.id)) continue
    due.push(person)
  }
  if (due.length === 0) return { ...state, focus: { rngState, plans } }

  const mods = getModifiers(state)
  let { staff } = state
  for (const { id } of due) {
    // One after the other, so that they see what the others have just picked.
    const now = { ...state, staff }
    const member = staff.find((m) => m.id === id)
    const judge = member && JUDGES[member.role]
    if (!member || !judge) continue
    const old = plans[id]
    const wish = old?.wish ?? null
    const desk = { state: now, mods, getOutlook: getOutlooks(now, mods, SIGNALS, member.accountId), getClient: createClientReader(now, member) }
    const { rngState: afterChoice, picked } = decide(
      rngState,
      getOptions(desk, member, judge, wish),
      getEffectiveness(member) * MAX_SKILL,
      getFocusLeanings(now, member, wish !== null),
    )
    // Not the same day for everyone, or the whole firm would move at once.
    const roll = nextUniform(afterChoice)
    rngState = roll.rngState
    const isGranted = !wish || getWishMatch(now, wish, picked?.choice.assignment ?? member.assignment) > 0
    const days = (isGranted ? FOCUS_DAYS : FOCUS_WISH_DAYS) * (0.75 + 0.5 * roll.value)
    const nextTick = state.tick + Math.round(days) * TICKS_PER_DAY
    if (picked) {
      const { assignment, reason } = picked.choice
      staff = staff.map((m) => (m.id === id ? { ...m, assignment } : m))
      plans[id] = { wish, nextTick, sinceTick: state.tick, reason: picked.reason === 'worth' ? reason : picked.reason }
    } else {
      plans[id] = { wish, nextTick, sinceTick: old?.sinceTick ?? state.tick, reason: old?.reason ?? null }
    }
  }
  return { ...state, staff, focus: { rngState, plans } }
}

/** Remembers what the player would like. The person thinks about it on the next day. */
export const withWish = (
  state: GameState,
  staffId: string,
  wish: StaffAssignment | null,
): GameState => {
  const plan = state.focus.plans[staffId] ?? { sinceTick: state.tick, reason: null }
  return {
    ...state,
    focus: {
      ...state.focus,
      plans: { ...state.focus.plans, [staffId]: { ...plan, wish, nextTick: state.tick } },
    },
  }
}

/** Keeps someone on what they do now, whatever they think of it. */
export const holdFocus = (state: GameState, staffId: string): GameState => {
  const plan = { wish: null, sinceTick: state.tick, reason: null, nextTick: Number.MAX_SAFE_INTEGER }
  return { ...state, focus: { ...state.focus, plans: { ...state.focus.plans, [staffId]: plan } } }
}

export const hasFocus = ({ role }: StaffMember): boolean => JUDGES[role] !== undefined

export const getFocusReason = ({ reason }: FocusPlan): string | null =>
  (reason !== null && REASONS[reason]) || null
