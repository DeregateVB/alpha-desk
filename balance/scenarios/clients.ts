import { catchUp } from '../../src/engine/firmPath'
import { beats, staysWithin } from '../checks'
import { clientsEarned, clientsHappy, clientsServed, worth } from '../measures'
import { serveClients } from '../players'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Player, Scenario, Variant } from '../types'

const CASH = 40_000
const TEAMS = [
  { id: 'weak', name: 'Weak traders', skill: 15 },
  { id: 'good', name: 'Good traders', skill: 50 },
  { id: 'top', name: 'Top traders', skill: 80 },
]

const createVariant = (
  team: (typeof TEAMS)[number],
  id: string,
  label: string,
  player?: Player,
): Variant => ({
  id: `${team.id}-${id}`,
  label: `${team.name}, ${label}`,
  create: (seed) => {
    const traders = ['a', 'b', 'c'].map((name) => {
      const trader = createTestPerson('trader', team.skill)
      return { ...trader, id: name, name,
        salaryPerMinute: team.skill / 1.5,
        potential: { limit: team.skill, guessAt: 0.5 } }
    })
    return catchUp(withStaff(createGame(seed, CASH), ...traders))
  },
  player,
})

const teams = TEAMS.map((team) => ({
  alone: createVariant(team, 'alone', 'no clients'),
  one: createVariant(team, 'one', 'one goes to clients', serveClients(2)),
  all: createVariant(team, 'all', 'everyone goes to clients', serveClients(0)),
}))
const [weak, good, top] = teams

export const clients: Scenario = {
  id: 'clients',
  question: 'Is it worth it to lend traders to clients, and only if they are good?',
  setup: 'A small firm with $40,000 and three traders whose skill does not grow.',
  years: 4,
  games: 16,
  variants: teams.flatMap(({ alone, one, all }) => [alone, one, all]),
  measures: [worth, clientsServed, clientsHappy, clientsEarned],
  checks:
    weak && good && top
      ? [
          beats(good.one, good.alone, worth, 0, 'Good traders earn something extra with clients'),
          beats(top.one, top.alone, worth, 0, 'Top traders earn more with clients'),
          staysWithin(weak.one, clientsHappy, 0, 0.4, 'Weak traders disappoint most clients'),
          staysWithin(good.one, clientsHappy, 0.5, 0.9, 'Good traders make many clients happy, but not all'),
          staysWithin(top.one, clientsHappy, 0.8, 1, 'Top traders make most clients happy'),
        ]
      : [],
}
