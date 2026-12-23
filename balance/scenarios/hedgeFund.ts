import { createStaffMember } from '../../src/engine/staffMember'
import { FUND_EXPECTED_RETURN } from '../../src/data/config'
import { beats, staysWithin } from '../checks'
import { fundFees, fundReturn, fundSize, worth } from '../measures'
import { openHedgeFund, staffFund, withHabits } from '../players'
import { createGame, createTestPerson, pickTeam, withStaff } from '../setups'
import type { Player, Scenario, Variant } from '../types'

const CASH = 100_000
const YEARS = 6
const OFFICE_ID = 'boutique-city-office'
const TEAM_SIZE = 6

const createVariant = (id: string, label: string, player?: Player): Variant => ({
  id,
  label,
  create: (seed) => {
    const game = createGame(seed, CASH)
    const team = pickTeam(game, TEAM_SIZE).map((person) => createStaffMember(person))
    return withStaff({ ...game, office: { ...game.office, tierId: OFFICE_ID } }, ...team)
  },
  player,
})

const alone = createVariant('alone', 'Trades only for itself')
const third = createVariant(
  'third',
  'The best third of the team runs a fund',
  withHabits(openHedgeFund, staffFund(1 / 3)),
)
const most = createVariant(
  'most',
  'The best two thirds run a fund',
  withHabits(openHedgeFund, staffFund(2 / 3)),
)
const empty = createVariant('empty', 'Opens a fund without people', openHedgeFund)
const beginner: Variant = {
  ...createVariant('beginner', 'One beginner runs a fund', withHabits(openHedgeFund, staffFund(1))),
  create: (seed) => withStaff(createGame(seed, CASH), createTestPerson('trader', 5)),
}

export const hedgeFund: Scenario = {
  id: 'hedge-fund',
  question: 'Is a hedge fund worth it, and only for a firm with good people?',
  setup:
    'A firm with $100,000 in cash and, except for the beginner, the third office with six people. The fund opens on the first day.',
  years: YEARS,
  games: 16,
  variants: [alone, third, most, empty, beginner],
  measures: [worth, fundSize, fundFees, fundReturn],
  checks: [
    beats(third, alone, worth, 0, 'A good team earns more with a fund'),
    staysWithin(third, fundReturn, FUND_EXPECTED_RETURN, Infinity, 'Investors of a good team are happy'),
    staysWithin(third, fundSize, CASH, CASH * 30, 'A good fund grows, but not without limit'),
    staysWithin(empty, fundSize, -Infinity, CASH / 2, 'Investors leave a fund without people'),
    staysWithin(beginner, fundSize, -Infinity, CASH, 'A beginner cannot make a fund grow'),
    beats(alone, empty, worth, 0, 'An empty fund is not free money'),
  ],
}
