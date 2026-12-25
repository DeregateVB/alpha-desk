import { OFFICE_TIERS } from '../../src/data/offices'
import { STAFF_CANDIDATES } from '../../src/data/staff'
import { createStaffMember } from '../../src/engine/staffMember'
import { beats } from '../checks'
import { burnoutsPerYear, gainPerYear, wagesPerYear } from '../measures'
import { createGame, LARGE_OFFICE, pickTeam, withStaff } from '../setups'
import type { StaffRole } from '../../src/types/game'
import type { Scenario, Variant } from '../types'

const LARGE = { tier: LARGE_OFFICE, cash: 1_000_000 }
const SMALL = { tier: OFFICE_TIERS[0], cash: 20_000 }

/** Asks whether somebody with a post of their own is worth a seat that a trader or analyst could have. */
function createSeatScenario(id: string, role: StaffRole, name: string, games: number): Scenario {
  const best = STAFF_CANDIDATES.findLast((person) => person.role === role)
  const createOffice = ({ tier, cash }: typeof LARGE): { alone: Variant; filled: Variant }[] => {
    if (!tier || !best) return []
    const createVariant = (isFilled: boolean): Variant => ({
      id: `${tier.id}-${isFilled ? 'filled' : 'alone'}`,
      label: `${tier.name}, ${isFilled ? name : 'one more in the team'}`,
      create: (seed) => {
        const game = createGame(seed, cash)
        const officer = isFilled ? [createStaffMember(best)] : []
        const team = pickTeam(game, tier.staffSlots - officer.length).map((p) => createStaffMember(p))
        const office = { ...game.office, tierId: tier.id }
        return withStaff({ ...game, office }, ...team, ...officer)
      },
    })
    return [{ alone: createVariant(false), filled: createVariant(true) }]
  }
  const [large] = createOffice(LARGE)
  const [small] = createOffice(SMALL)
  return {
    id,
    question: `Is the ${name} worth the seat in a large office, and not in a small one?`,
    setup: `Every seat is taken. Either all by traders and analysts, or the last one by the best ${name}. $1,000,000 in the largest office, $20,000 in the first.`,
    years: 3,
    games,
    variants: [large, small].flatMap((office) => (office ? [office.alone, office.filled] : [])),
    measures: [gainPerYear, burnoutsPerYear, wagesPerYear],
    checks:
      large && small
        ? [
            beats(large.filled, large.alone, gainPerYear, 0, `The ${name} pays off in the largest office`),
            beats(small.alone, small.filled, gainPerYear, 0, 'And costs too much in the first one'),
          ]
        : [],
  }
}

export const officeManager = createSeatScenario('office-manager', 'officeManager', 'office manager', 40)
export const riskSeat = createSeatScenario('risk-seat', 'riskOfficer', 'risk officer', 40)
