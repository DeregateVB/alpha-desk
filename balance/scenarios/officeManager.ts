import { OFFICE_TIERS } from '../../src/data/offices'
import { STAFF_CANDIDATES } from '../../src/data/staff'
import { createStaffMember } from '../../src/engine/staffMember'
import { beats } from '../checks'
import { burnoutsPerYear, gainPerYear, wagesPerYear } from '../measures'
import { createGame, pickTeam, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const best = STAFF_CANDIDATES.findLast(({ role }) => role === 'officeManager')

/** Full offices, in which the office manager takes the seat of the last person. */
const OFFICES = [
  { tier: OFFICE_TIERS.at(-1), cash: 1_000_000 },
  { tier: OFFICE_TIERS[0], cash: 20_000 },
].flatMap(({ tier, cash }) => {
  if (!tier) return []
  const createOffice = (hasManager: boolean): Variant => ({
    id: `${tier.id}-${hasManager ? 'managed' : 'alone'}`,
    label: `${tier.name}, ${hasManager ? 'office manager' : 'one more in the team'}`,
    create: (seed) => {
      const game = createGame(seed, cash)
      const manager = hasManager && best ? [createStaffMember(best)] : []
      const team = pickTeam(game, tier.staffSlots - manager.length).map((p) => createStaffMember(p))
      const office = { ...game.office, tierId: tier.id }
      return withStaff({ ...game, office }, ...team, ...manager)
    },
  })
  return [{ alone: createOffice(false), managed: createOffice(true) }]
})

const [large, small] = OFFICES

export const officeManager: Scenario = {
  id: 'office-manager',
  question: 'Is an office manager worth the seat in a large office, and not in a small one?',
  setup:
    'Every seat is taken. Either all by traders and analysts, or the last one by the best office manager. $1,000,000 in the largest office, $20,000 in the first.',
  years: 3,
  games: 40,
  variants: OFFICES.flatMap(({ alone, managed }) => [alone, managed]),
  measures: [gainPerYear, burnoutsPerYear, wagesPerYear],
  checks:
    large && small
      ? [
          beats(large.managed, large.alone, gainPerYear, 0, 'An office manager pays off in the largest office'),
          beats(small.alone, small.managed, gainPerYear, 0, 'And costs too much in the first one'),
        ]
      : [],
}
