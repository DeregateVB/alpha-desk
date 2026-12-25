import type { RuleUnit } from '../data/automation'
import { HISTORY_INTERVAL_TICKS, HISTORY_LENGTH, TICKS_PER_DAY } from '../data/config'
import {
  RATE_PERIOD,
  daysToSeconds,
  minuteToRate,
  yearlyToGrowth,
  yearlyToRate,
  yearsToDays,
} from '../engine/realTime'
import type { BonusView } from '../engine/selectors'
import { writeLarge } from './numberStyle'

/** Display formatting only. */

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const usdWhole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
const shares = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 })

/** From here on only the first digits count. */
const LARGE = 10_000_000
const formatLarge = (value: number) => `${value < 0 ? '-' : ''}$${writeLarge(value)}`

export const formatMoney = (value: number) => (Math.abs(value) >= LARGE ? formatLarge(value) : usd.format(value))

/** For large businesses, where cents only get in the way. */
export const formatWholeMoney = (value: number) =>
  Math.abs(value) >= LARGE ? formatLarge(value) : usdWhole.format(value)

/** Two digits that count, for what is only an estimate: 14,873.21 is "about $15,000". */
export const formatAbout = (value: number) =>
  `about ${formatWholeMoney(Number(value.toPrecision(2)))}`

export const formatShares = (value: number) => shares.format(value)

export const formatPercent = (value: number, digits = 2) => `${(value * 100).toFixed(digits)}%`

// Real time -------------------------------------------------------------------

/** Goes behind every amount of `formatRate`, such as "$20 / min". */
export const PER = RATE_PERIOD.short
/** The same in a sentence. */
export const PER_LONG = RATE_PERIOD.long

/** A yearly amount of money, for the period in `PER`. */
export const formatRate = (annual: number) => formatWholeMoney(yearlyToRate(annual))

/** Like `formatRate`, for small amounts where cents count. */
export const formatExactRate = (annual: number) => formatMoney(yearlyToRate(annual))

/** An amount that the trading firm counts per minute. */
export const formatMinuteRate = (perMinute: number) => formatMoney(minuteToRate(perMinute))

/** A yearly share, such as a dividend yield. */
export const formatShareRate = (annual: number, digits = 2) =>
  formatPercent(yearlyToRate(annual), digits)

/** Yearly growth, with its direction. */
export const formatGrowth = (annual: number) => formatSigned(yearlyToGrowth(annual), formatPercent)

/** Market days as real time: "45 s", "4 min 12 s", "50 min" or "1 h 5 min". */
export function formatDays(days: number): string {
  const exact = daysToSeconds(days)
  if (exact < 10) return `${Number(exact.toFixed(1))} s`
  const seconds = Math.round(exact)
  if (seconds < 60) return `${seconds} s`
  if (seconds < 600) return join([Math.floor(seconds / 60), 'min'], [seconds % 60, 's'])
  const minutes = Math.round(seconds / 60)
  return minutes < 60 ? `${minutes} min` : join([Math.floor(minutes / 60), 'h'], [minutes % 60, 'min'])
}

function join(...parts: [count: number, unit: string][]): string {
  return parts
    .filter(([count]) => count > 0)
    .map(([count, unit]) => `${count} ${unit}`)
    .join(' ')
}

export const formatYears = (years: number) => formatDays(yearsToDays(years))

/** How far back the price charts and changes go. */
export const HISTORY_SPAN = formatDays((HISTORY_LENGTH * HISTORY_INTERVAL_TICKS) / TICKS_PER_DAY)

export const formatAgo = (days: number) => (days === 0 ? 'just now' : `${formatDays(days)} ago`)

// -----------------------------------------------------------------------------

export function formatUnit(value: number, unit: RuleUnit): string {
  switch (unit) {
    case 'percent':
      return `${value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}%`
    case 'money':
      return formatMoney(value)
    case 'days':
      return formatDays(value)
    case 'shares':
      return formatShares(value)
  }
}

export function formatBonus({ change, seconds, points, isPlain }: BonusView): string {
  if (isPlain) return ''
  if (points) return `${points < 0 ? '−' : '+'}${Math.abs(points)} skill`
  if (!change && !seconds) return '–'
  if (change === null) return `+${(seconds ?? 0).toFixed(1)} s`
  // From here on nobody thinks in percent any more.
  if (change >= 2) return `${Number((1 + change).toFixed(1))}×`
  return `${change < 0 ? '−' : '+'}${formatPercent(Math.abs(change), 1)}`
}

/** Direction by sign and arrow, so it never depends on colour alone. */
export function formatSigned(value: number, format: (abs: number) => string) {
  const text = format(Math.abs(value))
  if (!/[1-9]/.test(text)) return { text: text, className: 'text-muted' }
  return value > 0
    ? { text: `▲ ${text}`, className: 'text-up' }
    : { text: `▼ ${text}`, className: 'text-down' }
}

export const formatArea = (area: number): string => `${area.toLocaleString('en-US')} m²`
