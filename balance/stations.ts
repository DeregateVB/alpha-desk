import { TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { catchUp } from '../src/engine/firmPath'
import { hashText } from '../src/engine/rng'
import { migrateSave } from '../src/engine/save'
import { runTick } from '../src/engine/tick'
import type { GameState } from '../src/types/game'
import { growFirm, startFirm } from './firmJourney'
import { DAYS_PER_HOUR } from './journey'
import { getTestPlayer } from './testPlayers'
import { ageWorld } from './world'

/**
 * Trading firms as they are after some hours of play, so that a test starts where a feature
 * matters. Two different firms for each time, grown by the min-maxer. `npm run balance --
 * --stations` makes them again. They are normal saves, so they load in every later version.
 */

export const STATION_HOURS = [5, 15, 50, 100, 200] as const
export const FIRMS_PER_STATION = 2

/** Companies settle within the first hours, and a world costs half a minute for each of them. */
const WORLD_HOURS = 2
/** Real play at the end, for trades, clients, notes and all else that the fast way leaves out. */
const REAL_DAYS = DAYS_PER_HOUR / 2

export const getStationId = (hours: number, firm: number): string => `firm-${String(hours).padStart(3, '0')}h-${firm}`

export const STATION_IDS = STATION_HOURS.flatMap((hours) =>
  Array.from({ length: FIRMS_PER_STATION }, (_, i) => getStationId(hours, i + 1)))

/** Packed, because a search through the folder would otherwise print a whole save as one line. */
const FILES = import.meta.glob<string>('./stations/*.gz', { query: '?inline', import: 'default', eager: true })

async function unpack(url: string): Promise<string> {
  const packed = (await fetch(url)).body
  if (!packed) throw new Error('This station is empty.')
  return new Response(packed.pipeThrough(new DecompressionStream('gzip'))).text()
}

const SAVES = new Map(
  await Promise.all(
    Object.entries(FILES).map(async ([path, url]) => [path.replace(/^.*\/|\.gz$/g, ''), await unpack(url)] as const),
  ),
)

/** The time would be the seed of whatever a save lacks, and that would be another game every time. */
export function loadFixed(raw: unknown, seed: number): GameState {
  const { now } = Date
  Date.now = () => seed
  try {
    const state = migrateSave(raw)
    if (!state) throw new Error('This save cannot be read.')
    return { ...state, afk: { ...state.afk, run: null } }
  } finally {
    Date.now = now
  }
}

export function loadStation(id: string, seed = 7): GameState {
  const text = SAVES.get(id)
  if (!text) throw new Error(`There is no station ${id}. Make them with: npm run balance -- --stations`)
  return loadFixed(JSON.parse(text), seed)
}

/** A start for any variant: the firms take turns, and every seed has other luck from here on. */
export const createAt = (hours: number) => (seed: number): GameState => ({
  ...loadStation(getStationId(hours, (seed % FIRMS_PER_STATION) + 1)),
  rngState: hashText(`station-${seed}`),
})

/** Up to here all of it is really played, because the fast way makes young firms poorer than they are. */
const REAL_HOURS = 5

/** Years of growth in seconds, then an older world, then half an hour as it really is. */
export function makeStation(id: string): { id: string; text: string } {
  const [, hours, firm] = id.match(/^firm-(\d+)h-(\d+)$/)?.map(Number) ?? []
  if (!hours || !firm) throw new Error(`Unknown station: ${id}`)
  const { play } = getTestPlayer('min-maxer')
  let state = startFirm(firm)
  const realDays = hours > REAL_HOURS ? REAL_DAYS : hours * DAYS_PER_HOUR
  if (hours > REAL_HOURS) {
    const grown = growFirm(state, hours - WORLD_HOURS - REAL_DAYS / DAYS_PER_HOUR, play)
    state = catchUp(ageWorld(grown, WORLD_HOURS * DAYS_PER_HOUR))
  }
  for (let day = 0; day < realDays; day++) {
    state = play(state)
    for (let i = 0; i < TICKS_PER_DAY; i++) state = runTick(state, TICK_DT)
  }
  return { id, text: JSON.stringify(state) }
}
