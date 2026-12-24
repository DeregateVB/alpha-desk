import { expect, test } from 'vitest'
import { formatReport } from '../balance/report'
import { SCENARIOS } from '../balance/scenarios'
import { planJobs, runJob } from '../balance/simulate'

/** One file per part, because only files run at the same time. See `scenarios1.test.ts`. */
export const SCENARIO_PARTS = 4

const YEARS = 0.05

/**
 * Checks that each scenario runs and reports, not that the game is balanced. One game per
 * variant shows that. The report needs two to compare, so it gets the same one twice.
 */
export const testScenarios = (part: number) =>
  test.each(SCENARIOS.filter((_, i) => i % SCENARIO_PARTS === part - 1).map((scenario) => [scenario.id, scenario] as const))(
    '%s runs and reports',
    { tags: 'slow', timeout: 400_000 },
    (_, scenario) => {
      const played = planJobs(scenario, 1, YEARS).map(runJob)
      expect(played).toHaveLength(scenario.variants.length)
      for (const { values } of played) {
        for (const value of Object.values(values)) {
          expect(value === null || Number.isFinite(value)).toBe(true)
        }
      }
      const again = played.map(({ job, values }) => ({ job: { ...job, seed: job.seed + 1 }, values }))
      const report = formatReport(scenario, [...played, ...again], 2, YEARS)
      expect(report).toContain(scenario.question)
      expect(report).not.toMatch(/NaN|Infinity|undefined/)
    },
  )
