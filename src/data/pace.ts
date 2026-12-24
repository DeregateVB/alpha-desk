/**
 * The pace of the whole game. Whatever takes time, or happens now and then, picks one of
 * these steps with `lasts` or `timesPerYear` and never brings its own seconds. So the
 * game keeps one rhythm, and can get calmer or livelier here, in one place. This file
 * knows no part of the game.
 */

/** One market day is one real second at 1x. `config.ts` hands these on. */
export const CLOCK: Readonly<Record<'ticksPerSecond' | 'ticksPerDay' | 'daysPerYear', number>> = {
  ticksPerSecond: 20,
  ticksPerDay: 20,
  daysPerYear: 252,
}

export type PaceStep = 'moment' | 'short' | 'medium' | 'long' | 'veryLong'

interface Pace {
  /** Usual length, in seconds that the player is there. */
  seconds: number
  name: string
  /** What belongs here. */
  for: string
}

/** Each step is about ten times the one before. */
export const PACE: Readonly<Record<PaceStep, Pace>> = {
  moment: { seconds: 6, name: 'Moment', for: 'What moves while you look at it, and never needs you: a price, or somebody at work.' },
  short: { seconds: 60, name: 'Short', for: 'One small thing that somebody does: a trade, a talk, or a small piece of news.' },
  medium: { seconds: 600, name: 'Medium', for: 'What you see coming and can answer: a job for a client, big news, or a new part of a plant.' },
  long: { seconds: 6_000, name: 'Long', for: 'A chapter of the game: good and bad times, a new stage, or a whole plant.' },
  veryLong: { seconds: 60_000, name: 'Very long', for: 'What you work towards for many days: mastery, or a name that everyone knows.' },
}

/** Anything further away belongs to the next step. */
export const PACE_RANGE = { min: 0.3, max: 3 } as const

/** Real seconds of a step, or of a part or several of it. */
function getSeconds(step: PaceStep, times: number): number {
  if (!(times >= PACE_RANGE.min && times <= PACE_RANGE.max)) {
    throw new RangeError(`${times} times "${step}" is another step of the pace.`)
  }
  return PACE[step].seconds * times
}

/** How long something takes, in market days. `lasts('short', 2)` is twice the usual short time. */
export const lasts = (step: PaceStep, times = 1): number =>
  Math.max(1, Math.round((getSeconds(step, times) * CLOCK.ticksPerSecond) / CLOCK.ticksPerDay))

/** The same in ticks, for what is saved or compared with `state.tick`. */
export const lastsTicks = (step: PaceStep, times = 1): number => lasts(step, times) * CLOCK.ticksPerDay

/** How often something happens per market year if it comes about once in such a time. */
export const timesPerYear = (step: PaceStep, times = 1): number => CLOCK.daysPerYear / lasts(step, times)
