import { FRIEND_TRUST, USUAL_PROMISE } from '../../src/data/regulars'
import type { GameState } from '../../src/types/game'
import { beats, staysWithin } from '../checks'
import { gainPerYear } from '../measures'
import { serveClients, serveWell } from '../players'
import { createAt } from '../stations'
import type { Measure, Player, Scenario, Variant } from '../types'

const HOURS = [15, 50]

const money = (value: number): string => `$${Math.round(value).toLocaleString('en-US')}`
const count = (value: number): string => value.toFixed(1)
const percent = (value: number): string => `${Math.round(value * 100)}%`

const paid: Measure = {
  id: 'paid',
  label: 'Paid by clients',
  format: money,
  start: ({ clients: first }) => ({ read: ({ clients }) => clients.earned - first.earned }),
}
const happy: Measure = {
  id: 'happy',
  label: 'Clients who were happy',
  format: percent,
  start: ({ clients: first }) => ({
    read: ({ clients }) => {
      const served = clients.served - first.served
      const all = served + clients.disappointed - first.disappointed
      return all > 0 ? served / all : null
    },
  }),
}

const atEnd = (id: string, label: string, format: Measure['format'], read: (state: GameState) => number | null): Measure => ({
  id,
  label,
  format,
  start: () => ({ read }),
})
const known = atEnd('known', 'Clients who come back', count, ({ clients }) => clients.known.length)
const friends = atEnd('friends', 'Friends of the house', count, ({ clients }) =>
  clients.known.filter(({ trust }) => trust >= FRIEND_TRUST).length,
)
const jobs = atEnd('jobs', 'Jobs of those who came back', count, ({ clients }) =>
  clients.known.reduce((sum, client) => sum + client.jobs - 1, 0),
)
const asks = atEnd('asks', 'What they ask for, next to the usual', percent, ({ clients }) =>
  clients.known.length > 0 ? clients.known.reduce((sum, { ask }) => sum + ask, 0) / clients.known.length : null,
)

/** Without the ticks of the client manager, so that only the player and the plans send people. */
const create =
  (hours: number) =>
  (seed: number): GameState => {
    const state = createAt(hours)(seed)
    return { ...state, staff: state.staff.map((member) => ({ ...member, mandate: { ...member.mandate, serves: false } })) }
  }

function createVariants(hours: number) {
  const variant = (id: string, label: string, player?: Player, off?: readonly string[]): Variant => ({
    id: `${id}-${hours}`,
    label: `${hours} h, ${label}`,
    create: create(hours),
    player,
    off,
  })
  return {
    none: variant('none', 'no clients', undefined, ['feature:clients']),
    before: variant('before', 'sends the best, nobody comes back', serveClients(1), ['feature:regulars']),
    simple: variant('simple', 'sends the best, the rest runs by itself', serveClients(1)),
    well: variant('well', 'picks trader and promise well', serveWell(1)),
  }
}
const firms = HOURS.map((hours) => ({ hours, ...createVariants(hours) }))

export const regulars: Scenario = {
  id: 'regulars',
  question: 'Are clients who come back worth it, does choosing well pay, and does the firm not get rich by them alone?',
  setup: `The firms after ${HOURS.join(' and ')} hours. Without a pick the promise is "${USUAL_PROMISE}".`,
  years: 7,
  games: 8,
  variants: firms.flatMap(({ none, before, simple, well }) => [none, before, simple, well]),
  measures: [paid, happy, known, friends, jobs, asks, gainPerYear],
  checks: firms.flatMap(({ hours, simple, well }) => [
    beats(well, simple, paid, 0, `After ${hours} hours, choosing well brings more than taking the best trader each time`),
    staysWithin(simple, happy, 0.35, 0.9, `After ${hours} hours, most but not all clients are happy`),
  ]),
}
