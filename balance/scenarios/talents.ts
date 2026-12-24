import { hireKeyPerson } from '../../src/engine/actions'
import { beats, staysWithin } from '../checks'
import { factoryProfit, factoryWorth, talentsFound } from '../measures'
import { withHabits, fillKeyPosts, growFactory, hireTalents } from '../players'
import { createTestFactory, unwrap, withoutEvents } from '../setups'
import type { Scenario, Variant } from '../types'

const createVariant = (id: string, label: string, officerId: string, off?: readonly string[]): Variant => ({
  id,
  label,
  create: (seed) =>
    unwrap(
      hireKeyPerson(
        createTestFactory(seed, { industryId: 'car-parts', lines: 30, budget: 100_000, managerId: 'manager-greta', tierId: 'plant' }),
        'training',
        officerId,
      ),
    ),
  player: withHabits(growFactory, hireTalents, fillKeyPosts(0.002)),
  world: withoutEvents,
  off,
})

const weak = createVariant('weak', 'Weak training officer', 'training-tom')
const best = createVariant('best', 'Best training officer', 'training-asha')
const none = createVariant('none', 'Best training officer, no talents', 'training-asha', ['task:findTalent'])

export const talents: Scenario = {
  id: 'talents',
  question: 'Are talents among the workers rare, but worth waiting for?',
  setup: 'Car parts with 30 lines, an average manager and a player who hires cheap people, and talents if they are worth it. No events.',
  years: 3,
  games: 12,
  variants: [weak, best, none],
  measures: [talentsFound, factoryProfit, factoryWorth],
  checks: [
    beats(best, weak, talentsFound, 0, 'A better officer finds more of them'),
    staysWithin(best, talentsFound, 0.2, 1, 'Even the best officer finds them rarely'),
    beats(best, none, factoryWorth, 0, 'Talents make the company better'),
  ],
}
