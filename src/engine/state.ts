import { OFFICE_TIERS } from '../data/offices'
import { createRooms } from './rooms'
import type { AssetId, AssetState, GameState } from '../types/game'
import { createFirmAccount } from './accounts'
import { createAfk } from './afk'
import { createBosses } from './bosses'
import { createAutomationState } from './automationRule'
import { createBriefing } from './briefing'
import { createCommodities } from './commodities'
import { createCompanies } from './company'
import { createClients } from './clients'
import { createAttention } from './advice'
import { createBacking } from './backing'
import { createFirmPath } from './firmPath'
import { createDeliveries } from './deliveries'
import { createOptions } from './options'
import { createDeskState } from './positions'
import { createEventChoices } from './eventChoiceStage'
import { createEventsState } from './events'
import { foundStartingCompanies } from './founding'
import { createGoods } from './goods'
import { createHousekeeping } from './housekeeping'
import { createListings, getMarket } from './listings'
import { createMacroState } from './macro'
import { clampPrice, computeEtfPrice } from './market'
import { createRecruits } from './recruits'
import { createTrials } from './trial'
import { createStaffReports } from './staffReports'
import { createRiskState } from './riskOffice'
import { createFocus } from './focus'
import { createKnowledge } from './knowledge'
import { createInsight } from './insight'
import { createInquiries } from './inquiries'
import { createScouting } from './scouting'
import { createDeals } from './deals'
import { createEngineering } from './engineering'
import { createMoments } from './moments'
import { createLifeGoals } from './lifeGoals'
import { createRivals } from './rivals'
import { createRanking } from './teamRanking'
import { createTeams } from './teams'
import { createTips } from './tips'

export const SAVE_VERSION = 11

/** A fresh game. Also supplies defaults for anything an older save lacks. */
export function createInitialState(seed: number = Date.now()): GameState {
  const listings = createListings()
  const { stocks, etfs, byId } = getMarket({ listings })
  const assets: Record<AssetId, AssetState> = {}
  const addAsset = (id: AssetId, price: number) => {
    assets[id] = { price, history: [price], moves: {} }
  }
  for (const def of stocks) addAsset(def.id, clampPrice(def, def.price))
  for (const def of etfs) addAsset(def.id, computeEtfPrice(def, assets, byId))
  const state: Omit<GameState, 'briefing'> = {
    saveVersion: SAVE_VERSION,
    tick: 0,
    rngState: seed >>> 0,
    seed: seed >>> 0,
    speed: 1,
    listings,
    assets,
    goods: createGoods(),
    companies: createCompanies(stocks),
    reports: {},
    accounts: { firm: createFirmAccount() },
    staff: [],
    recruits: createRecruits(seed, 0),
    trials: createTrials(seed),
    skillPlans: {},
    newLearnAlone: false,
    rescue: null,
    fund: null,
    desk: createDeskState(),
    options: createOptions(),
    deliveries: createDeliveries(seed),
    savings: {},
    influence: [],
    proof: {},
    staffReports: createStaffReports(),
    backing: createBacking(seed),
    attention: createAttention(seed),
    mistakes: {},
    memories: {},
    firmPath: createFirmPath(),
    clients: createClients(seed),
    deals: createDeals(seed),
    engineering: createEngineering(seed),
    startup: null,
    hiddenRoads: [],
    focus: createFocus(seed),
    knowledge: createKnowledge(),
    scouting: createScouting(seed),
    insight: createInsight(seed),
    stakes: [],
    mergers: [],
    trade: [],
    bosses: createBosses(),
    teams: createTeams(seed),
    ranking: createRanking(),
    lifeGoals: createLifeGoals(seed),
    rivals: createRivals(seed, 0),
    office: { tierId: OFFICE_TIERS[0].id, owned: [], installedIds: [], housekeeping: createHousekeeping(seed), seats: [] },
    rooms: createRooms(seed),
    eyes: {},
    depot: {},
    inquiries: createInquiries(seed),
    risk: createRiskState(),
    macro: createMacroState(0),
    events: createEventsState(),
    eventChoices: createEventChoices(),
    tips: createTips(seed),
    moments: createMoments(seed),
    journal: [],
    automation: createAutomationState(seed),
    commodities: createCommodities(seed),
    afk: createAfk(),
  }
  const founded = foundStartingCompanies(state, seed)
  return { ...founded, briefing: createBriefing(founded) }
}
