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
export type LeaningId = 'bold' | 'generous' | 'growth' | 'asked' | 'hold' | 'comeback' | 'stars' | 'digging' | 'strict' | 'talents' | 'output' | 'bigClients' | 'loyal' | 'young' | 'dream' | 'calling' | 'run' | 'rising' | 'fallen' | 'small' | 'middle' | 'big' | 'memory'
