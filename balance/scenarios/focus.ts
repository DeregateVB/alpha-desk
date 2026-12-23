import { STOCKS } from '../../src/data/assets'
import { assignStaff } from '../../src/engine/actions'
import type { AssignmentScope, StaffAssignment } from '../../src/types/game'
import { beats } from '../checks'
import { returnPerYear, worstFall } from '../measures'
import { percent } from '../format'
import { createGame, createTestPerson, unwrap, withStaff } from '../setups'
import type { Measure, Scenario, Variant } from '../types'

const CASH = 50_000
const SKILLS = [15, 40, 75]
/** Knows how to trade, and little about the world. */
const SPECIALIST = { execution: 85, macroSense: 15, riskControl: 40, quant: 15 }
const [stock] = STOCKS

const HELD: readonly { id: string; label: string; assignment: StaffAssignment | null }[] = [
  { id: 'own', label: 'chooses', assignment: null },
  { id: 'macro', label: 'whole market', assignment: { scope: 'macro' } },
  { id: 'sector', label: 'one industry', assignment: { scope: 'sector', sector: stock?.sector ?? '' } },
  { id: 'ticker', label: 'one stock', assignment: { scope: 'ticker', assetId: stock?.id ?? '' } },
]

const PEOPLE = [
  ...SKILLS.map((skill) => ({ name: `Skill ${skill}`, person: createTestPerson('trader', skill) })),
  { name: 'Specialist', person: { ...createTestPerson('trader', 1), skills: SPECIALIST } },
]

const groups = PEOPLE.map(({ name, person }) =>
  HELD.map(({ id, label, assignment }): Variant => ({
    id: `${name}-${id}`,
    label: `${name}, ${label}`,
    create: (seed) => {
      const state = withStaff(createGame(seed, CASH), person)
      return assignment ? unwrap(assignStaff(state, person.id, assignment)) : state
    },
  })),
)

/** Share of the days on which they had this kind of focus. */
const worksOn = (scope: AssignmentScope, label: string): Measure => ({
  id: `works-on-${scope}`,
  label,
  format: percent,
  start: () => {
    let [days, all] = [0, 0]
    return {
      watch: (state) => {
        all += 1
        if (state.staff.some((m) => m.assignment.scope === scope)) days += 1
      },
      read: () => days / Math.max(1, all),
    }
  },
})

export const focus: Scenario = {
  id: 'focus',
  question: 'Do traders choose well what they work on, and better with more skill?',
  setup: 'One trader without a wage and $50,000. They choose, or stay on one thing for good.',
  years: 2,
  games: 30,
  variants: groups.flat(),
  measures: [
    returnPerYear,
    worstFall,
    worksOn('macro', 'On the market'),
    worksOn('sector', 'On an industry'),
    worksOn('ticker', 'On one stock'),
  ],
  checks: groups.flatMap(([own, ...held]) =>
    own ? held.map((other) => beats(own, other, returnPerYear, -0.03, `${own.label}: not clearly worse than ${other.label}`)) : [],
  ),
}
