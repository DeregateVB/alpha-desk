import { TICKS_PER_DAY } from '../data/config'
import { REGIMES, REGIMES_BY_ID } from '../data/regimes'
import type { GameModifiers, GameState, MacroState, MarketRegime } from '../types/game'
import { record } from './journal'
import { nextUniform } from './rng'

/** The market cycle: which regime rules now, and when the next one starts. */

export function getRegime(state: GameState): MarketRegime {
  return REGIMES_BY_ID.get(state.macro.regimeId) ?? REGIMES[0]
}

/** The first regime, at its shortest. For new games and saves without a cycle. */
export function createMacroState(tick: number): MacroState {
  const regime = REGIMES[0]
  return {
    regimeId: regime.id,
    startedTick: tick,
    shiftTick: tick + regime.minDays * TICKS_PER_DAY,
  }
}

export interface RegimeForecast {
  regime: MarketRegime
  ticksLeft: number
}

/** The coming shift, or null while it is further away than the desk can see. */
export function getRegimeForecast(state: GameState, mods: GameModifiers): RegimeForecast | null {
  const ticksLeft = state.macro.shiftTick - state.tick
  const regime = REGIMES_BY_ID.get(getRegime(state).nextId)
  return regime && ticksLeft <= mods.macroLeadTimeTicks ? { regime, ticksLeft } : null
}

/** Starts the next regime when the current one is over. */
export function updateMacro(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick < state.macro.shiftTick) return state
  const regime = REGIMES_BY_ID.get(getRegime(state).nextId) ?? REGIMES[0]
  const roll = nextUniform(state.rngState)
  const days = regime.minDays + roll.value * (regime.maxDays - regime.minDays)
  const next: GameState = {
    ...state,
    rngState: roll.rngState,
    macro: {
      regimeId: regime.id,
      startedTick: state.tick,
      shiftTick: state.tick + Math.round(days * TICKS_PER_DAY),
    },
  }
  return record(next, { kind: 'regimeStarted', subjectId: regime.id, label: regime.name })
}
