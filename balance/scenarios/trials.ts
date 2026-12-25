import { DAYS_PER_HOUR } from '../journey'
import { beats } from '../checks'
import { daysInDebt, gainPerYear, quietMinutes, teamPromise } from '../measures'
import { buyGear, hirePeople, looksIn, moveOffice, serveClients, takeCourses, tryPeople, withHabits } from '../players'
import { createAt } from '../stations'
import type { Player, Scenario, Variant } from '../types'

const LOOKS_FOR = 60

/** Looks in every five minutes, like the min-maxer. */
const createVariant = (id: string, label: string, people: Player): Variant => ({
  id,
  label,
  create: createAt(5),
  player: looksIn(
    withHabits(moveOffice(0.8), hirePeople(0.25), people, takeCourses(0.2), buyGear(0.2), serveClients(1)),
    DAYS_PER_HOUR / 12,
    LOOKS_FOR,
  ),
})

const never = createVariant('never', 'Nobody new', (state) => state)
const chair = createVariant('chair', 'Somebody on trial, but nobody ever stays', tryPeople(Infinity, 0.25))
const onTrial = createVariant('trial', 'Swaps for whoever is better, levels included', tryPeople(5, 0.25))

export const trials: Scenario = {
  id: 'trials',
  question: 'Is it worth having somebody on trial, without the chair being worth as much as a seat?',
  setup: 'Firms after 5 hours, played on for an hour. All players do the same, apart from how they look for people.',
  years: 14,
  games: 8,
  variants: [never, chair, onTrial],
  measures: [gainPerYear, teamPromise, quietMinutes, daysInDebt],
  checks: [
    beats(onTrial, never, teamPromise, 0, 'Trials bring better people'),
    beats(onTrial, never, gainPerYear, 0, 'And they pay'),
    beats(chair, never, gainPerYear, 0, 'The chair alone does not cost much'),
  ],
}
