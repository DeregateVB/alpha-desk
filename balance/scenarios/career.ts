import { STARTING_CASH } from '../../src/data/config'
import { OFFICE_TIERS } from '../../src/data/offices'
import { createInitialState } from '../../src/engine/state'
import { beats, isReached, staysWithin } from '../checks'
import { daysInDebt, reachOffice, teamSize, worth } from '../measures'
import {
  buyAndHold,
  buyGear,
  hirePeople,
  moveOffice,
  planSkills,
  saveForOffice,
  withHabits,
} from '../players'
import type { Player, Scenario, Variant } from '../types'

const createVariant = (id: string, label: string, player?: Player): Variant => ({
  id,
  label,
  create: createInitialState,
  player,
})

const idle = createVariant('idle', 'Does nothing')
const index = createVariant('index', 'Buys the index fund', buyAndHold('adx'))
const careful = createVariant(
  'careful',
  'Builds carefully',
  withHabits(planSkills, hirePeople(0.25), saveForOffice(0.3), buyGear(0.1)),
)
const small = createVariant(
  'small',
  'Hires but never moves',
  withHabits(planSkills, hirePeople(0.25), buyGear(0.1)),
)
const eager = createVariant(
  'eager',
  'Spends all at once',
  withHabits(planSkills, hirePeople(1), moveOffice(1), buyGear(1)),
)

const milestones = OFFICE_TIERS.slice(1).map((tier) => ({ tier, measure: reachOffice(tier) }))

export const career: Scenario = {
  id: 'career',
  question: 'How does a whole game unfold from the first day?',
  setup:
    'A new game, played by simple stand-ins for a player. Offices show the year in which they were reached.',
  years: 12,
  games: 24,
  variants: [idle, index, small, careful, eager],
  measures: [worth, teamSize, daysInDebt, ...milestones.map(({ measure }) => measure)],
  checks: [
    beats(small, index, worth, 0, 'Hiring beats an index fund'),
    beats(careful, small, worth, 0, 'Moving to a bigger office helps a firm grow'),
    beats(careful, index, worth, STARTING_CASH, 'Building a firm beats an index fund'),
    beats(careful, eager, worth, 0, 'Patience beats spending all at once'),
    ...milestones.map(({ tier, measure }) =>
      isReached(careful, measure, 0.75, `A careful player reaches the ${tier.name}`),
    ),
    staysWithin(careful, daysInDebt, -Infinity, 0.05, 'A careful player stays out of debt'),
    staysWithin(eager, daysInDebt, -Infinity, 0.5, 'Spending too much can be made up for'),
  ],
}
