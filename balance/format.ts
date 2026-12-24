import { SECONDS_PER_YEAR } from '../src/data/config'

/** How numbers look in the report. */

const dollarFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

export const dollars = (value: number): string =>
  `${value < 0 ? '-' : ''}$${dollarFormat.format(Math.abs(value))}`
export const percent = (value: number): string => `${(value * 100).toFixed(1)}%`
export const count = (value: number): string => value.toFixed(1)
export const years = (value: number): string => `year ${value.toFixed(1)}`

/** Real time at normal speed, from market years. */
export const playMinutes = (value: number): string => `${Math.round((value * SECONDS_PER_YEAR) / 60)} min`
