import { DAYS_PER_YEAR, TICKS_PER_DAY } from '../../src/data/config'
import { getHandledMoney } from '../../src/engine/handledMoney'
import { getPositions } from '../../src/engine/positions'
import type { GameState, StaffMember } from '../../src/types/game'
import { percent } from '../format'
import { BRANCH_LEVEL, createGame, createTestPerson, withStaff } from '../setups'
import { isNumber, mean, standardError } from '../statistics'
import type { Check, Measure, Scenario, Variant } from '../types'

/**
 * Everybody works for one firm in one world, because two worlds differ more than two builds do.
 * There is more money than all of them can handle, so nobody takes anything away from another.
 */
const CASH = 100_000_000
const PEOPLE = 8
const YEARS = 4
const NOBODY = 'plain'

type Part = Partial<Pick<StaffMember, 'traits' | 'perks' | 'items'>> & { setting?: number }

export interface Group {
  id: string
  label: string
  part: Part
}

const learn = (way: string): string[] => ['trader-know-yourself', way, 'trader-signature']

/** Each build with the perk, the item, the way to learn and the setting that belong together, and the worlds that it is made for. */
export const BUILDS = [
  { id: 'sniper', name: 'Sniper', trait: 'one-shot', item: 'empty-notebook', way: 'trader-sniper', setting: 0.5, home: ['great-up', 'great-down'] },
  { id: 'surfer', name: 'Surfer', trait: 'feels-the-wave', item: 'lucky-wax', way: 'trader-surfer', setting: 0.5, home: ['weak-up', 'good-up', 'great-up'] },
  { id: 'contrarian', name: 'Contrarian', trait: 'swims-upstream', item: 'old-newspaper', way: 'trader-contrarian', setting: 0.5, home: ['weak-down', 'good-down', 'great-down'] },
  { id: 'collector', name: 'Collector', trait: 'every-cent-counts', item: 'abacus', way: 'trader-collector', setting: -1, home: ['weak-up', 'weak-down'] },
] as const satisfies readonly { home: readonly string[]; [key: string]: unknown }[]

const plain: Group = { id: NOBODY, label: 'Nothing special', part: {} }

const complete = BUILDS.map(({ id, name, trait, item, way, setting }): Group => ({
  id,
  label: `${name}, complete`,
  part: { traits: [trait], perks: [...learn(way), item], items: [item], setting },
}))

/** The same sum of good things, thrown together: the perk of one build with everything else of the next. */
const mixed = BUILDS.map(({ id, name, trait }, i): Group => {
  const other = BUILDS[(i + 2) % BUILDS.length]!
  return {
    id: `${id}-mixed`,
    label: `${name} by nature, plays ${other.name.toLowerCase()}`,
    part: { traits: [trait], perks: [...learn(other.way), other.item], items: [other.item], setting: other.setting },
  }
})

const GROUPS: readonly Group[] = [plain, ...complete, ...mixed]

const getId = (group: string, number: number): string => `${group}-${number}`
const each = (group: string): string[] => Array.from({ length: PEOPLE }, (_, i) => getId(group, i))

const MOODS = [
  { id: 'up', label: 'rising market', regimeId: 'expansion' },
  { id: 'down', label: 'falling market', regimeId: 'downturn' },
]
const SKILLS = [
  { id: 'weak', label: 'Weak', skill: 20 },
  { id: 'good', label: 'Good', skill: 50 },
  { id: 'great', label: 'Great', skill: 80 },
]

export function createWorlds(groups: readonly Group[]): Variant[] {
  return SKILLS.flatMap(({ id, label, skill }) =>
    MOODS.map((mood): Variant => ({
      id: `${id}-${mood.id}`,
      label: `${label}, ${mood.label}`,
      create: (seed) => {
        const people = groups.flatMap((group) => each(group.id).map((person) => ({ person, part: group.part })))
        const rich = createGame(seed, CASH)
        const model = createTestPerson('trader', skill)
        const staff = people.map(({ person, part: { setting, ...part } }): StaffMember => ({
          ...model,
          ...part,
          id: person,
          name: person,
          level: BRANCH_LEVEL,
          mandate: { budgetShare: 1, setting },
        }))
        // The mood stays, because one of them takes longer than the whole test.
        return withStaff({ ...rich, macro: { ...rich.macro, regimeId: mood.regimeId, shiftTick: Number.MAX_SAFE_INTEGER } }, ...staff)
      },
    })),
  )
}

/** All that somebody earned, with open trades at the price of now. */
function getEarned(state: GameState, member: StaffMember): number {
  const open = getPositions(state, member).reduce((sum, { assetId, shares, costBasis }) => sum + shares * (state.assets[assetId]?.price ?? 0) - costBasis, 0)
  return member.record.grossAlpha - member.record.tradingCosts + open
}

/** What each group earns a year, as a part of the money that somebody without anything special handles. */
export const createReturns = (groups: readonly Group[]): Measure[] =>
  groups.map(({ id: group, label }): Measure => ({
    id: group,
    label,
    format: percent,
    start: (before) => {
      const [first] = before.staff
      const usual = first ? getHandledMoney({ ...first, traits: [], perks: [] }) : 1
      const ids = new Set(each(group))
      return {
        read: (state) =>
          mean(state.staff.filter(({ id }) => ids.has(id)).map((member) => getEarned(state, member))) / usual / (state.tick / TICKS_PER_DAY / DAYS_PER_YEAR),
      }
    },
  }))

/** Within one game: how much more a year one group makes than another. */
export function compare(results: Parameters<Check>[0], variants: readonly Variant[], group: string, other: string) {
  const gaps = variants.flatMap(({ id }) => {
    const without = results(id, other)
    return results(id, group).flatMap((value, i) => {
      const base = without[i]
      return isNumber(value) && isNumber(base) ? [value - base] : []
    })
  })
  return { gap: mean(gaps), margin: 2 * standardError(gaps) }
}

const variants = createWorlds(GROUPS)

const between = (group: Group, other: Group, least: number, most: number): Check => (results) => {
  const { gap, margin } = compare(results, variants, group.id, other.id)
  const verdict = gap - margin >= least && gap + margin <= most ? 'ok' : gap + margin < least || gap - margin > most ? 'problem' : 'unclear'
  return { verdict, text: `${group.label} against "${other.label}": ${percent(gap)} ± ${percent(margin)} a year, should be ${percent(least)} to ${percent(most)}.` }
}

/** Every build has a world where it clearly pays, and is less special elsewhere. */
const paysAtHome = ({ id, name, home }: (typeof BUILDS)[number]): Check => (results) => {
  const isHome = (world: Variant) => (home as readonly string[]).includes(world.id)
  const there = compare(results, variants.filter(isHome), id, NOBODY)
  const elsewhere = compare(results, variants.filter((world) => !isHome(world)), id, NOBODY)
  const verdict = there.gap - there.margin > 0 && there.gap > elsewhere.gap ? 'ok' : there.gap + there.margin < 0 ? 'problem' : 'unclear'
  return { verdict, text: `${name} where it belongs (${home.join(', ')}): ahead by ${percent(there.gap)} ± ${percent(there.margin)} a year, elsewhere ${percent(elsewhere.gap)} ± ${percent(elsewhere.margin)}.` }
}

export const traderBuilds: Scenario = {
  id: 'trader-builds',
  question: 'Can you feel a complete build, and does each of them have its world?',
  setup: `${PEOPLE} traders of level ${BRANCH_LEVEL} for each build in one world, in a firm with more money than they can handle. A mixed one has as many good things that do not belong together.`,
  years: YEARS,
  games: 8,
  variants,
  measures: createReturns(GROUPS),
  checks: [
    ...BUILDS.map(paysAtHome),
    ...complete.map((group) => between(group, plain, 0, 0.12)),
    ...complete.map((group, i) => between(group, mixed[i]!, -0.03, 0.12)),
  ],
}
