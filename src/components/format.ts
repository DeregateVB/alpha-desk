import type { RuleUnit } from '../data/automation'
import type { BonusView } from '../engine/selectors'

/** Display formatting only. */

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const usdCompact = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 2,
})
const usdWhole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
const shares = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 })

export const formatMoney = (value: number) =>
  Math.abs(value) >= 10_000_000 ? usdCompact.format(value) : usd.format(value)

/** For large businesses, where cents only get in the way. */
export const formatWholeMoney = (value: number) =>
  Math.abs(value) >= 10_000_000 ? usdCompact.format(value) : usdWhole.format(value)

export const formatShares = (value: number) => shares.format(value)

export const formatPercent = (value: number, digits = 2) => `${(value * 100).toFixed(digits)}%`

export const formatDays = (days: number) => `${days.toFixed(1)} ${days.toFixed(1) === '1.0' ? 'day' : 'days'}`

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

export function formatBonus({ change, seconds }: BonusView): string {
  if (!change && !seconds) return '–'
  if (change === null) return `+${(seconds ?? 0).toFixed(1)} s`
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
