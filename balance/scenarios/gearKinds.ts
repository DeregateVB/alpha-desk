import { EQUIPMENT } from '../../src/data/equipment'
import type { EquipmentKind, GameState } from '../../src/types/game'
import { beats } from '../checks'
import { gainPerYear, worstFall } from '../measures'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const TRADERS = 4
const SKILL = 70
const LEVEL = 70

const create = (seed: number): GameState => {
  const people = Array.from({ length: TRADERS }, (_, i) => {
    const person = createTestPerson('trader', SKILL)
    return { ...person, id: `${person.id}-${i}`, name: `${person.name}-${i}`, level: LEVEL }
  })
  return withStaff(createGame(seed, 5_000_000), ...people)
}

/** Installed without a look at slots. Without `pick`, everything stays at its last common level. */
function withGear(state: GameState, pick?: (kind: EquipmentKind) => number): GameState {
  const owned = EQUIPMENT.map(({ id, levels, kinds = [] }) => {
    const kind = pick && [...kinds].sort((a, b) => pick(b) - pick(a))[0]
    return kind
      ? { itemId: id, level: levels.length + kind.levels.length, kindId: kind.id }
      : { itemId: id, level: levels.length }
  })
  return { ...state, office: { ...state.office, owned, installedIds: owned.map(({ itemId }) => itemId) } }
}

const top = (kind: EquipmentKind) => kind.levels.at(-1)?.modifiers ?? {}
const common: Variant = { id: 'common', label: 'Common levels only', create: (seed) => withGear(create(seed)) }
const money: Variant = {
  id: 'money',
  label: 'Every direction for more money, or else for rest',
  create: (seed) => withGear(create(seed), (kind) => (top(kind).bookLimitMult ?? 1) * 10 - (top(kind).burnoutRateMult ?? 1)),
}
const learning: Variant = {
  id: 'learning',
  label: 'Every direction for learning',
  create: (seed) => withGear(create(seed), (kind) => top(kind).traderXpMult ?? 1),
}

export const gearKinds: Scenario = {
  id: 'gear-kinds',
  question: 'Do the directions of gear matter to masters on the real market?',
  setup: `${TRADERS} traders of level ${LEVEL} and skill ${SKILL} without a wage, and $5,000,000. All gear is installed.`,
  years: 3,
  games: 12,
  variants: [common, money, learning],
  measures: [gainPerYear, worstFall],
  checks: [beats(money, learning, gainPerYear, 0, 'Masters earn more with gear for money than with gear for learning')],
}
