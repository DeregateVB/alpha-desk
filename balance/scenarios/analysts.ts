import { ADVICE_BOND_DAYS } from '../../src/data/config'
import { SKILL_TREES } from '../../src/data/skillTrees'
import { getInsightReader, getTraderBudget } from '../../src/engine/desk'
import { getWatchlist } from '../../src/engine/watchlist'
import type { GameState, StaffMember } from '../../src/types/game'
import { beats } from '../checks'
import { gainPerYear } from '../measures'
import { BRANCH_LEVEL, createGame, createTestPerson, withStaff } from '../setups'
import type { Measure, Scenario, Variant } from '../types'

/** A firm with one trader, and one with a whole desk. */
const FIRMS = [
  { id: 'small', name: 'One trader', cash: 40_000, level: 5, skills: [45] },
  { id: 'rich', name: 'Eight traders', cash: 1_500_000, level: 20, skills: [25, 30, 35, 40, 50, 55, 65, 75] },
]
const ANALYST_SKILL = 60

/** An analyst who has learned a whole branch, with one way through its fork. */
const learnBranch = (branchId: string, way: string): string[] =>
  (SKILL_TREES.analyst?.branches ?? [])
    .filter(({ id }) => id === branchId)
    .flatMap(({ steps }) => steps.filter(({ id, choice }) => !choice || id === way).map(({ id }) => id))

const createAnalyst = (setting: number, perks: string[] = [], items: string[] = []): StaffMember => ({
  ...createTestPerson('analyst', ANALYST_SKILL),
  level: BRANCH_LEVEL,
  perks: [...perks, ...items],
  items,
  mandate: { budgetShare: 0.5, setting },
})

const SEATS: readonly { id: string; name: string; people: () => StaffMember[] }[] = [
  { id: 'none', name: 'nobody', people: () => [] },
  { id: 'trader', name: 'one more trader', people: () => [{ ...createTestPerson('trader', 45), level: BRANCH_LEVEL }] },
  { id: 'usual', name: 'analyst', people: () => [createAnalyst(0)] },
  { id: 'two', name: 'two analysts', people: () => [createAnalyst(0), createAnalyst(0)] },
  { id: 'help', name: 'helps traders', people: () => [createAnalyst(-1)] },
  { id: 'dig', name: 'digs', people: () => [createAnalyst(1)] },
  {
    id: 'right-hand',
    name: 'right hand',
    people: () => [createAnalyst(-1, learnBranch('analyst-right-hand', 'analyst-one-partner'), ['shared-notebook'])],
  },
  {
    id: 'detective',
    name: 'detective',
    people: () => [createAnalyst(1, learnBranch('analyst-good-nose', 'analyst-gem-hunter'), ['old-magnifying-glass'])],
  },
  {
    id: 'radar',
    name: 'radar',
    people: () => [createAnalyst(1, learnBranch('analyst-good-nose', 'analyst-first-to-know'), ['three-phones'])],
  },
]

/** Looks at everything that the traders follow, so not every day. */
const LOOK_EVERY_DAYS = 7

/** Luck hardly changes this one, so it shows small differences with few games. */
const helpAtWork: Measure = {
  id: 'helpAtWork',
  label: 'What help adds to money × skill',
  format: (value) => `${(value * 100).toFixed(1)}%`,
  start: () => {
    let [help, alone, days] = [0, 0, 0]
    return {
      watch: (state) => {
        days++
        if (days % LOOK_EVERY_DAYS !== 0) return
        for (const member of state.staff) {
          if (member.role !== 'trader') continue
          const read = getInsightReader(state, member)
          const followed = getWatchlist(state, member)
          const money = getTraderBudget(state, member).limit / Math.max(1, followed.length)
          for (const def of followed) {
            const insight = read(def)
            help += money * (insight.skill - insight.alone)
            alone += money * insight.alone
          }
        }
      },
      read: () => (alone > 0 ? help / alone : null),
    }
  },
}

const stories: Measure = {
  id: 'stories',
  label: 'Early stories that came true',
  format: (value) => value.toFixed(1),
  start: () => ({
    read: (state: GameState) => Object.values(state.tips.records).reduce((sum, { right }) => sum + right, 0),
  }),
}

const finds: Measure = {
  id: 'finds',
  label: 'Companies found',
  format: (value) => value.toFixed(1),
  start: () => ({ read: (state: GameState) => state.scouting.nextId - 1 }),
}

const createFirm = ({ id, name, cash, level, skills }: (typeof FIRMS)[number]) =>
  SEATS.map((seat): Variant => ({
    id: `${id}-${seat.id}`,
    label: `${name}, ${seat.name}`,
    create: (seed) => {
      const traders = skills.map((skill, i) => ({
        ...createTestPerson('trader', skill),
        id: `desk-${i}`,
        name: `desk-${i}`,
        level,
      }))
      const extra = seat.people().map((person, i) => ({ ...person, id: `extra-${i}` }))
      const state = withStaff(createGame(seed, cash), ...traders, ...extra)
      // They have worked with each trader for a while, because games are short here.
      const together = Object.fromEntries(traders.map((trader) => [trader.id, ADVICE_BOND_DAYS / 2]))
      const people = Object.fromEntries(
        extra.filter(({ role }) => role === 'analyst').map((analyst) => [analyst.id, { nextTick: 0, parts: {}, together }]),
      )
      return { ...state, attention: { ...state.attention, people } }
    },
  }))

const variants = FIRMS.flatMap(createFirm)
const find = (id: string): Variant => {
  const variant = variants.find((v) => v.id === id)
  if (!variant) throw new Error(`No variant ${id}`)
  return variant
}

export const analysts: Scenario = {
  id: 'analysts',
  question: 'Is an analyst with limited time worth the seat, and does every way to work bring something of its own?',
  setup: `One trader or a whole desk. One more seat has nobody, a trader, or an analyst of skill ${ANALYST_SKILL} at level ${BRANCH_LEVEL}. Nobody draws a wage.`,
  years: 2,
  games: 8,
  variants,
  measures: [gainPerYear, helpAtWork, stories, finds],
  checks: [
    beats(find('small-usual'), find('small-none'), helpAtWork, 0, 'One trader does better with an analyst'),
    beats(find('rich-usual'), find('rich-none'), helpAtWork, 0, 'So does a whole desk'),
    beats(find('rich-two'), find('rich-usual'), helpAtWork, 0, 'A second analyst brings a whole desk more'),
    beats(find('small-right-hand'), find('small-usual'), helpAtWork, 0, 'A right hand brings one trader more than a usual analyst'),
    beats(find('rich-detective'), find('rich-usual'), finds, 0, 'A detective finds more companies'),
    beats(find('rich-radar'), find('rich-usual'), stories, 0, 'A radar hears more'),
  ],
}
