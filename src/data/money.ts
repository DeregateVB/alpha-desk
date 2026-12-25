import { lasts, PACE_RANGE, PACE, type PaceStep } from './pace'

/**
 * The scale of all big prices in the game. A goal, such as an office or a machine, does not
 * bring its own price. It says at which stage it is bought and how long it takes to save for
 * it, and `goalPrice` works out the rest. So all of them can get cheaper or dearer here, in one
 * place. This file knows no part of the game.
 *
 * Only for what somebody saves for. Shares, fees, contracts, materials, wages and takeovers
 * are exact, because there a few dollars can decide.
 */

/** What a player earns per minute at the very start. Every goal in the game follows this number. */
export const FIRST_INCOME = 250

export type MoneyStage = 'first' | 'small' | 'large' | 'giant' | 'colossal'

interface Stage {
  /** Income per minute, compared with the start. */
  times: number
  /** What belongs here. */
  for: string
}

/**
 * Up to `giant` each stage is ten times the one before. After that the numbers may jump: Peter's
 * rule is that it is an idle game, and nobody is done at a billion.
 */
export const MONEY_STAGES: Readonly<Record<MoneyStage, Stage>> = {
  first: { times: 1, for: 'The first hours: every purchase is a decision.' },
  small: { times: 10, for: 'A few people who work for you, and a good address.' },
  large: { times: 100, for: 'A house that everyone in town knows.' },
  giant: { times: 1_000, for: 'One of the largest there are.' },
  colossal: { times: 100_000, for: 'Larger than any real one.' },
}

/** Prices start with one of these, so that they are easy to remember and to compare. */
const NICE_STARTS = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 10]
/** Keeps a price that is nice already from moving up because of how computers count. */
const HAIR = 1e-9

/** The next nice number, never a smaller one: 8,700 is 10,000 and 230,000 is 250,000. */
export function roundUpNice(value: number): number {
  if (!(value > 0)) return 0
  const unit = 10 ** Math.floor(Math.log10(value) + HAIR)
  const start = NICE_STARTS.find((nice) => nice * unit >= value * (1 - HAIR)) ?? 10
  return Math.round(start * unit * 100) / 100
}

/**
 * What a goal costs: all that a player of this stage earns in this time. `goalPrice('first',
 * 'medium', 2)` takes twenty minutes of saving at the very start.
 */
export function goalPrice(stage: MoneyStage, step: PaceStep, times = 1): number {
  if (!(times >= PACE_RANGE.min && times <= PACE_RANGE.max)) {
    throw new RangeError(`${times} times "${step}" is another step of the pace.`)
  }
  return roundUpNice((FIRST_INCOME * MONEY_STAGES[stage].times * PACE[step].seconds * times) / 60)
}

/**
 * What something costs that earns money by itself, such as a line or a mine: all that it earns
 * in this time. So whatever it is, it pays for itself at the pace of the game.
 */
export function earningPrice(earnsPerDay: number, step: PaceStep, times = 1): number {
  return roundUpNice(earnsPerDay * lasts(step, times))
}

/** How much more the next levels of the same thing cost. */
export const LEVEL_PRICES = [1, 3, 9] as const

/** The price of one level of something that gets better, from 0. */
export const levelPrice = (level: 0 | 1 | 2, stage: MoneyStage, step: PaceStep, times = 1): number =>
  roundUpNice(goalPrice(stage, step, times) * LEVEL_PRICES[level])
