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

const withGear = (state: GameState, owned: readonly OwnedEquipment[]): GameState => ({
  ...state,
  office: { ...state.office, owned: [...owned], installedIds: owned.map(({ itemId }) => itemId) },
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

/** One way to own an item in full: common, or one of its directions. */
interface Way {
  owned: OwnedEquipment
  slots: number
  name: string
}

const COMMON: readonly OwnedEquipment[] = EQUIPMENT.map(({ id, levels }) => ({ itemId: id, level: levels.length }))

const WAYS: readonly Way[] = EQUIPMENT.flatMap(({ id, name, slots, levels, kinds = [] }) =>
  kinds.length === 0
    ? [{ owned: { itemId: id, level: levels.length }, slots, name }]
    : kinds.map((kind) => ({
        owned: { itemId: id, level: levels.length + kind.levels.length, kindId: kind.id },
        slots,
        name: kind.name,
      })),
)

/** Room of an institutional trading floor. */
const SLOTS = 10

/** So many ways are tried for the slots, the best alone for their size first. All of them would take an hour. */
const TRIED = 10

/** Fills the slots one by one with whatever adds the most for each slot. With `sign` -1, the least. */
function fill(getMore: (owned: OwnedEquipment[]) => number, sign: 1 | -1): { picked: Way[]; more: number } {
  const tried = WAYS.map((way) => ({ way, value: (sign * getMore([way.owned])) / way.slots }))
    .sort((a, b) => b.value - a.value)
    .slice(0, TRIED)
    .map(({ way }) => way)
  let picked: Way[] = []
  let more = 0
  for (;;) {
    const free = SLOTS - picked.reduce((sum, { slots }) => sum + slots, 0)
    const best = tried.filter((way) => way.slots <= free && !picked.some(({ owned }) => owned.itemId === way.owned.itemId))
      .map((way) => ({ way, more: getMore([...picked, way].map(({ owned }) => owned)) }))
      .sort((a, b) => sign * ((b.more - more) / b.way.slots - (a.more - more) / a.way.slots))[0]
    if (!best) return { picked, more }
    picked = [...picked, best.way]
    more = best.more
  }
}

const formatTable = (head: string[], rows: string[][]): string =>
  [head, head.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`).join('\n')

/**
 * Good balance: the best gear differs from firm to firm, is clearly better than the worst, and
 * no item is always in it. Gear for slippage, fees and rules shows nothing here, because there is
 * no market. The scenario `gear-kinds` plays on the real one.
 */
export function playGearJourney(hours: number, off: readonly string[] = []): string {
  setSwitchedOff([...SWITCHED_OFF, ...off])
  const firms = FIRMS.map(({ name, learned }) => {
    const people = createFirm(learned)
    const without = play(people, hours)
    const known = new Map<string, number>()
    const compare = (owned: OwnedEquipment[]) => {
      const key = JSON.stringify(owned)
      const more = known.get(key) ?? play(withGear(people, owned), hours) / without - 1
      known.set(key, more)
      return more
    }
    return {
      name: `${name}, level ${people.staff[0]?.level}, ${dollars(without / hours)} an hour`,
      compare,
      best: fill(compare, 1),
      worst: fill(compare, -1),
    }
  })
  const alone = EQUIPMENT.flatMap(({ name, levels, kinds = [] }, i) => {
    const common = COMMON[i]
    if (!common) return []
    const kindRows = kinds.map((kind) => ({
      label: `${name}: ${kind.name}`,
      owned: { ...common, level: levels.length + kind.levels.length, kindId: kind.id },
      cost: kind.levels.reduce((sum, level) => sum + level.cost, 0),
    }))
    return [{ label: name, owned: common, cost: levels.reduce((sum, level) => sum + level.cost, 0) }, ...kindRows].map(
      ({ label, owned, cost }) => [label, dollars(cost), ...firms.map(({ compare }) => percent(compare([owned])))],
    )
  })
  const nameAll = (picked: readonly Way[]) => picked.map(({ name }) => name).join(', ')
  const whole = firms.map(({ name, best, worst }) => [name, percent(best.more), nameAll(best.picked), percent(worst.more), nameAll(worst.picked)])
  return [
    `## Gear, over ${hours} hours`,
    '',
    'How much more the firm earns than without any gear, upkeep taken off.',
    '',
    formatTable(['One item alone', 'Costs', ...firms.map(({ name }) => name)], alone),
    '',
    formatTable([`${SLOTS} slots`, 'Best', 'What it is', 'Worst', 'What it is'], whole),
    '',
  ].join('\n')
}
