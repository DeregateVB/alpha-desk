import { TICKS_PER_DAY } from '../data/config'
import type { AutomationRule, GameState, StaffMember } from '../types/game'
import type { AttentionView, BackedView } from './backingView'
import { getRuleName } from './automationRule'
import { canTune, getCare, getEngineer, getEngineerAttention, getEngineerParts, getMachineModifiers, getRulePart, getTraderPart, isDown, MACHINES } from './engineering'
import { ENGINEER_REASONS } from './engineerStage'
import { getTraderBudget } from './desk'
import { getProgram, getProgramEffects, getStudyTime } from './programs'
import { isWorking } from './staffMember'
import { canDo } from './staffTasks'

/** What a systems engineer does, in words and numbers. Everything here only reads. */

const percent = (share: number): string => `${Math.round(share * 100)}%`

/** For the card of an engineer. Null for everybody else, and while a better colleague has the post. */
export function getEngineerTimeView(state: GameState, member: StaffMember): AttentionView | null {
  if (!canDo(member, 'runMachines') || getEngineer(state)?.id !== member.id) return null
  const parts = getEngineerParts(state, member)
  const attention = getEngineerAttention(member)
  const toView = (id: string, name: string, more: string | null): BackedView[] => {
    const part = parts[id]
    if (!part) return []
    return [{ id, name, units: part.units, reason: [more, ENGINEER_REASONS[part.reason]].filter(Boolean).join('. ') || null, limit: null, help: null, isAway: false }]
  }
  const given = Object.values(parts).reduce((sum, { units }) => sum + units, 0)
  return {
    termId: 'engineerTime',
    attention,
    free: Math.max(0, attention - given),
    isAway: !isWorking(member),
    traders: [
      ...toView(MACHINES, 'Machines that place orders', isDown(state) ? 'They stand still now' : null),
      ...state.staff.flatMap((trader) =>
        toView(getTraderPart(trader.id), trader.name, `Their program knows ${percent(getProgram(state, trader.id))} of the work`),
      ),
      ...state.automation.rules.flatMap((rule) =>
        toView(getRulePart(rule.id), `Rule ${rule.priority}, ${getRuleName(rule)}`, `Looks at ${percent(getCare(state, rule.id)?.care ?? 0)} of its orders`),
      ),
    ].sort((a, b) => b.units - a.units),
  }
}

export interface ProgramView {
  engineer: string
  /** How much more they handle, and how much less time they need for a trade. 0.2 = 20%. */
  book: number
  time: number
}

/** For the card of a trader. Null for somebody without a program. */
export function getProgramView(state: GameState, member: StaffMember): ProgramView | null {
  const engineer = getEngineer(state)
  const effects = getProgramEffects(state, member)
  if (!engineer || (effects.book <= 1 && effects.look >= 1)) return null
  return { engineer: engineer.name, book: effects.book - 1, time: 1 - getStudyTime(effects, getTraderBudget(state, member)) }
}

export interface RuleCareView {
  engineer: string
  /** How many of its orders the program looks at. */
  checked: number
  /** Orders that wait now. */
  waiting: number
  /** What the player set, if the number is another one now. */
  playerNumber: number | null
  test: { from: number; daysLeft: number } | null
  /** Whether numbers of this rule can be tried out at all, and may be. */
  tuning: 'on' | 'off' | null
}

/** For the card of a rule. Null while nobody looks after it. */
export function getRuleCareView(state: GameState, rule: AutomationRule): RuleCareView | null {
  const engineer = getEngineer(state)
  const care = getCare(state, rule.id)
  if (!engineer || !care) return null
  const { tests, held } = state.engineering
  const test = tests.find(({ ruleId }) => ruleId === rule.id)
  return {
    engineer: engineer.name,
    checked: care.care,
    waiting: held.filter(({ ruleId, untilTick }) => ruleId === rule.id && untilTick > state.tick).length,
    playerNumber: care.base === rule.threshold || care.set !== rule.threshold ? null : care.base,
    test: test ? { from: test.from, daysLeft: Math.max(0, (test.endsTick - state.tick) / TICKS_PER_DAY) } : null,
    tuning: canTune({ ...rule, isFixed: undefined }) ? (rule.isFixed ? 'off' : 'on') : null,
  }
}

/** For their report. */
export function getEngineerFacts(state: GameState): { label: string; value: string }[] {
  const { tested, kept, outages } = state.engineering
  const machines = getMachineModifiers(state)
  const helped = Object.keys(state.engineering.programs).length
  return [
    { label: 'Traders with a program', value: `${helped}` },
    { label: 'Fees of every trade', value: machines ? `${percent((machines.feeMult ?? 1) - 1)}` : 'As usual' },
    { label: 'Cost of clumsy orders', value: machines ? `${percent((machines.clumsyMult ?? 1) - 1)}` : 'As usual' },
    ...(tested > 0 ? [{ label: 'Numbers tried and kept', value: `${tested} and ${kept}` }] : []),
    ...(outages > 0 ? [{ label: 'Machines broke down', value: outages === 1 ? 'Once' : `${outages} times` }] : []),
  ]
}
