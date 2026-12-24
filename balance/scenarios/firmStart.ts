import { OFFICE_TIERS } from '../../src/data/offices'
import { INTERNS } from '../../src/data/traders'
import { hireLike } from '../grades'
import { staysWithin } from '../checks'
import { goodMoments, lowestWorth, minutesToOffice, worthAfter } from '../firmStartMeasures'
import { daysInDebt, teamSize } from '../measures'
import { buyGear, hirePeople, saveForOffice, serveClients, withHabits } from '../players'
import { createGame, unwrap } from '../setups'
import type { Scenario, Variant } from '../types'

const HOUR = 3_600 / 252
const [, first, second] = OFFICE_TIERS

/** A sensible beginner: a few people, little gear, and the office once it leaves money to work with. */
const player = withHabits(hirePeople(0.3), serveClients(0), saveForOffice(0.7), buyGear(0.05))

const createVariant = (cash: number): Variant => ({
  id: `start-${cash}`,
  label: `Starts with $${cash.toLocaleString('en-US')}`,
  create: (seed) => unwrap(hireLike(createGame(seed, cash), INTERNS[seed % INTERNS.length]?.id ?? '')),
  player,
})

const variants = [5_000, 10_000, 20_000].map(createVariant)
const usual = variants[1]

const toFirst = first && minutesToOffice(first)
const toSecond = second && minutesToOffice(second)

export const firmStart: Scenario = {
  id: 'firm-start',
  question: 'With how much money should a new firm start?',
  setup: 'A new game with one intern, played by a sensible beginner. An office that was never reached counts for nothing in the average.',
  years: 18,
  games: 12,
  variants,
  measures: [
    ...[5, 15, 30, 60].map(worthAfter),
    lowestWorth,
    daysInDebt,
    goodMoments(30),
    teamSize,
    ...(toFirst ? [toFirst] : []),
    ...(toSecond ? [toSecond] : []),
  ],
  checks: [
    ...(usual && toFirst ? [staysWithin(usual, toFirst, HOUR / 2, HOUR * 1.1, 'The first office takes half an hour to an hour')] : []),
    ...(usual ? [staysWithin(usual, lowestWorth, 0.6, 1, 'A beginner does not lose the start')] : []),
  ],
}
