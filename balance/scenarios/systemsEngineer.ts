import { SKILL_TREES } from '../../src/data/skillTrees'
import { addAutomationRule, toggleAutomationRule } from '../../src/engine/actions'
import { runEngineering } from '../../src/engine/engineerStage'
import { catchUp } from '../../src/engine/firmPath'
import { TICKS_PER_DAY } from '../../src/data/config'
import { getModifiers } from '../../src/engine/modifiers'
import type { GameState, StaffMember } from '../../src/types/game'
import { beats } from '../checks'
import { engineerSaved, gainPerYear, goodHolds, heldOrders, numbersTried, outages } from '../measures'
import { BRANCH_LEVEL, createGame, createTestPerson, unwrap, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const ENGINEER_SKILL = 60
const MONEY = 400_000
/** Not the largest ones, because their rent would ruin firms of this size. */
const LARGE_OFFICE = 'institutional-trading-floor'
const SMALL_OFFICE = 'boutique-city-office'
const RULES = ['stop-loss', 'take-profit']

const learnBranch = (branchId: string, way: string): string[] =>
  (SKILL_TREES.systemsEngineer?.branches ?? [])
    .filter(({ id }) => id === branchId)
    .flatMap(({ steps }) => steps.filter(({ id, choice }) => !choice || id === way).map(({ id }) => id))

const createEngineer = (setting: number, perks: string[] = [], items: string[] = [], skill = ENGINEER_SKILL, traits: string[] = []): StaffMember => {
  const person = createTestPerson('systemsEngineer', skill)
  return {
    ...person,
    id: 'engineer',
    level: BRANCH_LEVEL,
    perks: [...perks, ...items],
    items,
    traits,
    potential: { limit: skill, guessAt: 0 },
    mandate: { ...person.mandate, setting },
  }
}

const withRules = (state: GameState): GameState =>
  RULES.reduce((next, id) => {
    const added = unwrap(addAutomationRule(next, id))
    return unwrap(toggleAutomationRule(added, added.automation.rules.at(-1)?.id ?? ''))
  }, state)

/** Programs take longer to get to know a trader than these games last. So the engineer has been there for a while. */
const SETTLE_DAYS = 6_000
function settle(start: GameState): GameState {
  let state = start
  for (let day = 1; day <= SETTLE_DAYS; day++) {
    const next = { ...state, tick: start.tick + day * TICKS_PER_DAY }
    state = runEngineering(next, 0, getModifiers(next))
  }
  const { rules, programs, moodId } = state.engineering
  return { ...start, attention: { ...state.attention, people: {} }, engineering: { ...start.engineering, rules, programs, moodId } }
}

const createVariant = (id: string, label: string, create: () => StaffMember | null, skills = [45, 50, 55, 60], money = MONEY): Variant => ({
  id,
  label,
  create: (seed) => {
    const engineer = create()
    const game = createGame(seed, money)
    const team = skills.map((skill, i): StaffMember => ({
      ...createTestPerson('trader', skill), level: 30, id: `t${i}`, name: `t${i}`, potential: { limit: skill, guessAt: 0 },
    }))
    const tierId = LARGE_OFFICE
    const state = catchUp(withStaff({ ...game, office: { ...game.office, tierId } }, ...team, ...(engineer ? [engineer] : [])))
    return engineer ? settle(withRules(state)) : withRules(state)
  },
})

const none = createVariant('none', 'Nobody', () => null)
const weak = createVariant('weak', 'Weak engineer', () => createEngineer(0, [], [], 15))
const usual = createVariant('usual', 'Engineer', () => createEngineer(0))
const careful = createVariant('careful', 'Careful', () => createEngineer(-1))
const aggressive = createVariant('aggressive', 'Aggressive', () => createEngineer(1))
const tinkerer = createVariant('tinkerer', 'Tinkerer', () => createEngineer(0, learnBranch('systems-tinkerer', 'systems-works-at-night'), ['second-screen'], undefined, ['never-satisfied']))
const createArchitect = () => createEngineer(-0.5, learnBranch('systems-architect', 'systems-asks-why'), ['blueprint'], undefined, ['thinks-in-systems'])
const architect = createVariant('architect', 'Architect', createArchitect)
const createDaredevil = () => createEngineer(1, learnBranch('systems-daredevil', 'systems-red-zone'), ['big-red-switch'], undefined, ['press-the-button'])
const daredevil = createVariant('daredevil', 'Daredevil', createDaredevil)
const SMALL = 60_000
const smallNone = createVariant('small-none', 'Small firm, nobody', () => null, undefined, SMALL)
const small = createVariant('small', 'Small firm, engineer', () => createEngineer(0), undefined, SMALL)
const smallArchitect = createVariant('small-architect', 'Small firm, architect', createArchitect, undefined, SMALL)
const smallDaredevil = createVariant('small-daredevil', 'Small firm, daredevil', createDaredevil, undefined, SMALL)

/** Firms on their way up. Their engineer has only just started, so every program has to be written first. */
const growing = (id: string, label: string, money: number, skills: number[], level: number, skill: number): Variant[] =>
  [
    { way: 'none', name: 'nobody', engineer: null },
    { way: 'usual', name: 'new engineer', engineer: 0 },
    { way: 'careful', name: 'careful', engineer: -1 },
    { way: 'aggressive', name: 'aggressive', engineer: 1 },
  ].map(({ way, name, engineer }) => ({
    id: `${id}-${way}`,
    label: `${label}, ${name}`,
    create: (seed) => {
      const team = skills.map((own, i): StaffMember => ({
        ...createTestPerson('trader', own), level, id: `t${i}`, name: `t${i}`, potential: { limit: own, guessAt: 0 },
      }))
      const boss = engineer === null ? [] : [{ ...createEngineer(engineer, [], [], skill), level: Math.ceil(level / 2) }]
      const game = createGame(seed, money)
      return catchUp(withStaff({ ...game, office: { ...game.office, tierId: SMALL_OFFICE } }, ...team, ...boss))
    },
  }))
const young = growing('young', 'Young firm', 30_000, [25, 30, 35, 40], 8, 35)
const middle = growing('middle', 'Middle firm', 120_000, [35, 40, 45, 50], 18, 50)

export const systemsEngineer: Scenario = {
  id: 'systems-engineer',
  question: 'Is a systems engineer worth a seat, and do the ways to play one differ?',
  setup: `Four traders of level 30 in an office with 12 seats and $${MONEY.toLocaleString('en-US')}, a stop loss and a rule that takes profit, and an engineer of skill ${ENGINEER_SKILL} at level ${BRANCH_LEVEL}. The programs already know the traders. The small firm has $60,000. The young firm has $30,000 and traders of level 8, the middle one $120,000 and level 18, both without rules, and their engineer (skill 35 and 50) has only just started. Nobody draws a wage.`,
  years: 4,
  games: 9,
  variants: [none, weak, usual, careful, aggressive, tinkerer, architect, daredevil, smallNone, small, smallArchitect, smallDaredevil, ...young, ...middle],
  measures: [gainPerYear, engineerSaved, heldOrders, goodHolds, numbersTried, outages],
  checks: [
    beats(usual, weak, engineerSaved, 0, 'A good engineer saves more than a weak one'),
    beats(usual, none, gainPerYear, 0, 'A firm with idle money earns more with an engineer'),
    beats(architect, usual, gainPerYear, 0, 'An architect earns more than an engineer without perks'),
    beats(smallDaredevil, smallArchitect, gainPerYear, 0, 'Without idle money a daredevil earns more than an architect'),
  ],
}
