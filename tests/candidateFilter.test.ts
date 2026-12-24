import { describe, expect, it } from 'vitest'
import { filterCandidates, fitToOptions, getFilterOptions, NO_FILTER, NOT } from '../src/engine/candidateFilter'
import { getStaffTabView } from '../src/engine/selectors'
import { createInitialState } from '../src/engine/state'

const everyone = getStaffTabView(createInitialState(1)).candidates.filter(({ role }) => role === 'trader')

describe('the filter for candidates', () => {
  it('shows everyone at first', () => {
    expect(filterCandidates(everyone, NO_FILTER)).toHaveLength(everyone.length)
  })

  it('leaves out one kind, or shows only that one', () => {
    const { title } = everyone[0]!
    const only = filterCandidates(everyone, { ...NO_FILTER, title })
    const others = filterCandidates(everyone, { ...NO_FILTER, title: NOT + title })
    expect(only.every((candidate) => candidate.title === title)).toBe(true)
    expect(only.length + others.length).toBe(everyone.length)
  })

  it('asks for skill and potential', () => {
    const skilled = filterCandidates(everyone, { ...NO_FILTER, minSkill: 40 })
    expect(skilled.every(({ skills }) => skills.some(({ primary, value }) => primary && value >= 40))).toBe(true)
    const promising = filterCandidates(everyone, { ...NO_FILTER, minPotential: 80 })
    expect(promising.every(({ potential }) => !potential || potential.high >= 80)).toBe(true)
  })

  it('drops what nobody in the list knows', () => {
    const filter = { ...NO_FILTER, title: 'Gone', skill: 'Gone', perk: 'gone', minSkill: 10 }
    expect(fitToOptions(filter, getFilterOptions(everyone))).toEqual({ ...NO_FILTER, minSkill: 10 })
  })
})
