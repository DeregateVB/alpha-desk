import { staysWithin } from '../checks'
import { daysInDebt, newsPerMinute, quietMinutes, returnPerYear, teamSize, worstFall } from '../measures'
import { createAt, STATION_HOURS } from '../stations'
import { getTestPlayer } from '../testPlayers'
import type { Scenario, Variant } from '../types'

const variants = STATION_HOURS.map((hours): Variant => ({
  id: `${hours}h`,
  label: `After ${hours} hours`,
  create: createAt(hours),
  player: getTestPlayer('min-maxer').play,
}))

/**
 * Only the min-maxer, because five minutes cannot tell players apart: courses and gear cost now
 * and pay later. `--journey players` compares them over 200 hours.
 */
export const firstHours: Scenario = {
  id: 'first-200-hours',
  question: 'How does the trading firm do all through the first 200 hours, and does something new come up in time?',
  setup: 'Firms from `balance/stations/`, played on for 5 minutes by the min-maxer.',
  years: 1.2,
  games: 8,
  variants,
  measures: [returnPerYear, worstFall, daysInDebt, teamSize, newsPerMinute, quietMinutes],
  checks: variants.map((variant) => staysWithin(variant, quietMinutes, 0, 3, `${variant.label} something new comes up in time`)),
}
