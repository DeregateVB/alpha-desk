import { beats, staysWithin } from '../checks'
import { daysInDebt, newsPerMinute, quietMinutes, returnPerYear, teamSize, worstFall } from '../measures'
import { createAt, STATION_HOURS } from '../stations'
import { TEST_PLAYERS } from '../testPlayers'
import type { Scenario, Variant } from '../types'

const groups = STATION_HOURS.map((hours) => {
  const [careless, relaxed, minMaxer] = TEST_PLAYERS.map(({ id, name, play }): Variant => ({
    id: `${hours}h-${id}`,
    label: `After ${hours} hours, ${name.toLowerCase()}`,
    create: createAt(hours),
    player: play,
  }))
  return { hours, careless, relaxed, minMaxer }
})

/** Peter's rule: it runs well alone, and tuning it well is clearly better. At every point of the way. */
export const firstHours: Scenario = {
  id: 'first-200-hours',
  question: 'Does it matter how somebody plays the trading firm, and is there something new, all through the first 200 hours?',
  setup: 'Firms from `balance/stations/`, played on for 10 minutes by three kinds of players.',
  years: 2.4,
  games: 8,
  variants: groups.flatMap(({ careless, relaxed, minMaxer }) => [careless, relaxed, minMaxer].flatMap((variant) => variant ?? [])),
  measures: [returnPerYear, worstFall, daysInDebt, teamSize, newsPerMinute, quietMinutes],
  checks: groups.flatMap(({ hours, careless, minMaxer }) =>
    careless && minMaxer
      ? [
          beats(minMaxer, careless, returnPerYear, 0, `After ${hours} hours the min-maxer earns more than the careless one`),
          staysWithin(minMaxer, quietMinutes, 0, 5, `After ${hours} hours something new comes up in time`),
        ]
      : [],
  ),
}
