import {
  BASE_FEE_RATE,
  BASE_SLIPPAGE_RATE,
  CARE_FORGET,
  ENGINEER_REVIEW_DAYS,
  MACHINE_FEES,
  MACHINE_ORDERS,
  OUTAGE_CARE,
  OUTAGE_DAYS,
  PROGRAM_DAYS,
  PROGRAM_MOOD,
  PROGRAM_WORTH,
  RULE_WORTH,
  SPEED_GAIN,
  TEST_BUGS,
  TICKS_PER_DAY,
  TURNOVER,
} from '../data/config'
import { TRIGGERS } from '../data/automation'
import type { AttentionPlan, AutomationRule, EngineeringState, GameModifiers, GameState, RuleCare, RuleTest, StaffMember } from '../types/game'
import { hasAbility } from './abilities'
import { FIRM_ID, getAccount, getHelpDesk } from './accounts'
import { updateAutomationRuleThreshold } from './actions/automation'
import { getHouseRuleId, isInTarget } from './automationRule'
import { decide } from './decision'
import { getSlip } from './desk'
import {
  canCheck,
  canTune,
  CARE_STEP,
  getCareTarget,
  getEngineer,
  getEngineerAttention,
  getEngineerParts,
  getMachineGain,
  getMachineModifiers,
  getNextNumbers,
  getOutageChance,
  getRulePart,
  getTestDays,
  getTestPause,
  getTestRoom,
  getTraderPart,
  isDown,
  MACHINES,
} from './engineering'
import { countParts, reviewParts, type Candidate, type Parts } from './helping'
import { getHandledMoney } from './handledMoney'
import { getHouseRoom } from './houseMoney'
import { record } from './journal'
import { getMarket } from './listings'
import { getRegime } from './macro'
import { rollMoment } from './moments'
import { getNature, getPersonModifiers } from './person'
import { getEffectsOf, getStudyTime } from './programs'
import { getInvestable } from './reserve'
import { nextUniform } from './rng'
import { compareTries, findTry } from './ruleResults'
import { getWorkSkill, getEffectiveness, isWorking } from './staffMember'
import { canDo } from './staffTasks'
import { noteMoney } from './staffReports'

/**
 * A systems engineer keeps the machines running, writes the programs for traders and the programs behind the rules, tries
 * out other numbers and thinks about their time. Each of these steps can change alone.
 */

/** Why something got the last part of the time. */
export const ENGINEER_REASONS: Readonly<Record<string, string>> = { worth: 'Brings the most here', stars: 'The best get the most', even: 'Everyone gets a turn' }

const change = (state: GameState, edit: Partial<EngineeringState>): GameState => ({ ...state, engineering: { ...state.engineering, ...edit } })

const roll = (state: GameState): { state: GameState; luck: number } => {
  const { rngState, value } = nextUniform(state.engineering.rngState)
  return { state: change(state, { rngState }), luck: value }
}

const findRule = (state: GameState, ruleId: string): AutomationRule | undefined => state.automation.rules.find(({ id }) => id === ruleId)

const setCare = (state: GameState, ruleId: string, edit: Partial<RuleCare>): GameState => {
  const before = state.engineering.rules[ruleId]
  return before ? change(state, { rules: { ...state.engineering.rules, [ruleId]: { ...before, ...edit } } }) : state
}

// Numbers of a rule ---------------------------------------------------------------------

/** How much further a number has to be when prices jump more, for whoever has a plan for each mood. */
const getMoodFactor = (state: GameState, engineer: StaffMember | undefined): number =>
  engineer && hasAbility(engineer, 'blueprint') ? getRegime(state).volatilityMult : 1

const fit = (rule: AutomationRule, number: number): number => {
  const { min, max } = TRIGGERS[rule.triggerType].threshold
  return Math.min(max, Math.max(min, Math.round(number)))
}

/** Puts a number into a rule, by the same way as the player does. */
function setNumber(state: GameState, ruleId: string, number: number): GameState {
  const rule = findRule(state, ruleId)
  if (!rule) return state
  if (rule.threshold === number) return setCare(state, ruleId, { set: number })
  const result = updateAutomationRuleThreshold(state, ruleId, number, true)
  return result.ok ? setCare(result.state, ruleId, { set: number }) : state
}

/** Forgets rules that are gone, and starts again from every number that the player has changed. */
function followRules(state: GameState, engineer: StaffMember | undefined): GameState {
  const { engineering } = state
  const known: Record<string, RuleCare> = {}
  for (const rule of state.automation.rules) {
    if (!canCheck(rule)) continue
    const before = Object.hasOwn(engineering.rules, rule.id) ? engineering.rules[rule.id] : undefined
    if (!before && !engineer) continue
    known[rule.id] =
      before && before.set === rule.threshold
        ? before
        : { care: before?.care ?? 0, base: rule.threshold, number: rule.threshold, set: rule.threshold }
  }
  let next = change(state, {
    rules: known,
    held: engineering.held.filter(({ ruleId, untilTick }) => untilTick > state.tick && Object.hasOwn(known, getHouseRuleId(ruleId))),
    tests: engineering.tests.filter(({ ruleId, to }) => known[ruleId]?.set === to && findRule(state, ruleId)?.threshold === to),
  })
  for (const test of next.engineering.tests) {
    const rule = findRule(next, test.ruleId)
    // Nobody is there to finish it, or the player wants it to stay as it was.
    if (rule && test.staffId === engineer?.id && canTune(rule) && rule.enabled) continue
    next = setNumber(change(next, { tests: next.engineering.tests.filter((other) => other !== test) }), test.ruleId, test.from)
  }
  const factor = getMoodFactor(next, engineer)
  for (const rule of next.automation.rules) {
    const care = next.engineering.rules[rule.id]
    if (!care || !canTune(rule) || next.engineering.tests.some(({ ruleId }) => ruleId === rule.id)) continue
    next = setNumber(next, rule.id, fit(rule, care.number * factor))
  }
  return next
}

/** New numbers come with new mistakes in the program. */
function addBugs(state: GameState, engineer: StaffMember, ruleId: string): GameState {
  const { state: next, happens } = rollMoment(state, engineer.id, 'firstTry')
  const care = next.engineering.rules[ruleId]
  return happens || !care ? next : setCare(next, ruleId, { care: care.care * (1 - TEST_BUGS) })
}

/** Keeps the new number if it seems to have done better, and goes back if not. */
function finishTest(state: GameState, engineer: StaffMember, test: RuleTest): GameState {
  const { ruleId, from, to } = test
  const rule = findRule(state, ruleId)
  let next = change(state, {
    tests: state.engineering.tests.filter((other) => other !== test),
    nextTestTick: state.tick + getTestPause(engineer) * TICKS_PER_DAY,
  })
  if (!rule) return next
  const { results } = state.automation
  const [tried, usual] = [findTry(results, { ...rule, threshold: to }), findTry(results, { ...rule, threshold: from })]
  // Another mood of the market says nothing about a number.
  if (!tried || !usual || tried.ticks === 0 || usual.ticks === 0 || test.moodId !== getRegime(state).id) return setNumber(next, ruleId, from)
  const value = tried.effect / tried.ticks - usual.effect / usual.ticks
  const scale = Math.sqrt(tried.squares) / tried.ticks + Math.sqrt(usual.squares) / usual.ticks
  const { rngState, picked } = decide(
    next.engineering.rngState,
    [{ choice: true, value, scale, isKnown: true }],
    getWorkSkill(engineer),
    getNature(engineer),
  )
  next = change(next, { rngState, tested: next.engineering.tested + 1, kept: next.engineering.kept + (picked ? 1 : 0) })
  if (!picked) return setNumber(next, ruleId, from)
  return setCare(next, ruleId, { number: fit(rule, to / getMoodFactor(next, engineer)) })
}

function runTests(start: GameState, engineer: StaffMember): GameState {
  let state = start
  for (const test of start.engineering.tests) if (test.endsTick <= state.tick) state = finishTest(state, engineer, test)
  const { tests, nextTestTick } = state.engineering
  if (nextTestTick > state.tick || tests.length >= getTestRoom(engineer) || isDown(state)) return state

  // A rule that gets more of their time is tried out more often.
  const parts = getEngineerParts(state, engineer)
  const rules = state.automation.rules.filter((rule) => rule.enabled && canTune(rule) && parts[getRulePart(rule.id)] && !tests.some(({ ruleId }) => ruleId === rule.id))
  const units = (rule: AutomationRule) => parts[getRulePart(rule.id)]?.units ?? 0
  const { state: rolled, luck } = roll(state)
  state = change(rolled, { nextTestTick: state.tick + getTestPause(engineer) * TICKS_PER_DAY })
  let at = luck * rules.reduce((sum, rule) => sum + units(rule), 0)
  const rule = rules.find((r) => (at -= units(r)) < 0)
  const care = rule && state.engineering.rules[rule.id]
  if (!rule || !care) return state

  const { results } = state.automation
  const current = findTry(results, rule)
  // What was clearly worse before is not worth another try.
  const numbers = getNextNumbers(engineer, rule, care).filter((threshold) => {
    const known = findTry(results, { ...rule, threshold })
    return !known || !current || compareTries(known, current) >= 0
  })
  const { state: picked, luck: side } = roll(state)
  const to = numbers[Math.floor(side * numbers.length)]
  if (to === undefined) return picked
  const test: RuleTest = {
    ruleId: rule.id,
    staffId: engineer.id,
    from: rule.threshold,
    to,
    moodId: getRegime(state).id,
    endsTick: state.tick + getTestDays(engineer) * TICKS_PER_DAY,
  }
  state = setNumber(picked, rule.id, to)
  return addBugs(change(state, { tests: [...state.engineering.tests, test] }), engineer, rule.id)
}

// Machines and programs -----------------------------------------------------------------

/** What the trades of the last market day would have cost more without the machines. */
function countSavings(state: GameState, engineer: StaffMember, mods: GameModifiers): GameState {
  const machines = getMachineModifiers(state)
  if (!machines) return state
  const { feeMult = 1, slippageMult = 1, clumsyMult = 1 } = machines
  const saved = state.desk.trades.reduce((sum, { tick, traderId, total, option }) => {
    const trader = state.staff.find(({ id }) => id === traderId)
    // The machines place orders for shares, not for calls and puts.
    if (option || tick <= state.tick - TICKS_PER_DAY || trader?.accountId !== FIRM_ID) return sum
    const costs = BASE_FEE_RATE * mods.feeMult * (1 / feeMult - 1) + BASE_SLIPPAGE_RATE * mods.slippageMult * (1 / slippageMult - 1)
    return sum + total * costs + getSlip(trader, total, mods) * (1 / clumsyMult - 1)
  }, 0)
  return saved === 0 ? state : noteMoney(state, engineer.id, saved)
}

const keep = (programs: EngineeringState['programs'], share: number): EngineeringState['programs'] =>
  Object.fromEntries(Object.entries(programs).map(([id, known]) => [id, known * share]))

function runMachines(state: GameState, engineer: StaffMember): GameState {
  if (isDown(state) || !isWorking(engineer)) return state
  const { state: next, luck } = roll(state)
  if (luck >= getOutageChance(engineer, countParts(getEngineerParts(state, engineer)))) return next
  const { rules, programs, outages } = next.engineering
  const isStopped = hasAbility(engineer, 'redSwitch')
  const down = change(next, {
    outageUntilTick: state.tick + OUTAGE_DAYS * TICKS_PER_DAY,
    outages: outages + 1,
    rules: isStopped ? rules : Object.fromEntries(Object.entries(rules).map(([id, care]) => [id, { ...care, care: care.care * OUTAGE_CARE }])),
    programs: isStopped ? programs : keep(programs, OUTAGE_CARE),
  })
  const label = isStopped ? `${engineer.name} stopped the machines and all rules before anything went wrong` : `The machines of ${engineer.name} broke down, and every order costs more for a while`
  return record(down, { kind: 'machinesDown', subjectId: engineer.id, label })
}

function writePrograms(state: GameState, engineer: StaffMember | undefined): GameState {
  const parts = engineer ? getEngineerParts(state, engineer) : {}
  const rules = Object.entries(state.engineering.rules).map(([id, care]): [string, RuleCare] => {
    const target = engineer ? getCareTarget(engineer, parts[getRulePart(id)]?.units ?? 0) : 0
    // While they rest, nothing gets better.
    const isBetter = target > care.care
    if (isBetter && (!engineer || !isWorking(engineer))) return [id, care]
    return [id, { ...care, care: care.care + (target - care.care) * (isBetter ? CARE_STEP : CARE_STEP / CARE_FORGET) }]
  })
  return change(state, { rules: Object.fromEntries(rules) })
}

/** Also with a client, because the program goes along. */
const isTraderOfFirm = (member: StaffMember): boolean => canDo(member, 'trade') && getHelpDesk(member.accountId) === FIRM_ID

/** Programs for traders. They take longer than those for rules, because people are harder to understand. */
function writeForTraders(state: GameState, engineer: StaffMember | undefined): GameState {
  const { engineering } = state
  const moodId = getRegime(state).id
  const isNewMood = engineering.moodId !== null && engineering.moodId !== moodId
  const before = isNewMood && !(engineer && hasAbility(engineer, 'blueprint')) ? keep(engineering.programs, PROGRAM_MOOD) : engineering.programs
  const parts = engineer ? getEngineerParts(state, engineer) : {}
  const step = engineer ? Math.min(1, getPersonModifiers(engineer).testMult / PROGRAM_DAYS) : 0
  const programs = state.staff.flatMap((trader): [string, number][] => {
    if (!canDo(trader, 'trade')) return []
    const known = Object.hasOwn(before, trader.id) ? (before[trader.id] ?? 0) : 0
    const target = engineer && isTraderOfFirm(trader) ? getCareTarget(engineer, parts[getTraderPart(trader.id)]?.units ?? 0) : 0
    const isBetter = target > known
    if (isBetter && !(engineer && isWorking(engineer))) return [[trader.id, known]]
    const next = known + (target - known) * (isBetter ? step : 1 / (PROGRAM_DAYS * CARE_FORGET))
    return isBetter || next > 0.001 ? [[trader.id, next]] : []
  })
  return change(state, { programs: Object.fromEntries(programs), moodId })
}

// Their time ----------------------------------------------------------------------------

/** Dollars that a rule could move: what it may sell, or what it may still buy. */
function getReach(state: GameState, rule: AutomationRule): number {
  const account = getAccount(state, FIRM_ID)
  if (!account) return 0
  if (rule.actionType === 'buy') return Math.min(getHouseRoom(state, account), getInvestable(state, account).cash)
  const { byId } = getMarket(state)
  const { target } = rule
  if (target.scope === 'trader') {
    return state.desk.positions.reduce((sum, { traderId, assetId, shares }) => (traderId === target.traderId ? sum + shares * (state.assets[assetId]?.price ?? 0) : sum), 0)
  }
  return Object.entries(account.holdings).reduce((sum, [assetId, { shares }]) => {
    const def = byId.get(assetId)
    return def && isInTarget(target, def) ? sum + shares * (state.assets[assetId]?.price ?? 0) : sum
  }, 0)
}

/** What machines could save in a market year if they were perfect. */
function getMachineWorth(state: GameState): number {
  return state.staff.reduce((sum, trader) => {
    if (!canDo(trader, 'trade') || trader.accountId !== FIRM_ID) return sum
    const invested = state.desk.positions.reduce((all, { traderId, costBasis }) => (traderId === trader.id ? all + costBasis : all), 0)
    return sum + 2 * TURNOVER * (invested * MACHINE_FEES * (BASE_FEE_RATE + BASE_SLIPPAGE_RATE) + MACHINE_ORDERS * getSlip(trader, invested))
  }, 0)
}

/** What a perfect program would bring with a trader in a market year, by what it would do for them. */
function getTraderWorth(state: GameState, engineer: StaffMember, trader: StaffMember, idle: number): number {
  const effects = getEffectsOf(engineer, 1)
  const { book } = trader.accountId === FIRM_ID ? effects : { book: 1 }
  const handles = getHandledMoney(trader)
  const invested = state.desk.positions.reduce((sum, { traderId, costBasis }) => (traderId === trader.id ? sum + costBasis : sum), 0)
  // Room that there is no money for saves time instead.
  const look = getStudyTime({ ...effects, book }, { limit: invested + idle, handles: handles * book })
  return PROGRAM_WORTH * getEffectiveness(trader) * (Math.min(idle, (book - 1) * handles) + SPEED_GAIN * (1 - look) * invested)
}

function review(state: GameState, engineer: StaffMember, before: AttentionPlan | undefined): GameState {
  const rules = state.automation.rules.filter((rule) => rule.enabled && canCheck(rule))
  const reaches = new Map(rules.map((rule) => [rule.id, getReach(state, rule)]))
  const machines = getMachineWorth(state)
  const account = getAccount(state, FIRM_ID)
  const idle = account ? getInvestable(state, account).cash : 0
  const traders = state.staff
    .filter((member) => isTraderOfFirm(member) && isWorking(member))
    .map((trader) => ({ id: getTraderPart(trader.id), quality: getEffectiveness(trader), worth: getTraderWorth(state, engineer, trader, idle) }))
  const getCandidates = (parts: Parts, known: string | null): Candidate[] => {
    const units = (id: string) => parts[id]?.units ?? 0
    return [
      {
        id: MACHINES,
        // Never nothing, because there is always something to repair.
        value: Math.max(1, machines) * (getMachineGain(engineer, units(MACHINES) + 1) - getMachineGain(engineer, units(MACHINES))),
        quality: 0,
        helped: units(MACHINES),
        isKnown: true,
        leans: {},
      },
      ...traders.map(({ id, quality, worth }): Candidate => {
        const helped = units(id)
        const value = worth * (getCareTarget(engineer, helped + 1) - getCareTarget(engineer, helped))
        return { id, value, quality, helped, isKnown: known === id }
      }),
      ...rules.map(({ id }): Candidate => {
        const part = getRulePart(id)
        const helped = units(part)
        const value = (reaches.get(id) ?? 0) * RULE_WORTH * (getCareTarget(engineer, helped + 1) - getCareTarget(engineer, helped))
        return { id: part, value, quality: 0, helped, isKnown: known === part, leans: {} }
      }),
    ]
  }
  const here = new Set([MACHINES, ...traders.map(({ id }) => id), ...rules.map(({ id }) => getRulePart(id))])
  const { rngState, parts } = reviewParts(
    state.attention.rngState,
    Object.fromEntries(Object.entries(before?.parts ?? {}).filter(([id]) => here.has(id))),
    getEngineerAttention(engineer),
    state.tick,
    getCandidates,
    getWorkSkill(engineer),
    getNature(engineer),
  )
  const plan: AttentionPlan = { nextTick: state.tick + ENGINEER_REVIEW_DAYS * TICKS_PER_DAY, parts, together: before?.together ?? {} }
  return { ...state, attention: { rngState, people: { ...state.attention.people, [engineer.id]: plan } } }
}

/** Once per market day. */
export function runEngineering(state: GameState, _dt: number, mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const engineer = getEngineer(state)
  const { rules, programs } = state.engineering
  if (!engineer && Object.keys(rules).length === 0 && Object.keys(programs).length === 0) return state
  let next = writeForTraders(writePrograms(followRules(state, engineer), engineer), engineer)
  if (!engineer) return next
  next = runMachines(countSavings(next, engineer, mods), engineer)
  if (!isWorking(engineer)) return next
  next = runTests(next, engineer)
  const plan = next.attention.people[engineer.id]
  return (plan?.nextTick ?? 0) > next.tick ? next : review(next, engineer, plan)
}
