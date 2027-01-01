import { updateCommodities } from './commodities'
import { runRuleSteward } from './ruleStewardStage'
import type { FeatureId } from '../data/features'
import type { GameModifiers, GameState } from '../types/game'
import { runBigOrders } from './bigOrders'
import { runAfkTick, trackPace } from './afk'
import { runAutomation } from './automation'
import { giveAdvice } from './adviceStage'
import { backTraders } from './backingStage'
import { runClients } from './clientStage'
import { runRegulars } from './regularStage'
import { runDepartments } from './departmentStage'
import { processDividends } from './dividends'
import { settleOptions } from './desk/optionOrders'
import { chargeBorrow } from './shorting'
import { processEvents } from './events'
import { runEventChoices } from './eventChoiceStage'
import { runFactories } from './factoryStage'
import { runSavings } from './savingsStage'
import { followPath } from './firmPath'
import { processFoundings } from './founding'
import { reviewFunds } from './fundMembers'
import { runFund } from './fundStage'
import { growCompanies } from './growth'
import { updateGoods } from './goodsMarket'
import { chooseFocus } from './focus'
import { updateKnowledge } from './knowledge'
import { runGroupVisits } from './groupVisitStage'
import { shopForGear } from './gearShopping'
import { runHousekeeping } from './housekeeping'
import { updateBrands } from './brandStage'
import { publishReports } from './investors'
import { awardItems } from './items'
import { updateMacro } from './macro'
import { updateMarket } from './market'
import { runMergers } from './mergers'
import { runSpinOffs } from './spinOffs'
import { runMaterials } from './materials'
import { getModifiers } from './modifiers'
import { updateProductMarkets } from './productMarkets'
import { updateQuality } from './qualityMarket'
import { updateRecruits } from './recruits'
import { supportPeople } from './officeTimeStage'
import { planHrTime } from './hrTimeStage'
import { planClientTime } from './clientTimeStage'
import { runDeals } from './dealStage'
import { runEngineering } from './engineerStage'
import { updateInsight } from './insight'
import { updateStaffReports } from './staffReports'
import { judgeOrders } from './ruleResults'
import { runRegions } from './regionStage'
import { repayRescue } from './rescue'
import { runRooms } from './roomStage'
import { keepDepot } from './depot'
import { rankTeams } from './teamRanking'
import { noteEyes } from './eyeStage'
import { runInquiries } from './inquiryStage'
import { planResearch } from './research'
import { runSeating } from './seatingStage'
import { runStartup } from './startupStage'
import { runGems } from './gemStage'
import { runScouting } from './scouting'
import { runSubsidiaries } from './subsidiaries'
import { runLifeGoals } from './lifeGoalStage'
import { runDeliveries } from './deliveries'
import { runTeamRules } from './teamRules'
import { runTeams } from './teamStage'
import { runRivals } from './rivalStage'
import { runCourses } from './courses'
import { processStaff } from './staff'
import { updateSituations } from './situations'
import { updateStakes } from './stakes'
import { processBankruptcies } from './stockMarket'
import { whenOn } from './switches'
import { findTalents } from './talents'
import { followNews } from './tips'
import { runBosses } from './bossStage'
import { runTrade } from './trade'
import { runTrials } from './trialStage'
import { watchTraders } from './watchingStage'
import { processUpkeep } from './upkeep'

export type TickStage = (state: GameState, dt: number, mods: GameModifiers) => GameState

/** A stage that runs only while its feature is on. */
const partOf = (id: FeatureId, stage: TickStage): TickStage => whenOn(id, stage, (state) => state)

/** Order matters. Each stage sees the result of the stages before it. */
export const STAGES: readonly TickStage[] = [
  updateMacro,
  partOf('events', processEvents),
  partOf('eventChoices', runEventChoices),
  partOf('newsAnalysts', followNews),
  updateProductMarkets,
  partOf('commodities', updateCommodities),
  updateGoods,
  growCompanies,
  partOf('bosses', runBosses),
  planResearch,
  runDepartments,
  updateQuality,
  partOf('brands', updateBrands),
  partOf('materials', runMaterials),
  runSubsidiaries,
  partOf('groupVisits', runGroupVisits),
  partOf('ownCompany', runFactories),
  partOf('startup', runStartup),
  partOf('savings', runSavings),
  partOf('bigOrders', runBigOrders),
  findTalents,
  runRegions,
  partOf('trade', runTrade),
  processBankruptcies,
  partOf('mergers', runMergers),
  // Before newcomers, because both fill the same gaps.
  partOf('spinOffs', runSpinOffs),
  partOf('founding', processFoundings),
  updateStakes,
  // Also on without the feature, so that nothing is left with somebody who may not sell it.
  runDeals,
  partOf('hiddenGems', runScouting),
  // Also on without the feature, so that traders can still sell what they have.
  runGems,
  publishReports,
  reviewFunds,
  updateMarket,
  // Also on without the feature, so that contracts still run out.
  settleOptions,
  chargeBorrow,
  // For the same reason, and after the prices of goods.
  runDeliveries,
  processDividends,
  partOf('cleanliness', runHousekeeping),
  partOf('gearShopping', shopForGear),
  partOf('seating', runSeating),
  partOf('ownFocus', chooseFocus),
  partOf('fieldKnowledge', updateKnowledge),
  partOf('deskLeaders', backTraders),
  partOf('analystTime', giveAdvice),
  partOf('inquiries', runInquiries),
  partOf('riskAttention', watchTraders),
  partOf('hrTime', planHrTime),
  partOf('clientManagers', planClientTime),
  // Also on without the feature, so that nobody keeps old support.
  supportPeople,
  // For the same reason.
  runRooms,
  // Also on without the feature, so that nobody keeps an old moment.
  updateSituations,
  processStaff,
  partOf('eyes', noteEyes),
  partOf('courses', runCourses),
  partOf('items', awardItems),
  // Before recruits leave, because some of them go to a rival.
  partOf('rivals', runRivals),
  partOf('recruits', updateRecruits),
  partOf('trials', runTrials),
  partOf('hiddenSides', updateInsight),
  partOf('teams', runTeams),
  partOf('lifeGoals', runLifeGoals),
  // Also on without the feature, so that rules get back to normal.
  runEngineering,
  partOf('ruleStewards', runRuleSteward),
  // After the engineer, because chiefs choose from what there is.
  partOf('teamRules', runTeamRules),
  partOf('automation', runAutomation),
  partOf('ruleResults', judgeOrders),
  processUpkeep,
  partOf('hedgeFund', runFund),
  partOf('clients', runClients),
  partOf('regulars', runRegulars),
  followPath,
  partOf('rescueLoan', repayRescue),
  trackPace,
  partOf('reportCards', updateStaffReports),
  partOf('depot', keepDepot),
  // Reads what the depot has just counted.
  partOf('teamRanking', rankTeams),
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
