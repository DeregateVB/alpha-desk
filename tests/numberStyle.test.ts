import { afterEach, expect, test } from 'vitest'
import { formatMoney, formatWholeMoney } from '../src/components/format'
import { setNumberStyle } from '../src/components/numberStyle'

afterEach(() => setNumberStyle('short'))

test('large amounts stay short however large they get', () => {
  expect(formatMoney(9_999_999)).toBe('$9,999,999.00')
  expect(formatMoney(12_345_678)).toBe('$12.35M')
  expect(formatWholeMoney(-4_200_000_000)).toBe('-$4.2B')
  expect(formatMoney(999_999_999)).toBe('$1B')
  expect(formatMoney(3e15)).toBe('$3Qa')
  expect(formatMoney(7.5e40)).toBe('$7.5e40')
})

test('the player picks another way to write them', () => {
  setNumberStyle('words')
  expect(formatMoney(4_200_000_000)).toBe('$4.2 billion')
  setNumberStyle('powers')
  expect(formatMoney(4_200_000_000)).toBe('$4.2e9')
  expect(formatMoney(1_500)).toBe('$1,500.00')
})
