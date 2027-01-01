import { expect, test } from 'vitest'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { fireStaff } from '../src/engine/actions'
import { decide, type Option } from '../src/engine/decision'
import { getHappening } from '../src/engine/happenings'
import { getTeamwork } from '../src/engine/influence'
import { migrateSave } from '../src/engine/save'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import type { GameState } from '../src/types/game'
import { runDays } from './helpers'

function createPerson(role: 'trader' | 'analyst', id: string, skill: number) {
  const candidate = STAFF_CANDIDATES.find((c) => c.role === role)
  if (!candidate) throw new Error(role)
  const skills = Object.fromEntries(Object.keys(candidate.skills).map((key) => [key, skill]))
  return createStaffMember({ ...candidate, id, name: id, skills, salaryPerMinute: 0 }, 'firm')
}

const SEED = 3
const createTeam = (seed: number): GameState => ({
  ...createInitialState(seed),
  staff: [createPerson('trader', 'tess', 25), createPerson('analyst', 'ana', 90)],
})

/** All trades of a game, because the log keeps only the last ones. */
function play(state: GameState, days: number) {
  const trades: GameState['desk']['trades'] = []
  for (let day = 0; day < days; day++) {
    state = runDays(state, 1)
    trades.push(...state.desk.trades.filter(({ tick }) => tick === state.tick))
  }
  return { state, trades }
}

test('what help did is what the same person would have done alone, with the same luck', () => {
  const values = [30, -20, 10, 45]
  const plain = values.map((value, choice): Option<number> => ({ choice, value, scale: 100, temptation: -value }))
  const helped = plain.map((option) => ({ ...option, skill: 80 }))
  const seen = new Set<string | null>()
  for (let seed = 1; seed < 400; seed++) {
    expect(decide(seed, plain, 20).picked?.help ?? null).toBeNull()
    const { picked } = decide(seed, helped.slice(0, 1), 20)
    if (!picked) continue
    seen.add(picked.help)
    // With a single option the luck is the same in both, so the two can be compared.
    const alone = decide(seed, plain.slice(0, 1), 20).picked
    expect(picked.help === 'agreed').toBe(alone !== null)
  }
  expect(seen).toEqual(new Set(['found', 'convinced', 'agreed']))
})

test('the parts of an analyst add up to what they are credited with', { tags: 'slow' }, () => {
  const { state, trades } = play(createTeam(5), 700)
  const parts = trades.flatMap((trade) => trade.parts ?? [])
  expect(parts.length).toBeGreaterThan(4)
  const money = parts.reduce((sum, part) => sum + (part.money ?? 0), 0)
  const ana = state.staff.find(({ id }) => id === 'ana')
  expect(money).toBeCloseTo(ana?.record.grossAlpha ?? 0, 4)
  expect(state.influence.reduce((sum, link) => sum + link.money, 0)).toBeCloseTo(money, 4)
  // One entry per pair and kind, however long the game runs.
  expect(state.influence.length).toBeLessThanOrEqual(2)
  expect(getTeamwork(state, 'ana').every(({ isHelped, name }) => isHelped && name === 'tess')).toBe(true)
  expect(getTeamwork(state, 'tess').every(({ isHelped, name }) => !isHelped && name === 'ana')).toBe(true)
})

test('nobody gets credit for a trader who works alone', () => {
  const team = createTeam(5)
  const { state, trades } = play({ ...team, staff: team.staff.slice(0, 1) }, 100)
  expect(trades.length).toBeGreaterThan(0)
  expect(trades.flatMap(({ parts = [] }) => parts)).toEqual([])
  expect(state.influence).toEqual([])
})

test('the line about what happened stays for a while and shows a real trade', () => {
  // Whether a trade that the line can show happens in a short stretch is luck, and any change of the
  // game moves that luck. So look at a few games, and judge the first one that has a line.
  const watch = (seed: number): (string | undefined)[] => {
    let state = runDays(createTeam(seed), 60)
    const keys: (string | undefined)[] = []
    for (let day = 0; day < 60; day++) {
      state = runDays(state, 1)
      keys.push(getHappening(state, 'firm')?.key)
    }
    return keys
  }
  let keys: (string | undefined)[] = []
  for (let seed = 1; seed <= 8 && !keys.some(Boolean); seed++) keys = watch(seed)
  expect(keys.some(Boolean)).toBe(true)
  const changes = keys.filter((key, day) => day > 0 && key !== keys[day - 1]).length
  expect(changes).toBeLessThanOrEqual(10)
})

test('it survives a save, and goes when someone leaves', () => {
  const { state } = play(createTeam(SEED), 200)
  expect(state.influence.length).toBeGreaterThan(0)
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
  expect(loaded?.influence).toEqual(state.influence)
  expect(loaded?.desk).toEqual(state.desk)
  const fired = fireStaff(state, 'ana')
  expect(fired.ok && fired.state.influence).toEqual([])
  const broken = migrateSave({ ...JSON.parse(JSON.stringify(state)), influence: [{ kind: 'gone' }, null, 4] })
  expect(broken?.influence).toEqual([])
})
