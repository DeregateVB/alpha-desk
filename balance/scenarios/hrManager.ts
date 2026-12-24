import { OFFICE_TIERS } from '../../src/data/offices'
import { STAFF_CANDIDATES } from '../../src/data/staff'
import { createStaffMember } from '../../src/engine/staffMember'
import { beats } from '../checks'
import { gainPerYear, teamPromise, wagesPerYear } from '../measures'
import { improveTeam, planSkills, withHabits } from '../players'
import { createGame, pickTeam, withStaff } from '../setups'
import type { StaffCandidate } from '../../src/types/game'
import type { Scenario, Variant } from '../types'

const managers = STAFF_CANDIDATES.filter(({ role }) => role === 'hrManager')

/** How much better a recruit must look than the weakest person, in skill points. */
const MARGIN = 8

const tier = OFFICE_TIERS.at(-1)

/** The largest office with every seat taken. The HR manager has the seat of the last person. */
const createVariant = (id: string, label: string, manager?: StaffCandidate): Variant => ({
  id,
  label,
  create: (seed) => {
    const game = createGame(seed, 1_000_000)
    if (!tier) return game
    const officers = manager ? [createStaffMember(manager)] : []
    const team = pickTeam(game, tier.staffSlots - officers.length).map((person) => createStaffMember(person))
    return withStaff({ ...game, office: { ...game.office, tierId: tier.id } }, ...team, ...officers)
  },
  player: withHabits(planSkills, improveTeam(MARGIN, 0.2)),
})

const alone = createVariant('alone', 'One more in the team')
const weak = createVariant('weak', 'Weakest HR manager', managers[0])
const best = createVariant('best', 'Best HR manager', managers.at(-1))

export const hrManager: Scenario = {
  id: 'hr-manager',
  question: 'Does an HR manager bring better people, without costing the firm much on the way?',
  setup:
    'The largest office with $1,000,000 and every seat taken. The player swaps the weakest person for a recruit who looks clearly better. The last seat has a trader or analyst, or an HR manager.',
  years: 8,
  games: 8,
  variants: [alone, weak, best],
  measures: [teamPromise, gainPerYear, wagesPerYear],
  checks: [
    beats(best, alone, teamPromise, 3, 'The best HR manager brings better people'),
    beats(best, weak, teamPromise, 0, 'And better ones than the weakest'),
  ],
}
