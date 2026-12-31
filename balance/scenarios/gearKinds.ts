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

/** Room of a finance tower. */
const SLOTS = 12

/** The best items by `pick` until the slots are full. With `isCommon`, the same items without a direction. */
function withGear(state: GameState, pick: (kind: EquipmentKind) => number, isCommon = false): GameState {
  let free = SLOTS
  const owned = EQUIPMENT.flatMap(({ id, slots, levels, kinds = [] }) => {
    const kind = [...kinds].sort((a, b) => pick(b) - pick(a))[0]
    return kind ? [{ id, slots, levels, kind, value: pick(kind) / slots }] : []
  })
    .sort((a, b) => b.value - a.value)
    .flatMap(({ id, slots, levels, kind }) => {
      if (slots > free) return []
      free -= slots
      return isCommon
        ? [{ itemId: id, level: levels.length }]
        : [{ itemId: id, level: levels.length + kind.levels.length, kindId: kind.id }]
    })
  return { ...state, office: { ...state.office, tierId: 'finance-tower', owned, installedIds: owned.map(({ itemId }) => itemId) } }
}

const top = (kind: EquipmentKind) => kind.levels.at(-1)?.modifiers ?? {}
/** What a master earns more with: larger books, cheaper trades and less tiredness. */
const forMoney = (kind: EquipmentKind) => {
  const { bookLimitMult = 1, burnoutRateMult = 1, slippageMult = 1, feeMult = 1 } = top(kind)
  return (bookLimitMult - 1) * 10 + (1 - burnoutRateMult) + (1 - slippageMult) * 0.5 + (1 - feeMult) * 0.5
}
const common: Variant = { id: 'common', label: 'The same gear at common levels', create: (seed) => withGear(create(seed), forMoney, true) }
const money: Variant = { id: 'money', label: 'Gear for more money', create: (seed) => withGear(create(seed), forMoney) }
const learning: Variant = {
  id: 'learning',
  label: 'Gear for learning',
  create: (seed) => withGear(create(seed), (kind) => (top(kind).traderXpMult ?? 1) - 1),
}

export const gearKinds: Scenario = {
  id: 'gear-kinds',
  question: 'Do the directions of gear matter to masters on the real market?',
  setup: `${TRADERS} traders of level ${LEVEL} and skill ${SKILL} without a wage, and $5,000,000. 12 gear slots, filled in full.`,
  years: 3,
  games: 12,
  variants: [common, money, learning],
  measures: [gainPerYear, worstFall],
  checks: [beats(money, learning, gainPerYear, 0, 'Masters earn more with gear for money than with gear for learning')],
}
