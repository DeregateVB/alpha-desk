import { STAFF_CANDIDATES } from '../../src/data/staff'
import { OFFICE_TIERS } from '../../src/data/offices'
import { createStaffMember } from '../../src/engine/staffMember'
import type { OfficeTier } from '../../src/types/game'
import { beats } from '../checks'
import { burnoutsPerYear, daysInDebt, gainPerYear, teamSize, wagesPerYear } from '../measures'
import { createGame, pickTeam, withStaff } from '../setups'
import type { Check, Scenario, Variant } from '../types'

const CASH = 1_000_000
/** About 42 minutes of play at normal speed. */
const PAYBACK_YEARS = 10

const offices = OFFICE_TIERS.map((tier) => {
  const variant: Variant = {
    id: tier.id,
    label: tier.name,
    create: (seed) => {
      const game = createGame(seed, CASH)
      const team = pickTeam(tier.staffSlots).map((person) => createStaffMember(person))
      return withStaff({ ...game, office: { ...game.office, tierId: tier.id } }, ...team)
    },
  }
  return { tier, variant }
})

const canBeFilled =
  ({ name, staffSlots }: OfficeTier): Check =>
  () => ({
    verdict: STAFF_CANDIDATES.length >= staffSlots ? 'ok' : 'problem',
    text: `There are enough people to fill the ${name}: ${STAFF_CANDIDATES.length} for ${staffSlots} seats.`,
  })

export const officeTiers: Scenario = {
  id: 'offices',
  question: 'Is a bigger office worth its price?',
  setup:
    'Every seat is filled as far as there are people, and each office starts with $1,000,000 in cash. Gains are after rent and wages but before the price of moving and hiring.',
  years: 4,
  games: 40,
  variants: offices.map(({ variant }) => variant),
  measures: [teamSize, gainPerYear, wagesPerYear, burnoutsPerYear, daysInDebt],
  checks: [
    ...offices.slice(1).flatMap(({ tier, variant }, i) => {
      const before = offices[i]
      if (!before) return []
      return beats(
        variant,
        before.variant,
        gainPerYear,
        tier.cost / PAYBACK_YEARS,
        `The ${tier.name} pays for itself in ${PAYBACK_YEARS} years`,
      )
    }),
    ...offices.map(({ tier }) => canBeFilled(tier)),
  ],
}
