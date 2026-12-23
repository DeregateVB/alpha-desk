import { beats } from '../checks'
import { returnPerYear, worstFall } from '../measures'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

/** Weak and strong traders with all their money at work, so that dangerous trades happen. */
const DESKS = [
  { id: 'weak', name: 'Weak traders', skill: 15 },
  { id: 'strong', name: 'Strong traders', skill: 70 },
]
const RISK_OFFICERS = [
  { id: 'none', name: 'no risk officer', skill: 0 },
  { id: 'bad', name: 'bad risk officer', skill: 10 },
  { id: 'good', name: 'good risk officer', skill: 80 },
]

const createDesk = (desk: (typeof DESKS)[number]) =>
  RISK_OFFICERS.map((officer): Variant => ({
    id: `${desk.id}-${officer.id}`,
    label: `${desk.name}, ${officer.name}`,
    create: (seed) => {
      const traders = ['a', 'b'].map((id) => {
        const trader = createTestPerson('trader', desk.skill)
        return { ...trader, id, name: id, mandate: { budgetShare: 1 } }
      })
      const officers = officer.skill > 0 ? [createTestPerson('riskOfficer', officer.skill)] : []
      return withStaff(createGame(seed, 30_000), ...traders, ...officers)
    },
  }))

const [weak = [], strong = []] = DESKS.map(createDesk)
const [weakAlone, , weakGood] = weak
const [strongAlone, , strongGood] = strong

export const riskOfficer: Scenario = {
  id: 'risk-officer',
  question: 'Does a risk officer keep losses smaller, and cost some big wins?',
  setup: 'Two traders with $30,000 and all of it at work, with and without a risk officer. Nobody draws a wage.',
  years: 3,
  games: 60,
  variants: [...weak, ...strong],
  measures: [returnPerYear, worstFall],
  checks:
    weakAlone && weakGood && strongAlone && strongGood
      ? [
          beats(weakAlone, weakGood, worstFall, 0.02, 'A good officer makes the worst fall of weak traders smaller'),
          beats(weakGood, weakAlone, returnPerYear, 0, 'Weak traders lose less money with a good officer'),
          beats(strongAlone, strongGood, returnPerYear, 0, 'Strong traders give up some of their return'),
          beats(strongGood, strongAlone, returnPerYear, -0.2, 'But not too much of it'),
        ]
      : [],
}
