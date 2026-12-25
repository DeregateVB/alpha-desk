import { createStaffMember } from '../../src/engine/staffMember'
import { FUND_EXPECTED_RETURN, FUND_LEAST_MONEY, FUND_MIN_FIRM_WORTH } from '../../src/data/config'
import { beats, staysWithin } from '../checks'
import { fundFees, fundReturn, fundSize, gain, worth } from '../measures'
import { openHedgeFund, staffFund, withHabits } from '../players'
import { createGame, createTestPerson, pickTeam, withStaff } from '../setups'
import type { Player, Scenario, Variant } from '../types'

const CASH = FUND_MIN_FIRM_WORTH * 1.5
const LEVEL = 50
const YEARS = 6
const OFFICE_ID = 'institutional-trading-floor'
const TEAM_SIZE = 6

const createVariant = (id: string, label: string, player?: Player): Variant => ({
  id,
  label,
  create: (seed) => {
    const game = createGame(seed, CASH)
    const team = pickTeam(game, TEAM_SIZE).map((person) => ({ ...createStaffMember(person), level: LEVEL }))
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
    `A firm that investors just trust and, except for the beginner, the largest office with six people at level ${LEVEL}. The fund opens on the first day.`,
  years: YEARS,
  games: 16,
  variants: [alone, third, most, empty, beginner],
  measures: [gain, worth, fundSize, fundFees, fundReturn],
  checks: [
    beats(third, alone, gain, 0, 'A good team earns more with a fund'),
    staysWithin(third, fundReturn, FUND_EXPECTED_RETURN, Infinity, 'Investors of a good team are happy'),
    staysWithin(third, fundSize, FUND_LEAST_MONEY, CASH, 'A good fund grows, but not without limit'),
    beats(third, empty, fundSize, FUND_LEAST_MONEY, 'Investors leave a fund without people'),
    staysWithin(beginner, fundSize, -Infinity, FUND_LEAST_MONEY, 'A beginner cannot make a fund grow'),
    beats(alone, empty, gain, 0, 'An empty fund is not free money'),
  ],
}
