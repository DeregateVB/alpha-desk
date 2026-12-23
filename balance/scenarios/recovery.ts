import { OFFICE_TIERS } from '../../src/data/offices'
import { createStaffMember } from '../../src/engine/staffMember'
import { staysWithin } from '../checks'
import { daysInDebt, teamSize, worth } from '../measures'
import { cutCosts } from '../players'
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
  player: cutCosts,
}))

export const recovery: Scenario = {
  id: 'recovery',
  question: 'Can a firm come back after it ran out of cash?',
  setup:
    'Each office with a full team, but no cash, shares or gear. The player cuts costs while there is debt, and does nothing else.',
  years: 3,
  games: 16,
  variants,
  measures: [worth, teamSize, daysInDebt],
  checks: variants.map((variant) =>
    staysWithin(variant, worth, NEW_START, Infinity, `${variant.label}, there is a way out`),
  ),
}
