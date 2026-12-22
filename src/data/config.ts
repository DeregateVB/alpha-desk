import type { GameSpeed } from '../types/game'

/** Tuning constants. Balance changes belong here, not in engine code. */

// Time. One market day is one real second at 1x.
export const TICKS_PER_SECOND = 20
export const TICK_DT = 1 / TICKS_PER_SECOND
export const TICKS_PER_DAY = 20
export const DAYS_PER_YEAR = 252
export const TICKS_PER_YEAR = TICKS_PER_DAY * DAYS_PER_YEAR
export const SECONDS_PER_YEAR = TICKS_PER_YEAR / TICKS_PER_SECOND
export const GAME_SPEEDS: readonly GameSpeed[] = [0, 1, 2, 5]

// Runtime loop.
export const UI_FPS = 10
export const AUTOSAVE_INTERVAL_MS = 10_000
/** Most real time simulated in one go, e.g. after a throttled background tab. */
export const MAX_CATCH_UP_SECONDS = 120

// Economy.
export const STARTING_CASH = 10_000
export const BASE_FEE_RATE = 0.001
export const BASE_SLIPPAGE_RATE = 0.0005

// Market.
/** Pull toward basePrice per year. Higher = shorter swings. */
export const MEAN_REVERSION_PER_YEAR = 2
export const PRICE_FLOOR_MULT = 0.05
export const PRICE_CEILING_MULT = 20
export const HISTORY_INTERVAL_TICKS = TICKS_PER_DAY
export const HISTORY_LENGTH = 60
