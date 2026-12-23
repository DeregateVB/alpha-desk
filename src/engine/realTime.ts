import { DAYS_PER_YEAR, SECONDS_PER_YEAR, TICKS_PER_DAY, TICKS_PER_SECOND } from '../data/config'

/**
 * The only place that turns market time into time that the player sees. The engine counts
 * in market days and years, but the player never does: the game runs in real time. All
 * values are for normal speed.
 */

/** The time that every income, cost and rate is shown for. Change it here, and all follow. */
export const RATE_PERIOD = { seconds: 60, short: '/ min', long: 'per minute' } as const

const PERIODS_PER_YEAR = SECONDS_PER_YEAR / RATE_PERIOD.seconds

/** A yearly amount or share, such as a wage or a dividend yield, as what comes in one period. */
export const yearlyToRate = (annual: number): number => annual / PERIODS_PER_YEAR

/** An amount per minute, as the trading firm counts its costs. */
export const minuteToRate = (perMinute: number): number => (perMinute * RATE_PERIOD.seconds) / 60

/** Yearly growth builds on itself, so a period of it is a root and not a part. */
export const yearlyToGrowth = (annual: number): number =>
  Math.max(0, 1 + annual) ** (1 / PERIODS_PER_YEAR) - 1

export const daysToSeconds = (days: number): number => (days * TICKS_PER_DAY) / TICKS_PER_SECOND

export const yearsToDays = (years: number): number => years * DAYS_PER_YEAR
