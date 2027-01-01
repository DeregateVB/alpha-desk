import { expect, test } from 'vitest'
import { getTraitsView } from '../src/engine/views/person'
import { INTERNS } from '../src/data/traders'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { findScenario, OPT_IN } from '../balance/findScenario'
import { SCENARIOS } from '../balance/scenarios'

test('the long checks of seniority are only played by name', () => {
  expect(OPT_IN.map(({ id }) => id)).toEqual(['roi-officers', 'roi-chiefs', 'roi-gates', 'roi-rules'])
  for (const { id, variants } of OPT_IN) {
    expect(findScenario(id)).toBeDefined()
    expect(SCENARIOS.some((scenario) => scenario.id === id)).toBe(false)
    expect(new Set(variants.map((variant) => variant.id)).size).toBe(variants.length)
  }
})

test('an analyst is not promised that a trait makes them see more, a trader is', () => {
  const intern = createStaffMember(INTERNS[0]!)
  const shown = (role: 'trader' | 'analyst') => {
    const base = createInitialState(3)
    const state = { ...base, insight: { ...base.insight, days: { [intern.id]: 1e6 } } }
    const member = { ...intern, role, traits: ['small-is-beautiful'] }
    const [trait] = getTraitsView({ ...state, staff: [member] }, member).traits
    return trait?.bonuses.filter(({ points }) => points !== undefined) ?? []
  }
  expect(shown('trader')).not.toEqual([])
  expect(shown('analyst')).toEqual([])
})
