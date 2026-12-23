import { OFFICE_TIERS } from '../../src/data/offices'
import { createStaffMember } from '../../src/engine/staffMember'
import { staysWithin } from '../checks'
import { daysInDebt, loanLeft, teamSize, worth } from '../measures'
import { askForLoan, cutCosts, hirePeople, withHabits } from '../players'
import { createGame, pickTeam, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

/** Enough to hire somebody and trade again. */
const NEW_START = 4_000

const variants = OFFICE_TIERS.map((tier): Variant => ({
  id: tier.id,
  label: `Broke in the ${tier.name}`,
  create: (seed) => {
    const game = createGame(seed, 0)
    const team = pickTeam(game, tier.staffSlots).map((person) => createStaffMember(person))
    return withStaff({ ...game, office: { ...game.office, tierId: tier.id } }, ...team)
  },
  player: withHabits(askForLoan, cutCosts, hirePeople(0.3)),
}))

export const recovery: Scenario = {
  id: 'recovery',
  question: 'Can a firm come back after it ran out of cash?',
  setup:
    'Each office with a full team, but no cash, shares or gear. The player takes the rescue loan if the bank offers it, cuts costs while there is debt, and hires again.',
  years: 6,
  games: 16,
  variants,
  measures: [worth, loanLeft, teamSize, daysInDebt],
  checks: variants.map((variant) =>
    staysWithin(variant, worth, NEW_START, Infinity, `${variant.label}, there is a way out`),
  ),
}
