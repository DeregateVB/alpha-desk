import { describe, expect, test } from 'vitest'
import { DAYS_PER_YEAR, START_TRUST } from '../src/data/config'
import { WISHES } from '../src/data/wishes'
import { decide, type Leanings, type Option } from '../src/engine/decision'
import { askFor, createMind, describeCharacter, explain, followTrust, getDeservedTrust, getLeanings } from '../src/engine/minds'
import type { Mind } from '../src/types/game'

const THRIFTY: Leanings = { generous: -0.8 }
const live = (character: Leanings, mind: Mind, years: number): Mind => {
  for (let day = 0; day < years * DAYS_PER_YEAR; day++) mind = followTrust(character, mind)
  return mind
}

describe('wishes', () => {
  test('move people, and more the more they trust the player', () => {
    const wary = getLeanings(THRIFTY, { wishId: 'best-people', trust: 0.2 })
    const loyal = getLeanings(THRIFTY, { wishId: 'best-people', trust: 0.9 })
    expect(wary.generous).toBeLessThan(0)
    expect(loyal.generous).toBeGreaterThan(0)
    expect(getLeanings(THRIFTY, createMind())).toEqual(THRIFTY)
    expect(getLeanings(THRIFTY, { wishId: 'gone', trust: 1 })).toEqual(THRIFTY)
  })

  test('never force anyone: a much better option still wins', () => {
    const options: Option<string>[] = [
      { choice: 'good', value: 100, scale: 100, leans: { growth: -1 } },
      { choice: 'bad', value: 10, scale: 100, leans: { growth: 1 } },
    ]
    const leanings = getLeanings({}, { wishId: 'grow', trust: 1 })
    let rngState = 7
    let good = 0
    for (let i = 0; i < 200; i++) {
      const decision = decide(rngState, options, 99, leanings)
      rngState = decision.rngState
      if (decision.picked?.choice === 'good') good++
    }
    expect(good).toBeGreaterThan(180)
  })
})

describe('trust', () => {
  test('grows with a free hand and falls when a wish goes against the character', () => {
    expect(live(THRIFTY, createMind(), 3).trust).toBeGreaterThan(START_TRUST)
    const fits = live(THRIFTY, askFor(createMind(), 'save-money'), 3)
    const hurts = live(THRIFTY, askFor(createMind(), 'best-people'), 3)
    expect(fits.trust).toBeGreaterThan(START_TRUST)
    expect(hurts.trust).toBeLessThan(START_TRUST)
    for (const { id } of WISHES) {
      const deserved = getDeservedTrust({ bold: 1, generous: -1, growth: -1 }, { wishId: id, trust: 0 })
      expect(deserved).toBeGreaterThanOrEqual(0)
      expect(deserved).toBeLessThanOrEqual(1)
    }
  })

  test('is lost by asking for something else all the time', () => {
    let mind = createMind()
    for (let i = 0; i < 4; i++) mind = askFor(askFor(mind, 'grow'), 'save-money')
    expect(mind.trust).toBeLessThan(START_TRUST / 2)
    expect(askFor(mind, null).trust).toBe(mind.trust)
  })
})

test('people say why they did something, and whose idea it was', () => {
  expect(describeCharacter({ generous: 0.7, growth: 0.4 })).toBe('Likes to hire expensive people, loves to build')
  expect(describeCharacter({})).toBe('')
  expect(explain('worth', THRIFTY, createMind())).toBe('It pays off')
  expect(explain('generous', THRIFTY, createMind())).toBe('I do not pay more than I must')
  expect(explain('growth', THRIFTY, { wishId: 'grow', trust: 0.5 })).toBe('You asked me: grow')
})
