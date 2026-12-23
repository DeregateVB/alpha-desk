import { DAYS_PER_YEAR, TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { SWITCHED_OFF } from '../src/data/features'
import { setSwitchedOff } from '../src/engine/switches'
import { runTick } from '../src/engine/tick'
import { SCENARIOS } from './scenarios'
import type { Job, JobResult, Scenario } from './types'

/** Seeds far apart, because neighbours start with similar random numbers. */
const SEED_STEP = 7_919

/** The same seeds for every variant, so that games can be compared one by one. */
export function planJobs({ id, variants }: Scenario, games: number, years: number, off?: readonly string[]): Job[] {
  return variants.flatMap((variant) =>
    Array.from({ length: games }, (_, i) => ({
      scenarioId: id,
      variantId: variant.id,
      seed: (i + 1) * SEED_STEP,
      years,
      off,
    })),
  )
}

/** Plays one game with the real tick pipeline. The same job gives the same result. */
export function runJob(job: Job): JobResult {
  const scenario = SCENARIOS.find(({ id }) => id === job.scenarioId)
  const variant = scenario?.variants.find(({ id }) => id === job.variantId)
  if (!scenario || !variant) throw new Error(`Unknown job: ${job.scenarioId}, ${job.variantId}`)

  setSwitchedOff([...SWITCHED_OFF, ...(variant.off ?? []), ...(job.off ?? [])])
  let state = variant.create(job.seed)
  const gauges = scenario.measures.map((measure) => ({ id: measure.id, gauge: measure.start(state) }))
  const days = Math.max(1, Math.round(job.years * DAYS_PER_YEAR))
  for (let day = 0; day < days; day++) {
    if (variant.player) state = variant.player(state)
    for (let i = 0; i < TICKS_PER_DAY; i++) {
      const before = state
      state = runTick(before, TICK_DT)
      if (variant.world) state = variant.world(state, before)
    }
    for (const { gauge } of gauges) gauge.watch?.(state)
  }
  const values = Object.fromEntries(gauges.map(({ id, gauge }) => [id, gauge.read(state)]))
  return { job, values }
}
