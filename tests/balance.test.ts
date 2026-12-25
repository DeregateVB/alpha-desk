import { expect, test } from 'vitest'
import { beats, isReached, staysWithin } from '../balance/checks'
import { returnPerYear } from '../balance/measures'
import { SCENARIOS } from '../balance/scenarios'
import { planJobs, runJob } from '../balance/simulate'
import { formatTogether, getTogetherId, planMixes, readTogether } from '../balance/together'
import type { Results, Variant } from '../balance/types'
import { createInitialState } from '../src/engine/state'

/** Checks that the balance tool works, not that the game is balanced. `scenarios.ts` runs each scenario. */

test('scenarios, variants and measures have unique ids', () => {
  const isUnique = (list: readonly { id: string }[]) =>
    expect(new Set(list.map(({ id }) => id)).size).toBe(list.length)
  isUnique(SCENARIOS)
  for (const { variants, measures } of SCENARIOS) {
    isUnique(variants)
    isUnique(measures)
  }
})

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

test('switches that are tested together are on in half of the games, whatever the others are', () => {
  for (const count of [1, 2, 4, 5, 7, 8, 15]) {
    const mixes = planMixes(count)
    expect(mixes[0]).toEqual(Array(count).fill(true))
    for (let a = 0; a < count; a++) {
      expect(mixes.filter((mix) => mix[a])).toHaveLength(mixes.length / 2)
      for (let b = 0; b < a; b++) {
        expect(mixes.filter((mix) => mix[a] && mix[b])).toHaveLength(mixes.length / 4)
      }
    }
  }
})

/** Plays nothing: the worth of a game follows from the mix, and every seed starts somewhere else. */
function reportOn(count: number, getWorth: (mix: boolean[], seed: number) => number): string {
  const scenario = readTogether(getTogetherId(Array.from({ length: count }, (_, i) => `perk:${i}`)))
  if (!scenario) throw new Error('No scenario')
  const mixes = planMixes(count)
  const results = planJobs(scenario, 3, 1).map((job) => ({
    job,
    values: { worth: job.seed + getWorth(mixes[Number(job.variantId)] ?? [], job.seed) },
  }))
  return formatTogether({ ...scenario, measures: scenario.measures.filter(({ id }) => id === 'worth') }, results, 3, 1)
}

test('the report finds what each switch brings, although every game mixes them', () => {
  const brings = [100, -40, 0, 7, 0]
  const report = reportOn(5, (mix) => brings.reduce((sum, value, i) => sum + (mix[i] ? value : 0), 0))
  expect(report).toContain('| perk:0 | **+$100** ±$0 |')
  expect(report).toContain('| perk:1 | **-$40** ±$0 |')
  expect(report).toContain('| perk:2 | none |')
  expect(report).toContain('| perk:3 | **+$7** ±$0 |')
})

test('the report shows what two bring on top of each other, and does not take chance for a result', () => {
  const pair = reportOn(2, ([a, b]) => (a ? 100 : 0) + (a && b ? 1000 : 0))
  expect(pair).toContain('| perk:0 | **+$600** ±$0 |')
  expect(pair).toContain('| perk:0 with perk:1, on top | **+$1,000** ±$0 |')

  let step = 1
  const noise = reportOn(5, () => (step = (step * 48_271) % 2_147_483_647) % 1000)
  expect(noise.match(/\*\*/g) ?? []).toHaveLength(0)
})
