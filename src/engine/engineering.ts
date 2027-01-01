import {
  CARE_DAYS,
  MACHINE_BOLD,
  MACHINE_FEES,
  MACHINE_ORDERS,
  OUTAGE_COSTS,
  OUTAGE_EVERY_DAYS,
  TEST_BOLD,
  TEST_DAYS,
  TEST_PAUSE_DAYS,
  TEST_STEP,
  TUNE_RANGE,
} from '../data/config'
import { TRIGGERS } from '../data/automation'
import { ENGINEER_ATTENTION } from '../data/skillCurves'
import type { AssetId, AutomationRule, EngineeringState, GameModifiers, GameState, RuleCare, StaffMember } from '../types/game'
import { hasAbility } from './abilities'
import { SWEEPS } from './automationRule'
import { FIRM_ID } from './accounts'
import { readCurve } from './curve'
import type { Parts } from './helping'
import { getNature, getPersonModifiers } from './person'
import { getEffectiveness, isWorking } from './staffMember'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'

/**
 * What a systems engineer does. They have a few parts of time, more with their level, and
 * three kinds of work:
 *
 * - The machines that place orders. They make every trade cheaper, clumsy ones most of all.
 * - A program for a single trader, who then handles more and is faster (`programs.ts`).
 * - The programs behind each rule of the house. A program that knows its rule looks at an
 *   order before it goes out (`ruleCare.ts`), and the engineer tries out other numbers.
 *
 * Everything here only reads. `engineerStage.ts` decides what they do with their time.
 */

/** Stands for the machines among what gets time. */
export const MACHINES = 'machines'
const RULE_PART = 'program-'
export const getRulePart = (ruleId: string): string => `${RULE_PART}${ruleId}`
const TRADER_PART = 'trader-'
export const getTraderPart = (traderId: string): string => `${TRADER_PART}${traderId}`
export const isEngineerPart = (id: string): boolean => id === MACHINES || id.startsWith(RULE_PART) || id.startsWith(TRADER_PART)

export const createEngineering = (seed: number): EngineeringState => ({
  // Mixed, so that engineers never change the luck of the market.
  rngState: (seed ^ 0x2f19c6d7) >>> 0,
  rules: {},
  programs: {},
  moodId: null,
  tests: [],
  held: [],
  nextTestTick: 0,
  outageUntilTick: 0,
  tested: 0,
  kept: 0,
  outages: 0,
})

/** Who runs the systems of the firm. Also somebody at rest, because what they built goes on. */
export const getEngineer = ({ staff }: Pick<GameState, 'staff'>): StaffMember | undefined =>
  isFeatureOn('systemsEngineers')
    ? staff
        .filter((member) => canDo(member, 'runMachines') && member.accountId === FIRM_ID)
        .sort((a, b) => Number(isWorking(b)) - Number(isWorking(a)) || getEffectiveness(b) - getEffectiveness(a))[0]
    : undefined

export const getEngineerAttention = ({ level }: Pick<StaffMember, 'level'>): number => Math.round(readCurve(ENGINEER_ATTENTION, level))

export const getEngineerParts = ({ attention }: Pick<GameState, 'attention'>, engineer: StaffMember): Parts =>
  (Object.hasOwn(attention.people, engineer.id) && attention.people[engineer.id]?.parts) || {}

const getBold = (engineer: StaffMember): number => getNature(engineer).bold ?? 0

// The machines --------------------------------------------------------------------------

/** How good the machines are with so many parts of their time. 0 to 1. */
export const getMachineGain = (engineer: StaffMember, units: number): number =>
  Math.min(1, getEffectiveness(engineer) * getPersonModifiers(engineer).machineMult * (1 + MACHINE_BOLD * getBold(engineer)) * (units / (units + 1)))

export const isDown = ({ engineering, tick }: Pick<GameState, 'engineering' | 'tick'>): boolean => engineering.outageUntilTick > tick

/** Whether the machines and all rules stand still. Only then nothing goes wrong. */
export function areRulesStopped(state: Pick<GameState, 'engineering' | 'tick' | 'staff'>): boolean {
  if (!isDown(state)) return false
  const engineer = getEngineer(state)
  return engineer !== undefined && hasAbility(engineer, 'redSwitch')
}

/** For everything that the firm trades. Null without machines. */
export function getMachineModifiers(state: Pick<GameState, 'engineering' | 'tick' | 'staff' | 'attention'>): Partial<GameModifiers> | null {
  const engineer = getEngineer(state)
  if (!engineer) return null
  if (isDown(state)) {
    return hasAbility(engineer, 'redSwitch') ? null : { feeMult: OUTAGE_COSTS, slippageMult: OUTAGE_COSTS, clumsyMult: OUTAGE_COSTS }
  }
  const gain = getMachineGain(engineer, getEngineerParts(state, engineer)[MACHINES]?.units ?? 0)
  // Machines run on without them, but only as well as before if somebody is there.
  const now = isWorking(engineer) ? gain : gain / 2
  if (now <= 0) return null
  return { feeMult: 1 - MACHINE_FEES * now, slippageMult: 1 - MACHINE_FEES * now, clumsyMult: 1 - MACHINE_ORDERS * now }
}

/** How likely everything they built breaks down within one market day. Never for somebody who is careful. */
export const getOutageChance = (engineer: StaffMember, units: number): number =>
  units > 0 ? (Math.max(0, getBold(engineer)) * (1.5 - getEffectiveness(engineer))) / OUTAGE_EVERY_DAYS : 0

// Rules ---------------------------------------------------------------------------------

/** How well a program gets to know its rule or its trader in the end, with so many parts of their time. 0 to 1. */
export function getCareTarget(engineer: StaffMember, units: number): number {
  const time = units * getPersonModifiers(engineer).careMult * (1 - 0.25 * getBold(engineer))
  return time / (time + 1)
}

export const getCare = ({ engineering }: Pick<GameState, 'engineering'>, ruleId: string): RuleCare | undefined =>
  Object.hasOwn(engineering.rules, ruleId) ? engineering.rules[ruleId] : undefined

/** What one market day changes about that. */
export const CARE_STEP = 1 / CARE_DAYS

/** Dividends have nothing to judge, and only percentages can be tried out step by step. */
export const canCheck = ({ triggerType, accountId }: AutomationRule): boolean => !SWEEPS.includes(triggerType) && accountId === FIRM_ID
export const canTune = (rule: AutomationRule): boolean => canCheck(rule) && !rule.isFixed && TRIGGERS[rule.triggerType].unit === 'percent'

export const isHeld = ({ engineering, tick }: Pick<GameState, 'engineering' | 'tick'>, ruleId: string, assetId: AssetId, traderId: string | null): boolean =>
  engineering.held.some((held) => held.ruleId === ruleId && held.assetId === assetId && held.traderId === traderId && held.untilTick > tick)

export const getTestDays = (engineer: StaffMember): number =>
  Math.max(1, Math.round((TEST_DAYS * (1 - TEST_BOLD * getBold(engineer))) / getPersonModifiers(engineer).testMult))

export const getTestPause = (engineer: StaffMember): number => Math.max(1, Math.round(TEST_PAUSE_DAYS / getPersonModifiers(engineer).testMult))

/** How many they run at once. */
export const getTestRoom = (engineer: StaffMember): number => (hasAbility(engineer, 'secondScreen') ? 2 : 1)

/** What they could try next: one step up or down, and never far away from what the player wanted. */
export function getNextNumbers(engineer: StaffMember, rule: AutomationRule, { base }: RuleCare): number[] {
  const { min, max } = TRIGGERS[rule.triggerType].threshold
  const step = 1 + TEST_STEP * (1 + TEST_BOLD * getBold(engineer))
  const now = rule.threshold
  const numbers = [Math.max(now + 1, Math.round(now * step)), Math.min(now - 1, Math.round(now / step))]
  return numbers.filter((number) => number >= Math.max(min, base / TUNE_RANGE) && number <= Math.min(max, base * TUNE_RANGE))
}
