import type { GameModifiers, GameState } from '../types/game'
import { runAfkTick, trackPace } from './afk'
import { runAutomation } from './automation'
import { runClients } from './clientStage'
import { runDepartments } from './departments'
import { processDividends } from './dividends'
import { processEvents } from './events'
import { runFactories } from './factoryStage'
import { followPath } from './firmPath'
import { processFoundings } from './founding'
import { runFund } from './fundStage'
import { growCompanies } from './growth'
import { updateGoods } from './goodsMarket'
import { runHousekeeping } from './housekeeping'
import { updateBrands } from './brandStage'
import { publishReports } from './investors'
import { awardItems } from './items'
import { updateMacro } from './macro'
import { updateMarket } from './market'
import { runMaterials } from './materials'
import { getModifiers } from './modifiers'
import { updateProductMarkets } from './productMarkets'
import { updateQuality } from './qualityMarket'
import { updateRecruits } from './recruits'
import { updateInsight } from './insight'
import { runRegions } from './regionStage'
import { repayRescue } from './rescue'
import { planResearch } from './research'
import { runScouting } from './scouting'
import { runSubsidiaries } from './subsidiaries'
import { processStaff } from './staff'
import { updateStakes } from './stakes'
import { processBankruptcies } from './stockMarket'
import { followNews } from './tips'
import { processUpkeep } from './upkeep'

export type TickStage = (state: GameState, dt: number, mods: GameModifiers) => GameState

/** Order matters. Each stage sees the result of the stages before it. */
const STAGES: readonly TickStage[] = [
  updateMacro,
  processEvents,
  followNews,
  updateProductMarkets,
  updateGoods,
  growCompanies,
  planResearch,
  runDepartments,
  updateQuality,
  updateBrands,
  runMaterials,
  runSubsidiaries,
  runFactories,
  runRegions,
  processBankruptcies,
  processFoundings,
  updateStakes,
  runScouting,
  publishReports,
  updateMarket,
  processDividends,
  runHousekeeping,
  processStaff,
  awardItems,
  updateRecruits,
  updateInsight,
  runAutomation,
  processUpkeep,
  runFund,
  runClients,
  followPath,
  repayRescue,
  trackPace,
]

/**
 * Advances the game by one fixed step of `dt` seconds. Pure: returns a new state.
 * Game speed runs more ticks. It never changes `dt`. In AFK mode `tick` stands still.
 */
export function runTick(state: GameState, dt: number): GameState {
  if (state.afk.run) return runAfkTick(state, state.afk.run, dt)
  const mods = getModifiers(state)
  let next: GameState = { ...state, tick: state.tick + 1 }
  for (const stage of STAGES) next = stage(next, dt, mods)
  return next
}
