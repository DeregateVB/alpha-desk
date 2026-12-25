import { DAYS_PER_YEAR, MAX_SKILL } from '../src/data/config'
import { EQUIPMENT } from '../src/data/equipment'
import { SWITCHED_OFF } from '../src/data/features'
import { getHandledMoney } from '../src/engine/handledMoney'
import { readCurve } from '../src/engine/curve'
import { getModifiers } from '../src/engine/modifiers'
import { learnAtWork, processStaff } from '../src/engine/staff'
import { getEffectiveness, isWorking } from '../src/engine/staffMember'
import { canDo } from '../src/engine/staffTasks'
import { setSwitchedOff } from '../src/engine/switches'
import { getUpkeepBreakdown } from '../src/engine/upkeep'
import type { GameState, OwnedEquipment, StaffRole } from '../src/types/game'
import { FIRM_RETURNS } from './firmJourney'
import { dollars, percent } from './format'
import { DAYS_PER_HOUR } from './journey'
import { createTestPerson, startGame, withCash, withStaff } from './setups'

/**
 * Which direction of gear is best for which firm. Like `firmJourney.ts` it leaves the market
 * out: people work, learn, tire and rest as in the game, and what traders earn is looked up.
 */

const TEAM: readonly StaffRole[] = ['trader', 'trader', 'trader', 'trader', 'analyst', 'analyst']
/** Hours at work before the comparison starts. */
const FIRMS = [
  { name: 'Young team', learned: 1 },
  { name: 'Grown team', learned: 25 },
  { name: 'Masters', learned: 250 },
]
const STEP_SECONDS = 5
/** What two good analysts add to the return of traders, at full skill and with all their time at work. Rough. */
const ANALYST_HELP = 0.25

/** What the traders bring per market day, by who is at work now. */
function getIncome(state: GameState): number {
  const { bookLimitMult } = getModifiers(state)
  const analysts = state.staff.filter((member) => canDo(member, 'advise'))
  const help = analysts.reduce((sum, member) => sum + (isWorking(member) ? getEffectiveness(member) : 0), 0) / analysts.length
  const income = state.staff
    .filter((member) => canDo(member, 'trade') && isWorking(member))
    .reduce((sum, member) => sum + getHandledMoney(member) * readCurve(FIRM_RETURNS, getEffectiveness(member) * MAX_SKILL), 0)
  return (income * bookLimitMult * (1 + ANALYST_HELP * help)) / DAYS_PER_YEAR
}

function createFirm(learned: number): GameState {
  const people = TEAM.map((role, i) => {
    const person = createTestPerson(role, 25)
    return { ...person, id: `${person.id}-${i}` }
  })
  let state = withCash(withStaff(startGame(1), ...people), 1e9)
  state = { ...state, tick: 1, office: { ...state.office, tierId: 'boutique-city-office' } }
  for (let hour = 0; hour < learned; hour += 0.25) {
    state = learnAtWork(state, 0.25 * DAYS_PER_HOUR, 0, getModifiers(state))
  }
  return state
}

/** Installed on top of each other without a look at slots, so that every item gets the same chance. */
const withGear = (state: GameState, owned: OwnedEquipment[]): GameState => ({
  ...state,
  office: { ...state.office, owned, installedIds: owned.map(({ itemId }) => itemId) },
})

/** Dollars of all hours together, running costs of the gear taken off. */
function play(start: GameState, hours: number): number {
  let state = start
  let earned = 0
  for (let second = 0; second < hours * DAYS_PER_HOUR; second += STEP_SECONDS) {
    state = processStaff(state, STEP_SECONDS, getModifiers(state))
    earned += getIncome(state) * STEP_SECONDS
  }
  return earned - getUpkeepBreakdown(state).equipment * hours * 60
}

const COMMON: readonly OwnedEquipment[] = EQUIPMENT.map(({ id, levels }) => ({ itemId: id, level: levels.length }))

/** Every way to pick a direction for each item. */
const BUILDS: readonly OwnedEquipment[][] = EQUIPMENT.reduce<OwnedEquipment[][]>(
  (builds, { id, levels, kinds = [] }) =>
    builds.flatMap((build) =>
      kinds.length === 0
        ? [[...build, { itemId: id, level: levels.length }]]
        : kinds.map((kind) => [...build, { itemId: id, level: levels.length + kind.levels.length, kindId: kind.id }]),
    ),
  [[]],
)

const KIND_NAMES = new Map(EQUIPMENT.flatMap(({ kinds = [] }) => kinds.map(({ id, name }): [string, string] => [id, name])))
const nameBuild = (build: readonly OwnedEquipment[]): string =>
  build.flatMap(({ kindId }) => KIND_NAMES.get(kindId ?? '') ?? []).join(', ')

const formatTable = (head: string[], rows: string[][]): string =>
  [head, head.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`).join('\n')

/**
 * Good balance: the best build differs from firm to firm, is clearly better than the worst, and
 * each direction is in the best build of some firm.
 */
export function playGearJourney(hours: number, off: readonly string[] = []): string {
  setSwitchedOff([...SWITCHED_OFF, ...off])
  const firms = FIRMS.map(({ name, learned }) => {
    const people = createFirm(learned)
    const usual = play(withGear(people, [...COMMON]), hours)
    const compare = (owned: OwnedEquipment[]) => play(withGear(people, owned), hours) / usual - 1
    const builds = BUILDS.map((build) => ({ build, more: compare(build) })).sort((a, b) => b.more - a.more)
    return { name: `${name}, level ${people.staff[0]?.level}, ${dollars(usual / hours)} an hour`, compare, builds }
  })
  const alone = EQUIPMENT.flatMap(({ id, name, levels, kinds = [] }) =>
    kinds.map((kind) => {
      const picked = { itemId: id, level: levels.length + kind.levels.length, kindId: kind.id }
      const owned = COMMON.map((other) => (other.itemId === id ? picked : other))
      const cost = kind.levels.reduce((sum, level) => sum + level.cost, 0)
      return [`${name}: ${kind.name}`, dollars(cost), ...firms.map(({ compare }) => percent(compare(owned)))]
    }),
  )
  const whole = firms.map(({ name, builds }) => {
    const [best, worst, middle] = [builds[0], builds.at(-1), builds[Math.floor(builds.length / 2)]]
    if (!best || !worst || !middle) return [name]
    return [name, percent(best.more), nameBuild(best.build), percent(middle.more), percent(worst.more), nameBuild(worst.build)]
  })
  return [
    `## Directions of gear, over ${hours} hours`,
    '',
    'How much more the firm earns than with the last common levels.',
    '',
    formatTable(['One direction', 'Costs', ...firms.map(({ name }) => name)], alone),
    '',
    formatTable(['All items', 'Best', 'What it is', 'Middle', 'Worst', 'What it is'], whole),
    '',
  ].join('\n')
}
