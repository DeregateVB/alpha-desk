/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'
import { formatDays, formatGrowth, formatRate, formatYears } from '../src/components/format'
import { daysToSeconds } from '../src/engine/realTime'

const sources = import.meta.glob<string>(
  ['../src/components/*.tsx', '../src/engine/*.ts', '../src/data/*.ts', '../src/help/*.ts'],
  { query: '?raw', import: 'default', eager: true },
)

/** A day trader is a job and no date. */
const CALENDAR =
  /(\/ ?|\b(per|a|every|this|last) )(year|month|week|quarter|day(?! traders?\b))\b(?!\.\w)|\b(market|\d+|\}) days?\b|\d-day\b|\bdays (ago|left)\b|\b(yearly|monthly|weekly|daily|today|tomorrow|yesterday)\b/i

const withoutComments = (code: string) => code.replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '')

describe('real time', () => {
  it('shows no in-game calendar to the player', () => {
    const found = Object.entries(sources).flatMap(([path, code]) =>
      withoutComments(code)
        .split('\n')
        // Text only: what is in quotes or between tags, not names in the code.
        .filter((line) => CALENDAR.test(line) && (/['"`>]/.test(line) || path.endsWith('.tsx')))
        .filter((line) => !/\bday %|\/ years\b/.test(line))
        .map((line) => `${path}: ${line.trim()}`),
    )
    expect(found).toEqual([])
  })

  it('reads times as seconds, minutes and hours', () => {
    expect(formatDays(1.5)).toBe('1.5 s')
    expect(formatDays(59.6)).toBe('1 min')
    expect(formatDays(252)).toBe('4 min 12 s')
    expect(formatYears(12)).toBe('50 min')
    expect(formatDays(3_900)).toBe('1 h 5 min')
    expect(formatDays(7_199)).toBe('2 h')
  })

  it('shows yearly amounts per minute', () => {
    expect(formatRate(4_200)).toBe('$1,000')
    expect(formatGrowth(-1).text).toBe('▼ 100.00%')
    expect(formatGrowth(0).className).toBe('text-muted')
  })

  // Rules keep market days and the fields show them as seconds.
  it('has market days of one second', () => {
    expect(daysToSeconds(1)).toBe(1)
  })
})
