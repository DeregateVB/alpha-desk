import type { EquipmentLevel, GameModifiers } from '../../types/game'
import { levelPrice } from '../money'

/** Upkeep per minute, and the full effect of one level. */
type Step = readonly [upkeep: number, modifiers: Partial<GameModifiers>]
type Steps = readonly [Step, Step, Step]
type Levels = readonly [EquipmentLevel, EquipmentLevel, EquipmentLevel]

const build = (stage: 'first' | 'small', times: number, [a, b, c]: Steps): Levels => {
  const at = (level: 0 | 1 | 2, [upkeepPerMinute, modifiers]: Step): EquipmentLevel => ({
    cost: levelPrice(level, stage, 'medium', times),
    upkeepPerMinute,
    modifiers,
  })
  return [at(0, a), at(1, b), at(2, c)]
}

/** Levels 1 to 3, for a young firm. `times` is how dear it is next to other gear. */
export const common = (times: number, ...steps: Steps): Levels => build('first', times, steps)

/** Levels 4 to 6 of one direction, for a firm on its way up. */
export const direction = (times: number, ...steps: Steps): Levels => build('small', times, steps)
