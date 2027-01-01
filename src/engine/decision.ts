import { LEANING_STRENGTH } from '../data/config'
import { JUDGMENT_ERROR, NOTICE_CHANCE, TEMPTATION } from '../data/skillCurves'
import type { HelpEffect } from '../types/game'
import { readCurve } from './curve'
import { nextGaussian, nextUniform } from './rng'

// Many stages read curves next to their decisions.
export { readCurve }

/**
 * How everyone in the game makes a choice. A stage lists the options with their
 * real worth, `decide` picks what the person believes is best, and the stage
 * then carries it out with a normal action. Skill never changes the options. It
 * decides how many of them a person sees, and how well they judge them.
 *
 * Three things pull at a choice, and each stays apart: what it is worth, what it
 * wrongly seems to be worth (`temptation`), and what the person would like (`Leanings`).
 */

/** Directions that a choice can go in. A new one is one more word here. */
export type LeaningId = 'bold' | 'generous' | 'growth' | 'asked' | 'hold' | 'comeback' | 'stars' | 'digging' | 'strict' | 'talents' | 'output' | 'bigClients' | 'loyal' | 'young' | 'dream' | 'calling' | 'run' | 'rising' | 'fallen' | 'small' | 'middle' | 'big' | 'funds' | 'income' | 'goods' | 'memory'

/**
 * What someone is drawn to, from -1 to 1, whatever it is worth. Character and what the
 * player asks for are both leanings, and `addLeanings` puts them together. So the player
 * can nudge people, but never force them: a much better option still wins.
 */
export type Leanings = Readonly<Partial<Record<LeaningId, number>>>

export interface Option<T> {
  choice: T
  /** What it is really worth, compared with doing nothing. */
  value: number
  /** How large the amounts involved are. A guess is off by a share of this. */
  scale: number
  /** What it wrongly seems to be worth on top. Skill sees through it. */
  temptation?: number
  /** How much it goes in a direction, from -1 to 1. Careful is -1 on `bold`. */
  leans?: Leanings
  /** Overrides the person's own skill, for example when research helps here. */
  skill?: number
  /** They have it in front of them already, so nobody can overlook it. */
  isKnown?: boolean
  /** They have thought it through already (`thinking.ts`), so nobody has to guess what they believe. */
  belief?: Belief
  /** What of it is their own, if that is not their usual skill. The rest is help. */
  alone?: number
}

/** In the unit of `value`. */
export interface Belief {
  estimate: number
  tempted: number
  /** What they would believe without help. */
  alone: number
}

export type Reason = 'worth' | 'temptation' | LeaningId

export interface Decision<T> {
  rngState: number
  /** Null when doing nothing looks best. */
  picked: {
    choice: T
    /** What the person believed, for their diary. Compare it with the result. */
    estimate: number
    /** The part of `estimate` that is not there at all: how far they fell for the temptation. */
    tempted: number
    /** The part of `estimate` that is only what they would like. */
    pull: number
    /** What spoke for it most, so that people can tell why they did it. */
    reason: Reason
    /** What the help behind the option's own `skill` did. Null if there was none. */
    help: HelpEffect | null
  } | null
}

/** Several sources of leanings as one. However many there are, nobody gets past -1 or 1. */
export function addLeanings(...sources: readonly Leanings[]): Leanings {
  const sum: Partial<Record<LeaningId, number>> = {}
  for (const source of sources) {
    for (const [id, amount] of Object.entries(source) as [LeaningId, number][]) {
      sum[id] = Math.min(1, Math.max(-1, (sum[id] ?? 0) + amount))
    }
  }
  return sum
}

/** What a person believes `value` is, such as an analyst guessing a fair price. */
export function judge(
  rngState: number,
  value: number,
  scale: number,
  skill: number,
): { rngState: number; estimate: number } {
  const noise = nextGaussian(rngState)
  return {
    rngState: noise.rngState,
    estimate: value + scale * readCurve(JUDGMENT_ERROR, skill) * noise.value,
  }
}

/** What each leaning adds to an option, in the unit of its worth. */
export function getPulls(leans: Leanings, leanings: Leanings, scale: number): [LeaningId, number][] {
  return (Object.entries(leans) as [LeaningId, number][]).map(([id, amount]) => [
    id,
    LEANING_STRENGTH * amount * (leanings[id] ?? 0) * scale,
  ])
}

export function decide<T>(
  rngState: number,
  options: readonly Option<T>[],
  skill: number,
  leanings: Leanings = {},
): Decision<T> {
  let picked: Decision<T>['picked'] = null
  // The same person with the same luck, but only their own skill. Help never makes anyone
  // overlook something, so everything they see alone is among what they see with it.
  let alone: { choice: T; estimate: number } | null = null
  let sawAlone = false
  for (const { choice, value, scale, temptation = 0, leans = {}, isKnown = false, belief, skill: ownSkill = skill, alone: aloneSkill = skill } of options) {
    const luck = nextUniform(rngState)
    rngState = luck.rngState
    if (!isKnown && luck.value >= readCurve(NOTICE_CHANCE, ownSkill)) continue
    const tempted = belief?.tempted ?? temptation * readCurve(TEMPTATION, ownSkill)
    const pulls = getPulls(leans, leanings, scale)
    const guess = belief ? { rngState, estimate: belief.estimate } : judge(rngState, value + tempted, scale, ownSkill)
    const pull = pulls.reduce((sum, [, amount]) => sum + amount, 0)
    const estimate = guess.estimate + pull
    const isHelped = ownSkill > aloneSkill
    const seesAlone = isKnown || !isHelped || luck.value < readCurve(NOTICE_CHANCE, aloneSkill)
    if (seesAlone) {
      const unaided = isHelped
        ? (belief?.alone ??
            judge(rngState, value + temptation * readCurve(TEMPTATION, aloneSkill), scale, aloneSkill).estimate) + pull
        : estimate
      if (unaided > (alone?.estimate ?? 0)) alone = { choice, estimate: unaided }
    }
    rngState = guess.rngState
    if (estimate <= (picked?.estimate ?? 0)) continue
    let reason: Reason = 'worth'
    let most = guess.estimate - tempted
    const others: [Reason, number][] = [['temptation', tempted], ...pulls]
    for (const [id, amount] of others) if (amount > most) [reason, most] = [id, amount]
    picked = { choice, estimate, tempted, pull, reason, help: isHelped ? 'agreed' : null }
    sawAlone = seesAlone
  }
  if (picked?.help && alone?.choice !== picked.choice) picked.help = sawAlone ? 'convinced' : 'found'
  return { rngState, picked }
}
