import { getMainCompany } from '../../src/engine/factory'
import { MANAGEMENT_POSTS } from '../../src/data/management'
import { createKeyPerson } from '../../src/engine/keyPeople'
import { beats, staysWithin } from '../checks'
import { factoryProfit, factoryWorth, visitSavings } from '../measures'
import { growFactory } from '../players'
import { withoutEvents } from '../setups'
import type { GameState } from '../../src/types/game'
import type { Scenario, Variant } from '../types'
import { createSupplierGroup } from './subsidiaries'

/** All heads are there from the first day and just as good, so only the visits differ. */
function createGroup(seed: number, skill: number): GameState {
  const state = createSupplierGroup(seed, 60)
  const mainId = getMainCompany(state)?.id
  const companies = Object.fromEntries(
    Object.entries(state.companies).map(([id, company]) => {
      const { management } = company
      if (!management || company.ownerId !== mainId) return [id, company]
      const team = Object.fromEntries(
        MANAGEMENT_POSTS.map((post) => [
          post.id,
          createKeyPerson({ id: `${post.id}-test`, name: post.name, skill, salaryAnnual: 0 }, post.id),
        ]),
      )
      return [id, { ...company, management: { ...management, team, reviewTick: Infinity } }]
    }),
  )
  return { ...state, companies }
}

const createVariant = (id: string, label: string, skill: number, off?: readonly string[]): Variant => ({
  id,
  label,
  create: (seed) => createGroup(seed, skill),
  player: growFactory,
  world: withoutEvents,
  off,
})

const none = createVariant('none', 'Great heads, no visits', 90, ['feature:groupVisits'])
const weak = createVariant('weak', 'Weak heads', 20)
const great = createVariant('great', 'Great heads', 90)
const only = (['costTrick', 'lendTeam', 'shareKnowHow'] as const).map((task, _, tasks) =>
  createVariant(
    task,
    `Great heads, only ${{ costTrick: 'cost tricks', lendTeam: 'teams', shareKnowHow: 'know-how' }[task]}`,
    90,
    tasks.filter((other) => other !== task).map((other) => `task:${other}`),
  ),
)

export const groupVisits: Scenario = {
  id: 'group-visits',
  question: 'Do visits of the heads of a subsidiary help the group, without becoming a money machine?',
  setup: 'A car maker with 20 lines and a supplier of its own, with all heads from the first day. The player buys lines when they are needed. No events.',
  years: 3,
  games: 8,
  variants: [none, weak, great, ...only],
  measures: [visitSavings, factoryProfit, factoryWorth],
  checks: [
    beats(great, weak, visitSavings, 0, 'Better heads save more'),
    staysWithin(great, visitSavings, 0, 0.1, 'Cost tricks stay a small part of the profit'),
    beats(great, none, factoryWorth, 0, 'Visits make the group better'),
  ],
}
