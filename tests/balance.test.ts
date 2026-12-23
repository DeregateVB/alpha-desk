import { expect, test } from 'vitest'
import { beats, isReached, staysWithin } from '../balance/checks'
import { returnPerYear } from '../balance/measures'
import { formatReport } from '../balance/report'
import { SCENARIOS } from '../balance/scenarios'
import { planJobs, runJob } from '../balance/simulate'
import type { Results, Variant } from '../balance/types'
import { createInitialState } from '../src/engine/state'

/** Checks that the balance tool works, not that the game is balanced. */

test('scenarios, variants and measures have unique ids', () => {
  const isUnique = (list: readonly { id: string }[]) =>
    expect(new Set(list.map(({ id }) => id)).size).toBe(list.length)
  isUnique(SCENARIOS)
  for (const { variants, measures } of SCENARIOS) {
    isUnique(variants)
    isUnique(measures)
  }
})

test.each(SCENARIOS.map((scenario) => [scenario.id, scenario] as const))(
  '%s runs and reports',
  { timeout: 180_000 },
  (_, scenario) => {
    const years = 0.05
    const results = planJobs(scenario, 2, years).map(runJob)
    expect(results).toHaveLength(scenario.variants.length * 2)
    for (const { values } of results) {
      for (const value of Object.values(values)) {
        expect(value === null || Number.isFinite(value)).toBe(true)
      }
    }
    const report = formatReport(scenario, results, 2, years)
    expect(report).toContain(scenario.question)
    expect(report).not.toMatch(/NaN|Infinity|undefined/)
  },
)

test('the same job gives the same result', () => {
  const job = { scenarioId: 'skill', variantId: 'skill-50', seed: 7, years: 0.2 }
  expect(runJob(job)).toEqual(runJob(job))
})

test('a check tells a real difference from chance', () => {
  const variant = (id: string): Variant => ({ id, label: id, create: createInitialState })
  const [good, bad] = [variant('good'), variant('bad')]
  const check = (goodValues: (number | null)[], badValues: (number | null)[], gap: number) => {
    const results: Results = (id) => (id === 'good' ? goodValues : badValues)
    return beats(good, bad, returnPerYear, gap, '')(results).verdict
  }
  expect(check([0.5, 0.51, 0.49], [0.1, 0.1, 0.11], 0.2)).toBe('ok')
  expect(check([0.5, 0.51, 0.49], [0.1, 0.1, 0.11], 0.6)).toBe('problem')
  expect(check([0.9, -0.5, 0.3], [0.1, 0.1, 0.1], 0)).toBe('unclear')
  expect(check([0.9], [0.1], 0)).toBe('unclear')
  expect(check([null], [0.1], 0)).toBe('unclear')

  const results: Results = () => [0.1, 0.11, null]
  expect(staysWithin(good, returnPerYear, 0, 0.2, '')(results).verdict).toBe('ok')
  expect(isReached(good, returnPerYear, 0.6, '')(results).verdict).toBe('ok')
  expect(isReached(good, returnPerYear, 0.7, '')(results).verdict).toBe('problem')
})
