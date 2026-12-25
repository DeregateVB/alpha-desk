import { OFFICE_TIERS } from '../../src/data/offices'
import { SKILL_TREES } from '../../src/data/skillTrees'
import { addAutomationRule, toggleAutomationRule } from '../../src/engine/actions'
import { catchUp } from '../../src/engine/firmPath'
import type { GameState, StaffMember } from '../../src/types/game'
import { beats } from '../checks'
import { engineerSaved, gainPerYear, goodHolds, heldOrders, numbersTried, outages } from '../measures'
import { BRANCH_LEVEL, createGame, createTestPerson, unwrap, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const ENGINEER_SKILL = 60
const MONEY = 400_000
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

const createVariant = (id: string, label: string, create: () => StaffMember | null, skills = [45, 50, 55, 60], hasRules = true): Variant => ({
  id,
  label,
  create: (seed) => {
    const engineer = create()
    const game = createGame(seed, MONEY)
    const team = skills.map((skill, i): StaffMember => ({
      ...createTestPerson('trader', skill), level: 30, id: `t${i}`, name: `t${i}`, potential: { limit: skill, guessAt: 0 },
    }))
    const tierId = OFFICE_TIERS.at(-1)?.id ?? game.office.tierId
    const state = catchUp(withStaff({ ...game, office: { ...game.office, tierId } }, ...team, ...(engineer ? [engineer] : [])))
    return hasRules ? withRules(state) : state
  },
})

const none = createVariant('none', 'Nobody', () => null)
const noRules = createVariant('no-rules', 'Nobody, and no rules', () => null, undefined, false)
const weak = createVariant('weak', 'Weak engineer', () => createEngineer(0, [], [], 15))
const usual = createVariant('usual', 'Engineer', () => createEngineer(0))
const careful = createVariant('careful', 'Careful', () => createEngineer(-1))
const aggressive = createVariant('aggressive', 'Aggressive', () => createEngineer(1))
const tinkerer = createVariant('tinkerer', 'Tinkerer', () => createEngineer(0, learnBranch('systems-tinkerer', 'systems-works-at-night'), ['second-screen'], undefined, ['never-satisfied']))
const architect = createVariant('architect', 'Architect', () => createEngineer(-0.5, learnBranch('systems-architect', 'systems-asks-why'), ['blueprint'], undefined, ['thinks-in-systems']))
const daredevil = createVariant('daredevil', 'Daredevil', () => createEngineer(1, learnBranch('systems-daredevil', 'systems-red-zone'), ['big-red-switch'], undefined, ['press-the-button']))
const CLUMSY = [15, 20, 25, 30]
const clumsyNone = createVariant('clumsy-none', 'Clumsy traders, nobody', () => null, CLUMSY)
const clumsy = createVariant('clumsy', 'Clumsy traders, engineer', () => createEngineer(0), CLUMSY)

export const systemsEngineer: Scenario = {
  id: 'systems-engineer',
  question: 'Is a systems engineer worth a seat, and do the ways to play one differ?',
  setup: `Four traders of level 30 in the largest office with $${MONEY.toLocaleString('en-US')}, a stop loss and a rule that takes profit, and an engineer of skill ${ENGINEER_SKILL} at level ${BRANCH_LEVEL}. Nobody draws a wage.`,
  years: 5,
  games: 9,
  variants: [none, noRules, weak, usual, careful, aggressive, tinkerer, architect, daredevil, clumsyNone, clumsy],
  measures: [gainPerYear, engineerSaved, heldOrders, goodHolds, numbersTried, outages],
  checks: [
    beats(usual, weak, engineerSaved, 0, 'A good engineer saves more than a weak one'),
    beats(usual, none, gainPerYear, 0, 'A firm with rules earns more with an engineer'),
    beats(clumsy, clumsyNone, gainPerYear, 0, 'So does one with clumsy traders'),
  ],
}
