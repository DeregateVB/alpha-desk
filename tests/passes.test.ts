import { afterEach, expect, test } from 'vitest'
import { TICKS_PER_DAY } from '../src/data/config'
import { explainLeft, getSkipCode, isHeard, listenToPasses, type PassNote, type SkipNote } from '../src/engine/desk/passes'
import type { Option } from '../src/engine/decision'
import type { OrderPlan } from '../src/engine/desk'
import { getMarket } from '../src/engine/listings'
import type { GameState } from '../src/types/game'
import { createPerson, runDays, withStaff } from './helpers'

const trader = createPerson('trader', 'tess', 60)
const start = withStaff(3, trader)

const listen = (state: GameState, days: number) => {
  const notes: PassNote[] = []
  listenToPasses((note) => notes.push(note))
  const end = runDays(state, days)
  listenToPasses(null)
  return { notes, end }
}

afterEach(() => listenToPasses(null))

test('listening never changes the game', () => {
  const { notes, end } = listen(start, 120)
  expect(isHeard()).toBe(false)
  expect(notes.length).toBeGreaterThan(0)
  expect(end).toEqual(runDays(start, 120))
})

test('every day of a trader has a reason, and every look says why things were left out', () => {
  const { notes } = listen(start, 120)
  const days = new Set(notes.map(({ tick }) => tick / TICKS_PER_DAY))
  expect(days.size).toBeGreaterThanOrEqual(119)
  const looks = notes.filter(({ code }) => code === 'look')
  expect(looks.length).toBeGreaterThan(0)
  // Not always `wanted`: somebody bold also looks at what they do not quite believe in.
  for (const { skips, subject } of looks) expect(skips.some(({ assetId }) => assetId === subject?.assetId)).toBe(true)
  for (const { skips } of notes.filter(({ code }) => code === 'nothing')) expect(skips.some(({ code }) => code === 'wanted')).toBe(false)
  for (const { amount, limit } of notes.filter(({ code, subject }) => code === 'traded' && subject?.action === 'buy')) {
    expect(amount).toBeGreaterThan(0)
    expect(limit).toBeGreaterThan(0)
  }
})

test('whoever owes wages buys nothing, and says so', () => {
  const { firm } = start.accounts
  if (!firm) throw new Error('No firm')
  const broke = { ...start, accounts: { ...start.accounts, firm: { ...firm, cash: 0, upkeep: { ...firm.upkeep, unpaid: 1e9 } } } }
  // A rescue loan pays the wages soon after, so only the first search counts.
  const skips = listen(broke, 5).notes.find((note) => note.skips.length > 0)?.skips ?? []
  expect(skips.length).toBeGreaterThan(0)
  expect(new Set(skips.map(({ code }) => code))).toEqual(new Set(['owes']))
})

test('the first thing that speaks against an order gives the code', () => {
  expect(getSkipCode(-1, -2, -3)).toBe('opinion')
  expect(getSkipCode(1, -1, -2)).toBe('doubt')
  expect(getSkipCode(3, 1, -1)).toBe('costs')
  expect(getSkipCode(3, 2, 1)).toBe('wanted')
})

test('what they wanted and left was against their character, or overlooked', () => {
  const [def] = getMarket(start).stocks
  if (!def) throw new Error('No stocks')
  const option: Option<OrderPlan> = {
    choice: { order: { kind: 'buy', def, shares: 1, research: null }, reason: '' },
    value: 1,
    scale: 100,
    leans: { bold: 1 },
    belief: { estimate: 1, tempted: 0, alone: 1 },
  }
  const explain = (bold: number) => {
    const skips: SkipNote[] = [{ side: 'buy', assetId: def.id, code: 'wanted' }]
    explainLeft(skips, [option], { bold })
    return skips[0]?.code
  }
  expect(explain(-1)).toBe('leaning')
  expect(explain(0)).toBe('overlooked')
})
