/// <reference types="vite/client" />
import { expect, test } from 'vitest'
import { DAYS_PER_YEAR, RESCUE_LIMIT, RESCUE_LOAN, RESCUE_REPAY_FROM, STARTING_CASH } from '../src/data/config'
import { EQUIPMENT } from '../src/data/equipment'
import { INDUSTRIES } from '../src/data/industries'
import { MINES } from '../src/data/mines'
import { goalPrice, MONEY_STAGES, roundUpNice } from '../src/data/money'
import { OFFICE_TIERS } from '../src/data/offices'
import { getBranches } from '../src/engine/factory'

const sources = import.meta.glob<string>('../src/data/*.ts', { query: '?raw', import: 'default', eager: true })

test('a price goes up to the next nice number', () => {
  expect([1, 999, 8_700, 10_000, 10_001, 62_500, 230_000].map(roundUpNice))
    .toEqual([1, 1_000, 10_000, 10_000, 12_500, 75_000, 250_000])
  expect(roundUpNice(0)).toBe(0)
  for (let value = 3; value < 1e10; value *= 1.37) {
    expect(roundUpNice(value)).toBeGreaterThanOrEqual(value * (1 - 1e-6))
    // A nice price is nice already.
    expect(roundUpNice(roundUpNice(value))).toBe(roundUpNice(value))
  }
})

test('the same goal costs about ten times as much one stage later, until numbers may jump', () => {
  const times = Object.values(MONEY_STAGES).map((stage) => stage.times)
  expect(times).toEqual([1, 10, 100, 1_000, 100_000])
  expect(goalPrice('small', 'medium')).toBe(goalPrice('first', 'medium') * 10)
  expect(() => goalPrice('first', 'medium', 10)).toThrow('another step')
})

test('what somebody saves for picks a place on the scale', () => {
  const found = Object.entries(sources)
    .filter(([, code]) => /\bcost: [\d_]{4,}/.test(code))
    .map(([path]) => path.replace(/^.*\//, ''))
  expect(found, 'Use goalPrice() or earningPrice() of src/data/money.ts').toEqual([])
})

test('whatever earns money by itself costs about as much for what it brings', () => {
  // One day is one second, so this is how many minutes a line or a mine takes to pay for itself.
  const minutes = [
    ...INDUSTRIES.flatMap((industry) => getBranches(industry)).map(({ goodId, line, netMargin }) => ({
      id: goodId,
      wait: line.cost / ((line.revenueAnnual * netMargin - line.upkeepAnnual) / DAYS_PER_YEAR) / 60,
    })),
    ...MINES.map(({ id, cost, revenueAnnual, netMargin }) => ({
      id,
      wait: cost / ((revenueAnnual * netMargin) / DAYS_PER_YEAR) / 60,
    })),
  ]
  for (const { id, wait } of minutes) {
    expect(wait, id).toBeGreaterThan(15)
    expect(wait, id).toBeLessThan(40)
  }
})

test('a new firm has to save for its first office, and each one is a larger step', () => {
  const [, first] = OFFICE_TIERS
  expect(first?.cost).toBeGreaterThan(STARTING_CASH * 2)
  const steps = OFFICE_TIERS.slice(2).map((tier, i) => tier.cost / (OFFICE_TIERS[i + 1]?.cost ?? 1))
  for (const [i, step] of steps.entries()) expect(step).toBeGreaterThan(i === 0 ? 2 : (steps[i - 1] ?? 0))
  // Something small is in reach from the first minute.
  expect(Math.min(...EQUIPMENT.map(({ levels }) => levels[0].cost))).toBeLessThan(STARTING_CASH / 10)
  expect(RESCUE_LIMIT).toBeLessThan(RESCUE_LOAN)
  expect(RESCUE_LOAN).toBeLessThan(RESCUE_REPAY_FROM)
  expect(RESCUE_REPAY_FROM).toBeLessThan(STARTING_CASH)
})
