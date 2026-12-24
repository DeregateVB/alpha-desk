import { OFFICE_TIERS } from '../../src/data/offices'
import { STAFF_CANDIDATES } from '../../src/data/staff'
import { createStaffMember } from '../../src/engine/staffMember'
import type { StaffMember } from '../../src/types/game'
import { beats } from '../checks'
import { gainPerYear, seatLessons, seatResearch } from '../measures'
import { createGame, pickTeam, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const managers = STAFF_CANDIDATES.filter(({ role }) => role === 'officeManager')
const tier = OFFICE_TIERS.at(-1) ?? OFFICE_TIERS[0]

/** Half of the team has been there for a while, so there is something to learn. */
const withLevels = (member: StaffMember, index: number): StaffMember => ({ ...member, level: index % 2 === 0 ? 20 : 1 })

const createVariant = (id: string, label: string, manager = managers.at(-1), off?: readonly string[]): Variant => ({
  id,
  label,
  create: (seed) => {
    const game = createGame(seed, 1_000_000)
    const office = manager ? [createStaffMember(manager)] : []
    const team = pickTeam(game, tier.staffSlots - 1).map((person, index) => withLevels(createStaffMember(person), index))
    return withStaff({ ...game, office: { ...game.office, tierId: tier.id } }, ...team, ...office)
  },
  off,
})

const none = createVariant('none', 'Best office manager, seats do not matter', managers.at(-1), ['feature:seating'])
const weak = createVariant('weak', 'Weakest office manager', managers[0])
const best = createVariant('best', 'Best office manager')

export const seating: Scenario = {
  id: 'seating',
  question: 'Does it pay off who sits together, without becoming a must?',
  setup: 'The largest office with $1,000,000 and every seat taken. Half of the team starts at level 20.',
  years: 3,
  games: 20,
  variants: [none, weak, best],
  measures: [gainPerYear, seatResearch, seatLessons],
  checks: [
    beats(best, weak, seatResearch, 0, 'A better office manager brings traders and analysts together'),
    beats(best, weak, seatLessons, 0, 'And people who learn from each other'),
    beats(best, none, gainPerYear, 0, 'It brings money'),
  ],
}
