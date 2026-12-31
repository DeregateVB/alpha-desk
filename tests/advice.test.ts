import { afterEach, describe, expect, test } from 'vitest'
import { TICKS_PER_DAY } from '../src/data/config'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { DIGGING, getAdviceAttention, getAdviceFactor, getAdviceLessons, getBestSplit, getBond, getDigging, getPartsWorth } from '../src/engine/advice'
import { giveAdvice } from '../src/engine/adviceStage'
import { getAdvisedByView, getAdviceView } from '../src/engine/adviceView'
import { getInsightReader } from '../src/engine/desk'
import { getMarket } from '../src/engine/listings'
import { migrateSave } from '../src/engine/save'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState, StaffMember, StaffRole } from '../src/types/game'
import { findBrokenNumbers, runDays } from './helpers'

afterEach(() => setSwitchedOff())

function createPerson(role: StaffRole, skill: number, id: string = role, change: Partial<StaffMember> = {}): StaffMember {
  const model = STAFF_CANDIDATES.find((candidate) => candidate.role === role)!
  const skills = Object.fromEntries(Object.keys(model.skills).map((key) => [key, skill]))
  return { ...createStaffMember({ ...model, id, name: id, skills, traits: [], salaryPerMinute: 0 }), assignment: { scope: 'macro' }, ...change }
}

const TRADERS = ['a', 'b', 'c', 'd', 'e'].map((id) => createPerson('trader', 40, id))
const withSetting = (setting: number): Partial<StaffMember> => ({ mandate: { budgetShare: 0.5, setting } })

function createOffice(...staff: StaffMember[]): GameState {
  const state = createInitialState(1)
  return { ...state, accounts: { ...state.accounts, firm: { ...state.accounts.firm, cash: 100_000 } }, staff }
}

/** Only the analysts think, day after day. */
function think(state: GameState, days = 200): GameState {
  for (let i = 0; i < days; i++) state = giveAdvice({ ...state, tick: state.tick - (state.tick % TICKS_PER_DAY) + TICKS_PER_DAY })
  return state
}

const units = (state: GameState, analyst: string, id: string) => state.attention.people[analyst]?.parts[id]?.units ?? 0
const find = (state: GameState, id: string) => state.staff.find((member) => member.id === id)!

describe('the time of an analyst', () => {
  test('is limited, all of it goes somewhere, and one trader alone is helped as before', () => {
    const state = think(createOffice(TRADERS[0]!, createPerson('analyst', 60)))
    const analyst = find(state, 'analyst')
    expect(units(state, 'analyst', 'a') + units(state, 'analyst', DIGGING)).toBe(getAdviceAttention(analyst))
    expect(getPartsWorth(2)).toBeCloseTo(1)
    expect(getAdviceFactor(state, analyst, 'a')).toBeGreaterThan(0.6)
  })

  test('a large team gets less each, and a second analyst looks after others', () => {
    const analyst = createPerson('analyst', 90, 'one', withSetting(-1))
    const alone = think(createOffice(...TRADERS, analyst))
    const both = think(createOffice(...TRADERS, analyst, createPerson('analyst', 90, 'two', withSetting(-1))))
    const helped = (state: GameState) => TRADERS.filter(({ id }) => state.staff.some((member) => units(state, member.id, id) > 0)).length
    expect(helped(alone)).toBeLessThan(TRADERS.length)
    expect(helped(both)).toBeGreaterThan(helped(alone))
  })

  test('follows the setting, and more digging brings more', () => {
    const run = (setting: number) => think(createOffice(...TRADERS, createPerson('analyst', 60, 'analyst', { level: 40, ...withSetting(setting) })))
    const [help, dig] = [run(-1), run(1)]
    expect(units(dig, 'analyst', DIGGING)).toBeGreaterThan(units(help, 'analyst', DIGGING) + 1)
    expect(getDigging(dig, find(dig, 'analyst'))).toBeGreaterThan(1.3)
    expect(getDigging(help, find(help, 'analyst'))).toBeLessThan(0.8)
  })

  test('nobody ever forgets a partner, not even over a break', () => {
    const state = think(createOffice(TRADERS[0]!, createPerson('analyst', 60)))
    const before = getBond(state, 'analyst', 'a')
    expect(before).toBeGreaterThan(0)
    const away = { ...state, staff: state.staff.map((m) => (m.id === 'a' ? { ...m, resting: true } : m)) }
    expect(getBond(think(away, 60), 'analyst', 'a')).toBe(before)
  })

  test('makes traders judge better and learn faster, and only while the analyst is there', () => {
    const state = think(createOffice(TRADERS[0]!, createPerson('analyst', 80, 'analyst', withSetting(-1))))
    const [def] = getMarket(state).assets
    const read = (s: GameState) => getInsightReader(s, find(s, 'a'))(def!)
    expect(read(state).skill).toBeGreaterThan(read(state).alone)
    expect(getAdviceLessons(state, find(state, 'a'))).toBeGreaterThan(1)
    expect(getAdvisedByView(state, find(state, 'a'))?.names).toEqual(['analyst'])
    const away = { ...state, staff: state.staff.map((m) => (m.id === 'analyst' ? { ...m, resting: true } : m)) }
    expect(read(away).skill).toBe(read(away).alone)
    expect(getAdvisedByView(away, find(away, 'a'))).toBeNull()
  })

  test('with the switch off everyone gets full help', () => {
    const state = think(createOffice(...TRADERS, createPerson('analyst', 60)))
    setSwitchedOff(['feature:analystTime'])
    expect(getAdviceFactor(state, find(state, 'analyst'), 'e')).toBe(1)
    expect(getDigging(state, find(state, 'analyst'))).toBe(1)
    expect(getAdviceView(state, find(state, 'analyst'))).toBeNull()
  })

  test('the best split puts parts where they do most', () => {
    expect(getBestSplit([1], 2)).toBeCloseTo(getPartsWorth(2))
    expect(getBestSplit([1, 1], 2)).toBeCloseTo(2 * getPartsWorth(1))
    expect(getBestSplit([], 3)).toBe(0)
  })
})

test('a real game stays sound, and a save keeps who helps whom', () => {
  const state = runDays(createOffice(...TRADERS.slice(0, 3), createPerson('analyst', 50)), 120)
  expect(findBrokenNumbers(state)).toEqual([])
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))!
  expect(loaded.attention).toEqual(state.attention)
  const broken = migrateSave({ ...JSON.parse(JSON.stringify(state)), attention: { people: { analyst: { parts: { gone: { units: 2 }, a: 'x' }, together: { gone: 4 } }, nobody: {} } } })!
  expect(broken.attention.people).toEqual({ analyst: { nextTick: 0, parts: {}, together: {} } })
})

test('an analyst of the firm also helps a trader who works for a client, but no other team', () => {
  const analyst = createPerson('analyst', 60)
  const at = (accountId: string) => {
    const base = createOffice({ ...TRADERS[0]!, accountId }, TRADERS[1]!, analyst)
    return think({ ...base, accounts: { ...base.accounts, [accountId]: { ...base.accounts.firm, id: accountId } } })
  }
  const help = (state: GameState) => {
    const read = getInsightReader(state, find(state, 'a'))
    return Math.max(...getMarket(state).assets.slice(0, 30).map((def) => read(def).skill - read(def).alone))
  }
  const client = at('client-1')
  expect(units(client, 'analyst', 'a')).toBeGreaterThan(0)
  expect(help(client)).toBeGreaterThan(0)
  expect(getAdvisedByView(client, find(client, 'a'))?.names).toEqual(['analyst'])
  expect(help(at('team-1'))).toBe(0)
  setSwitchedOff(['feature:clientSupport'])
  expect(help(at('client-1'))).toBe(0)
})
