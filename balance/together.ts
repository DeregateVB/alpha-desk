import { ROLES } from '../src/data/roles'
import { FEATURES, SWITCHED_OFF } from '../src/data/features'
import { foundCompany } from '../src/engine/actions'
import { catchUp } from '../src/engine/firmPath'
import type { GameState, StaffMember, StaffRole } from '../src/types/game'
import { daysInDebt, factoryProfit, worstFall, worth } from './measures'
import { runEverything } from './scenarios/strategies'
import { createGame, createTestPerson, LARGE_OFFICE, unwrap, withStaff } from './setups'
import { isNumber, mean } from './statistics'
import { createAt } from './stations'
import { getTestPlayer } from './testPlayers'
import type { JobResult, Measure, Scenario, Variant } from './types'

/**
 * Tests many switches in the same games. Every game has another mix of them on and off, chosen
 * so that each switch is on in half of the games and all others are just as often on in both
 * halves. So every game tells something about every switch, instead of about one.
 */

const PREFIX = 'together:'
const AT = '@'
/** With so few, every mix is played, which also shows how two of them work on each other. */
const ALL_MIXES_UP_TO = 4
export const MOST_TOGETHER = 15

const CASH = 1_000_000
const SKILL = 55
const LEVEL = 30
const TEAM: Partial<Record<StaffRole, number>> = { trader: 5, analyst: 2 }

const isOddCount = (bits: number): boolean => {
  let odd = false
  for (let left = bits; left > 0; left &= left - 1) odd = !odd
  return odd
}

/** For each game of a round, which switches are on. The first game has them all on. */
export function planMixes(count: number): boolean[][] {
  if (count <= ALL_MIXES_UP_TO) {
    return Array.from({ length: 2 ** count }, (_, mix) =>
      Array.from({ length: count }, (_, i) => (mix & (1 << i)) === 0),
    )
  }
  // The rows of a Hadamard matrix. The same mixes turned around keep pairs out of the results.
  let size = 1
  while (size <= count) size *= 2
  const half = Array.from({ length: size }, (_, row) =>
    Array.from({ length: count }, (_, i) => !isOddCount(row & (i + 1))),
  )
  return [...half, ...half.map((mix) => mix.map((isOn) => !isOn))]
}

/** A rich firm with somebody in every job, and a company next to it. A new job joins by itself. */
function create(seed: number): GameState {
  const people = Object.values(ROLES).flatMap(({ id }) =>
    Array.from({ length: TEAM[id] ?? 1 }, (_, i): StaffMember => {
      const personId = `${id}-${i}`
      return { ...createTestPerson(id, SKILL), id: personId, name: personId, level: LEVEL }
    }),
  )
  const game = createGame(seed, CASH)
  const tierId = LARGE_OFFICE.id
  const firm = catchUp(withStaff({ ...game, office: { ...game.office, tierId } }, ...people))
  return unwrap(foundCompany(firm, 'car-parts', 'Brightline'))
}

/** `at` is the hours of a station. Without it, a rich firm made up for the test. */
export const getTogetherId = (keys: readonly string[], at?: number): string => PREFIX + keys.join(',') + (at ? AT + at : '')

function readId(id: string): { keys: string[]; hours: number | null } {
  const [keys = '', hours] = id.slice(PREFIX.length).split(AT)
  return { keys: keys.split(','), hours: hours ? Number(hours) : null }
}

/** The scenario of an id from `getTogetherId`, so that a worker can build it again. */
export function readTogether(id: string): Scenario | undefined {
  if (!id.startsWith(PREFIX)) return undefined
  const { keys, hours } = readId(id)
  return {
    id,
    question: 'What does each of these bring?',
    setup: hours
      ? `The trading firm after ${hours} hours, played by the min-maxer.`
      : 'A rich firm with somebody in every job and a company of its own, played by somebody who uses everything.',
    years: 2,
    games: 4,
    variants: planMixes(keys.length).map((mix, i): Variant => ({
      id: `${i}`,
      label: `Mix ${i}`,
      create: hours ? createAt(hours) : create,
      player: hours ? getTestPlayer('min-maxer').play : runEverything,
      off: keys.filter((_, key) => !mix[key]),
    })),
    measures: [worth, worstFall, daysInDebt, factoryProfit],
    checks: [],
  }
}

/** Something that is there in half of the mixes, and what it is called. */
interface Row {
  label: string
  isOn: (mix: number) => boolean
  /** A pair is on if both or neither are there. What it brings on top is twice that difference. */
  times: number
}

interface Effect {
  value: number
  /** How far off it may be by chance, with 95% certainty. */
  margin: number
}

/** How many standard errors cover 95%. Few games to judge the chance by need more (Cornish-Fisher). */
const getCertainty = (freedom: number): number =>
  freedom < 1 ? Infinity : 1.96 + 2.37 / freedom + 2.82 / freedom ** 2

/**
 * What each row adds to a measure. Every seed is compared only with itself. What neither the seed
 * nor the rows explain is chance, and all games together show how large that is.
 */
export function getEffects(results: readonly JobResult[], measureId: string, rows: readonly Row[]): Effect[] | null {
  const games = results.map(({ job, values }) => ({ seed: job.seed, mix: Number(job.variantId), value: values[measureId] }))
  // A seed with a gap in it no longer has all others in balance.
  const gaps = new Set(games.filter(({ value }) => !isNumber(value)).map(({ seed }) => seed))
  const known = games.flatMap(({ seed, mix, value }) => (!gaps.has(seed) && isNumber(value) ? [{ seed, mix, value }] : []))
  if (known.length === 0) return null

  const seeds = [...new Set(known.map(({ seed }) => seed))]
  let unexplained = seeds.reduce((sum, seed) => {
    const values = known.filter((game) => game.seed === seed).map(({ value }) => value)
    const average = mean(values)
    return sum + values.reduce((total, value) => total + (value - average) ** 2, 0)
  }, 0)
  const differences = rows.map(({ isOn }) => {
    const read = (side: boolean) => known.filter(({ mix }) => isOn(mix) === side).map(({ value }) => value)
    return mean(read(true)) - mean(read(false))
  })
  for (const difference of differences) unexplained -= known.length * (difference / 2) ** 2
  const freedom = known.length - seeds.length - rows.length
  const error = 2 * Math.sqrt(Math.max(0, unexplained) / Math.max(1, freedom) / known.length)
  return differences.map((difference, i) => {
    const times = rows[i]?.times ?? 1
    return { value: difference * times, margin: error * times * getCertainty(freedom) }
  })
}

function formatEffect(effect: Effect | undefined, { format }: Measure): string {
  if (!effect) return '?'
  const { value, margin } = effect
  // The same games in another order may add up differently behind the last digit.
  if (Math.abs(value) < 1e-6) return 'none'
  const text = `${value > 0 ? '+' : ''}${format(value)}`
  if (!Number.isFinite(margin)) return text
  return Math.abs(value) > margin ? `**${text}** ±${format(margin)}` : `${text} ±${format(margin)}`
}

const getName = (key: string): string => {
  const id = key.replace('feature:', '')
  return id in FEATURES ? FEATURES[id as keyof typeof FEATURES].name : key
}

export function formatTogether(scenario: Scenario, results: readonly JobResult[], games: number, years: number): string {
  const { keys } = readId(scenario.id)
  const mixes = planMixes(keys.length)
  const { measures } = scenario
  const row = (cells: readonly string[]) => `| ${cells.join(' | ')} |`
  const rows: Row[] = keys.map((key, i) => ({ label: getName(key), isOn: (mix) => mixes[mix]?.[i] === true, times: 1 }))
  if (keys.length <= ALL_MIXES_UP_TO) {
    keys.forEach((a, i) => {
      keys.slice(i + 1).forEach((b, j) => {
        const isOn = (mix: number) => mixes[mix]?.[i] === mixes[mix]?.[i + 1 + j]
        rows.push({ label: `${getName(a)} with ${getName(b)}, on top`, isOn, times: 2 })
      })
    })
  }
  const effects = measures.map(({ id }) => getEffects(results, id, rows))
  const all = results.filter(({ job }) => job.variantId === '0')
  return [
    `## ${scenario.question}`,
    '',
    `${scenario.setup} ${games * mixes.length} games of ${years} market years, and each one counts for every row.`,
    'What having it changes, on average over the mixes of the others. Bold is more than chance, but about one of 20 numbers is bold by accident. "none" means that this player never uses it.',
    '',
    row(['', ...measures.map(({ label }) => label)]),
    row(['---', ...measures.map(() => '---:')]),
    row(['All of them on', ...measures.map(({ id, format }) => {
      const known = all.map(({ values }) => values[id]).filter(isNumber)
      return known.length > 0 ? format(mean(known)) : 'never'
    })]),
    ...rows.map(({ label }, i) =>
      row([label, ...measures.map((measure, column) => formatEffect(effects[column]?.[i], measure))]),
    ),
    ...(SWITCHED_OFF.length > 0 ? ['', `Off for everyone: ${SWITCHED_OFF.join(', ')}`] : []),
    '',
  ].join('\n')
}
