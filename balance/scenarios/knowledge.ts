import { STOCKS } from '../../src/data/assets'
import { KNOWLEDGE_DAYS } from '../../src/data/config'
import { assignStaff } from '../../src/engine/actions'
import type { StaffAssignment } from '../../src/types/game'
import { beats } from '../checks'
import { returnPerYear, worstFall } from '../measures'
import { createGame, createTestPerson, unwrap, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const CASH = 50_000
const SKILLS = [15, 40, 75]
const field = STOCKS[0]?.sector ?? ''
const FIELD: StaffAssignment = { scope: 'sector', sector: field }

/** Someone who has done nothing else for a long time. */
const LONG = 6 * KNOWLEDGE_DAYS

const groups = SKILLS.map((skill) => {
  const person = createTestPerson('trader', skill)
  const create = (assignment: StaffAssignment, days: number, id: string, label: string): Variant => ({
    id: `${skill}-${id}`,
    label: `Skill ${skill}, ${label}`,
    create: (seed) => {
      const state = unwrap(assignStaff(withStaff(createGame(seed, CASH), person), person.id, assignment))
      return days > 0 ? { ...state, knowledge: { [person.id]: { [field]: days } } } : state
    },
  })
  return {
    wide: create({ scope: 'macro' }, 0, 'wide', 'whole market'),
    fresh: create(FIELD, 0, 'fresh', 'new to an industry'),
    expert: create(FIELD, LONG, 'expert', 'expert in an industry'),
  }
})

export const knowledge: Scenario = {
  id: 'knowledge',
  question: 'Does it pay off to know one industry well?',
  setup: `One trader without a wage and $50,000, who stays on one thing. The expert has worked there for ${LONG} days.`,
  years: 2,
  games: 24,
  variants: groups.flatMap(({ wide, fresh, expert }) => [wide, fresh, expert]),
  measures: [returnPerYear, worstFall],
  // A long way of its own, and neither a must nor a mistake.
  checks: groups.flatMap(({ wide, fresh, expert }) => [
    beats(expert, fresh, returnPerYear, 0, `${expert.label}: better than somebody new`),
    beats(expert, wide, returnPerYear, -0.01, `${expert.label}: keeps up with the whole market`),
    beats(wide, expert, returnPerYear, -0.05, `${expert.label}: does not run away from the whole market`),
  ]),
}
