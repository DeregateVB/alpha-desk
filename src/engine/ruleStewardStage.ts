import { RULE_TEMPLATES_BY_ID } from '../data/automation'
import { MAX_AUTOMATION_RULES, TICKS_PER_DAY } from '../data/config'
import { RULE_PLAYS, STEWARD_COOLING, STEWARD_LOG_LENGTH, STEWARD_PACE, type RulePlayDefinition } from '../data/rulePlays'
import type { AutomationRule, AutomationState, GameModifiers, GameState, StaffMember } from '../types/game'
import { FIRM_ID } from './accounts'
import { renumber } from './automationRule'
import { decide } from './decision'
import { getEngineer } from './engineering'
import { getRegime, getRegimeForecast } from './macro'
import { getNature, getPersonModifiers } from './person'
import { forgetResults } from './ruleResults'
import { getRuleRecord, getStewardTier, getStruggler, isSameRule, toStaffRule } from './ruleSteward'
import { getWorkSkill, isWorking } from './staffMember'
import { isFeatureOn } from './switches'

/**
 * Whoever runs the systems also picks rules of the house, watches how they do and drops what does not
 * work. They only ever touch rules of their own: one change at a look, and a play that failed rests a while.
 */

const put = (state: GameState, edit: Partial<AutomationState>): GameState => ({ ...state, automation: { ...state.automation, ...edit } })

function note(state: GameState, text: string): GameState {
  const { steward } = state.automation
  return put(state, { steward: { ...steward, log: [{ tick: state.tick, text }, ...steward.log].slice(0, STEWARD_LOG_LENGTH) } })
}

/** What somebody settles on. Weak ones misjudge more, so they also pick what does not fit and drop what works. */
function choose<T>(state: GameState, person: StaffMember, options: readonly { choice: T; value: number; scale: number }[]): { state: GameState; choice: T | null } {
  const { steward } = state.automation
  const skill = getWorkSkill(person, Math.sqrt(getPersonModifiers(person).careMult))
  const { rngState, picked } = decide(steward.rngState, options.map((option) => ({ ...option, isKnown: true })), skill, getNature(person))
  return { state: put(state, { steward: { ...steward, rngState } }), choice: picked ? picked.choice : null }
}

/** A play has to look this much better than doing nothing. */
const HURDLE = 0.05

/** Why a play would help now, or null if nothing speaks for it. `value` is what the person weighs. */
function getCase(state: GameState, { id }: RulePlayDefinition, mods: GameModifiers): { value: number; why: string } | null {
  const isFalling = getRegime(state).driftAnnual < 0
  const isInSight = getRegimeForecast(state, mods)?.regime.driftAnnual
  const turn = isInSight !== undefined && isInSight < 0
  if (id === 'take-gains') return { value: isFalling ? 0.4 : -0.1, why: isFalling ? 'the market is falling, so gains are worth keeping' : 'gains are only real once they are taken' }
  if (id === 'cut-losses') return { value: isFalling || turn ? 0.7 : 0.15, why: isFalling || turn ? 'the market is turning down' : 'one bad stock can eat a lot' }
  if (id === 'hedge') return { value: isFalling || turn ? 0.8 : 0.1, why: isFalling || turn ? 'a downturn is here or in sight' : 'the next downturn will come' }
  if (id === 'leash') {
    const struggler = getStruggler(state)
    return struggler ? { value: 0.6, why: `${struggler.name} loses more often than they win` } : null
  }
  const shock = isFeatureOn('commodities') ? state.commodities.shocks.find(({ goodId, push, endsTick }) => goodId === 'oil' && push > 0 && endsTick > state.tick) : undefined
  return shock ? { value: 0.6, why: `${shock.title.charAt(0).toLowerCase()}${shock.title.slice(1)}, so oil gets dearer` } : null
}

const playName = (rule: AutomationRule): string => RULE_TEMPLATES_BY_ID.get(RULE_PLAYS.find(({ id }) => id === rule.play)?.templates[0] ?? '')?.name ?? 'A rule'

/** The rules of one play of staff. */
const ofPlay = (state: GameState, play: string): AutomationRule[] => state.automation.rules.filter((rule) => rule.staffId !== undefined && rule.play === play)

function drop(state: GameState, play: string, why: string, coolTicks: number): GameState {
  const gone = ofPlay(state, play)
  const [first] = gone
  if (!first) return state
  const cleared = gone.reduce((next, rule) => forgetResults(next, rule.id), state)
  const { steward } = cleared.automation
  const next = put(cleared, {
    rules: renumber(cleared.automation.rules.filter((rule) => !gone.some(({ id }) => id === rule.id))),
    steward: { ...steward, cooling: { ...steward.cooling, [play]: state.tick + coolTicks } },
  })
  return note(next, why)
}

/** Judges one of their rules by what its orders brought. At most one is dropped in a look. */
function judge(state: GameState, person: StaffMember): { state: GameState; isChanged: boolean } {
  const tier = getStewardTier(person)
  const pace = STEWARD_PACE[tier]
  const watch = Math.round(pace.watch / getPersonModifiers(person).testMult) * TICKS_PER_DAY
  let next = state
  for (const rule of state.automation.rules) {
    if (rule.staffId === undefined || !rule.play || !rule.enabled || state.tick - (rule.sinceTick ?? 0) < watch) continue
    const tried = getRuleRecord(next, rule.id)
    if (tried.orders < pace.orders) continue
    const { state: after, choice } = choose(next, person, [{ choice: true, value: -tried.effect / tried.orders, scale: Math.sqrt(tried.squares) / tried.orders }])
    next = after
    if (!choice) continue
    const why = `${person.name} dropped ${playName(rule)}: ${tried.orders - tried.good} of its ${tried.orders} orders did harm`
    return { state: drop(next, rule.play, why, STEWARD_COOLING * watch), isChanged: true }
  }
  return { state: next, isChanged: false }
}

function addPlay(state: GameState, person: StaffMember, mods: GameModifiers): GameState {
  const tier = getStewardTier(person)
  const { steward, rules } = state.automation
  const plays = new Set(rules.flatMap((rule) => (rule.staffId !== undefined && rule.play ? [rule.play] : [])))
  if (plays.size >= STEWARD_PACE[tier].most) return state
  const options = RULE_PLAYS.flatMap((play) => {
    if (play.tier > tier || plays.has(play.id) || steward.vetoed.includes(play.id) || (steward.cooling[play.id] ?? 0) > state.tick) return []
    const found = getCase(state, play, mods)
    const added = found && toStaffRule(state, play, person.id)
    // Whatever the player already does is left to the player.
    if (!found || !added || added.some((rule) => rules.some((other) => isSameRule(other, rule)))) return []
    return [{ play, found, added }]
  })
  if (options.length === 0) return state
  const { state: judged, choice: best } = choose(state, person, options.map((choice) => ({ choice, value: choice.found.value - HURDLE, scale: 1 })))
  if (!best || rules.length + best.added.length > MAX_AUTOMATION_RULES) return judged
  const next = put(judged, { rules: renumber([...judged.automation.rules, ...best.added]) })
  return note(next, `${person.name} switched on ${RULE_TEMPLATES_BY_ID.get(best.play.templates[0])?.name}: ${best.found.why}`)
}

export function runRuleSteward(state: GameState, _dt: number, mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0 || !isFeatureOn('automation')) return state
  const { steward } = state.automation
  if (!steward.on || steward.nextTick > state.tick) return state
  const person = getEngineer(state)
  if (!person || !isWorking(person) || person.accountId !== FIRM_ID) return state
  const every = Math.max(1, Math.round(STEWARD_PACE[getStewardTier(person)].every / getPersonModifiers(person).testMult))
  const looked = put(state, { steward: { ...steward, nextTick: state.tick + every * TICKS_PER_DAY } })
  const { state: judged, isChanged } = judge(looked, person)
  return isChanged ? judged : addPlay(judged, person, mods)
}
