import { DIG_PULL, DIG_PULL_END, DIG_WORTH, MAX_SKILL, TICKS_PER_DAY } from '../data/config'
import type { AttentionPlan, GameState, StaffMember } from '../types/game'
import {
  DIGGING,
  getAdviceAttention,
  getAdviceFactor,
  getAdviceQuality,
  getAdviceReviewDays,
  getAdvisers,
  getPartsWorth,
} from './advice'
import { getDeskTraders } from './backing'
import { getResearchStrength, getTraderBudget } from './desk'
import { reviewParts, type Candidate, type Parts } from './helping'
import { getFieldBonus } from './knowledge'
import { getNature } from './person'
import { covers, getEffectiveness, isWorking } from './staffMember'
import { isFeatureOn } from './switches'
import { getWatchlist } from './watchlist'

/**
 * How an analyst decides whom to help, and how much time to keep for work of their own.
 * They see what each trader works on and who already helps there, so two analysts do not
 * do the same thing twice. Skill decides how well they judge it.
 */

/** Why something got the last part of the attention. */
export const ADVICE_REASONS: Readonly<Record<string, string>> = {
  worth: 'Can use the help most',
  stars: 'Prefers to help the best',
  even: 'Everyone gets a turn',
}

export const DIGGING_REASONS: Readonly<Record<string, string>> = {
  worth: 'Sees more to find out there than to explain',
  digging: 'Would rather find things out alone',
}

/** Reads what a trader gains from so many parts, in dollars times skill. */
function createGain(state: GameState, analyst: StaffMember, trader: StaffMember): (units: number) => number {
  const others = getAdvisers(state, trader).filter(({ id }) => id !== analyst.id)
  const usual = getEffectiveness(trader)
  const { limit } = getTraderBudget(state, trader)
  const quality = getAdviceQuality(state, analyst, trader.id)
  const assets = getWatchlist(state, trader)
  const both = assets
    .filter((def) => covers(analyst.assignment, def))
    .map((def) => ({
      gap: Math.max(0, 1 - usual - getFieldBonus(state, trader, def.sector).skill),
      mine: getResearchStrength(state, analyst, def.sector) * quality,
      theirs: Math.max(
        0,
        ...others
          .filter(({ assignment }) => covers(assignment, def))
          .map((other) => getResearchStrength(state, other, def.sector) * getAdviceFactor(state, other, trader.id)),
      ),
    }))
  return (units) =>
    both.reduce((sum, { gap, mine, theirs }) => sum + gap * Math.max(0, mine * getPartsWorth(units) - theirs), 0) *
    (limit / Math.max(1, assets.length))
}

function review(state: GameState, analyst: StaffMember, before: AttentionPlan | undefined): GameState {
  const traders = getDeskTraders(state, analyst.accountId)
  const here = traders.filter(isWorking).map((trader) => ({ trader, getGain: createGain(state, analyst, trader) }))
  const attention = getAdviceAttention(analyst)
  const canDig = isFeatureOn('newsAnalysts') || isFeatureOn('hiddenGems')
  // News and gems are for all the money, so they are worth more in a rich firm.
  const stake = here.reduce((sum, { trader }) => sum + getTraderBudget(state, trader).limit, 0)
  const digGain = (units: number) => DIG_WORTH * stake * getEffectiveness(analyst) * Math.sqrt(units / attention)

  const getCandidates = (parts: Parts, known: string | null): Candidate[] => {
    const units = (id: string) => parts[id]?.units ?? 0
    const people = here.map(({ trader, getGain }): Candidate => ({
      id: trader.id,
      value: getGain(units(trader.id) + 1) - getGain(units(trader.id)),
      quality: getEffectiveness(trader),
      helped: units(trader.id),
      isKnown: known === trader.id,
    }))
    if (!canDig) return people
    const dug = units(DIGGING)
    return [
      ...people,
      {
        id: DIGGING,
        value: digGain(dug + 1) - digGain(dug),
        quality: 0,
        helped: dug,
        // Nobody overlooks their own work.
        isKnown: true,
        // Even who loves to dig keeps a little time for the others.
        leans: { digging: dug / attention < DIG_PULL_END ? DIG_PULL : 0 },
      },
    ]
  }

  const ids = new Set([DIGGING, ...here.map(({ trader }) => trader.id)])
  const { rngState, parts } = reviewParts(
    state.attention.rngState,
    Object.fromEntries(Object.entries(before?.parts ?? {}).filter(([id]) => ids.has(id))),
    attention,
    state.tick,
    getCandidates,
    getEffectiveness(analyst) * MAX_SKILL,
    getNature(analyst),
  )
  const plan: AttentionPlan = {
    nextTick: state.tick + getAdviceReviewDays(analyst) * TICKS_PER_DAY,
    parts,
    together: before?.together ?? {},
  }
  return { ...state, attention: { rngState, people: { ...state.attention.people, [analyst.id]: plan } } }
}

/** Whoever works together gets to know each other, faster with more attention. Nobody ever forgets it. */
function growTogether(state: GameState, analyst: StaffMember, plan: AttentionPlan): AttentionPlan {
  const together = { ...plan.together }
  const attention = getAdviceAttention(analyst)
  for (const { id } of getDeskTraders(state, analyst.accountId).filter(isWorking)) {
    const units = plan.parts[id]?.units ?? 0
    if (units > 0) together[id] = (together[id] ?? 0) + units / attention
  }
  return { ...plan, together }
}

/** Once per market day: whoever is due thinks about their time, one after the other, so that they see what the others do. */
export function giveAdvice(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const analysts = state.staff.filter((member) => Object.hasOwn(state.attention.people, member.id) || getAdvisers(state, member).includes(member))
  if (analysts.length === 0 && Object.keys(state.attention.people).length === 0) return state
  let next: GameState = { ...state, attention: { ...state.attention, people: {} } }
  for (const analyst of analysts) {
    const plan = state.attention.people[analyst.id]
    if (plan) next.attention.people[analyst.id] = isWorking(analyst) ? growTogether(state, analyst, plan) : plan
  }
  for (const analyst of analysts) {
    const plan = next.attention.people[analyst.id]
    if (isWorking(analyst) && (plan?.nextTick ?? 0) <= state.tick) next = review(next, analyst, plan)
  }
  return next
}
