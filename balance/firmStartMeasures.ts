import { getOfficeTier } from '../src/engine/office'
import type { JournalKind, OfficeTier } from '../src/types/game'
import { count, dollars, percent, playMinutes } from './format'
import { getWorth } from './measures'
import type { Measure } from './types'

/** What the first hour of a firm is like, in minutes of play. One market day is one second. */

const SECONDS_PER_MINUTE = 60
const DAYS_PER_YEAR = 252

/** When the firm has moved in there or further. */
export const minutesToOffice = (tier: OfficeTier): Measure => ({
  id: `minutes-to-${tier.id}`,
  label: `${tier.name} after`,
  format: playMinutes,
  start: () => {
    let days = 0
    let reached: number | null = null
    return {
      watch: (state) => {
        days++
        if (reached === null && getOfficeTier(state).cost >= tier.cost) reached = days / DAYS_PER_YEAR
      },
      read: () => reached,
    }
  },
})

export const worthAfter = (minutes: number): Measure => ({
  id: `worth-after-${minutes}`,
  label: `Worth after ${minutes} min`,
  format: dollars,
  start: () => {
    let days = 0
    let value: number | null = null
    return {
      watch: (state) => {
        days++
        if (days === minutes * SECONDS_PER_MINUTE) value = getWorth(state)
      },
      read: () => value,
    }
  },
})

/** The smallest share that was ever left of the money at the start. */
export const lowestWorth: Measure = {
  id: 'lowestWorth',
  label: 'Lowest worth, of the start',
  format: percent,
  start: (start) => {
    let lowest = 1
    return {
      watch: (state) => {
        lowest = Math.min(lowest, getWorth(state) / getWorth(start))
      },
      read: () => lowest,
    }
  },
}

const GOOD_MOMENTS: readonly JournalKind[] = [
  'levelUp', 'milestone', 'stageReached', 'officeMoved', 'clientPaid', 'clientThanked', 'lineFound', 'talentShown',
]

/** How often something good happened to the firm in the first minutes. */
export const goodMoments = (minutes: number): Measure => ({
  id: 'goodMoments',
  label: `Good moments in ${minutes} min`,
  format: count,
  start: (start) => {
    let days = 0
    let moments = 0
    let last = start.tick
    return {
      watch: ({ journal, tick }) => {
        days++
        if (days > minutes * SECONDS_PER_MINUTE) return
        moments += journal.filter((entry) => entry.tick > last && GOOD_MOMENTS.includes(entry.kind)).length
        last = tick
      },
      read: () => moments,
    }
  },
})
