import { DEV_GAME_SPEEDS } from '../data/config'
import type { GameSpeed, GameState } from '../types/game'
import { isDevMode } from './devMode'
import { catchUp } from './firmPath'
import { knowEveryone } from './insight'
import { getMarket } from './listings'
import { hydrateAccounts, hydrateSavings } from './save/accounts'
import { hydrateBosses } from './save/bosses'
import { hydrateCompanies } from './save/companies'
import { hydrateAttention, hydrateBacking, hydrateDesk, hydrateInfluence, hydrateMemories, hydrateMistakes, hydrateProof, hydrateRisk, hydrateStaffReports } from './save/desk'
import { hydrateDeliveries } from './save/deliveries'
import { createDeliveries } from './deliveries'
import { hydrateOptions } from './save/options'
import { MANDATES } from '../data/mandates'
import { hydrateEventChoices, hydrateEvents, hydrateJournal, hydrateTips } from './save/events'
import {
  hydrateClients,
  hydrateFirmPath,
  hydrateFund,
  hydrateScouting,
  hydrateDeals,
  hydrateEngineering,
  hydrateStakes,
  returnFromClients,
} from './save/firm'
import { bringBuyers, hydrateAssets, hydrateCommodities, hydrateGoods, hydrateListings, hydrateMacro, hydrateMergers, hydrateReports, hydrateTrade } from './save/market'
import { MIGRATIONS } from './save/migrations'
import { hydrateAutomation, hydrateOffice } from './save/office'
import { hydrateDepot } from './save/depot'
import { hydrateEyes } from './save/eyes'
import { hydrateInquiries } from './save/inquiries'
import { hydrateRooms } from './save/rooms'
import { hydrateSkillPlans } from './save/people'
import type { RawRecord } from './save/raw'
import { complete, isRecord, toNumber, toRecord } from './save/raw'
import { hydrateAfk, hydrateBriefing } from './save/session'
import { hydrateFocus, hydrateInsight, hydrateKnowledge, hydrateRecruits, hydrateTrials, hydrateStaff } from './save/staff'
import { hydrateStartup } from './save/startup'
import { hydrateLifeGoals } from './save/lifeGoals'
import { hydrateRanking, hydrateTeams, returnFromTeams } from './save/teams'
import { hydrateRivals } from './save/rivals'
import { saveStorage } from './saveStorage'
import { getBreakError } from './staffMember'
import { createInitialState, SAVE_VERSION } from './state'

export const SAVE_KEY = 'alpha-desk:save'

/** A game that the dev console has changed, so that it never overwrites the real one. */
export const TEST_SAVE_KEY = 'alpha-desk:test-save'

/** An unreadable save is copied here before a new game can overwrite it. */
export const BACKUP_KEY = 'alpha-desk:save-backup'

/** Fills gaps with defaults and replaces invalid values. */
function hydrate(save: RawRecord): GameState {
  const defaults = createInitialState()
  const tick = Math.floor(toNumber(save.tick, 0, 0))
  const listings = hydrateListings(save.listings)
  const market = getMarket({ listings })
  const assets = hydrateAssets(save.assets, market)
  const accounts = hydrateAccounts(save.accounts, assets)
  const staff = hydrateStaff(save.staff, accounts, market)
  const goods = hydrateGoods(save.goods)
  bringBuyers(goods, save.companies, market)
  const companies = hydrateCompanies(save.companies, market)
  const stakes = hydrateStakes(save.stakes, tick, accounts, companies)
  const state = complete<Omit<GameState, 'briefing'>>({
    saveVersion: SAVE_VERSION,
    tick,
    rngState: toNumber(save.rngState, defaults.rngState) >>> 0,
    // Older saves get one now, and keep it from then on.
    seed: toNumber(save.seed, toNumber(save.rngState, defaults.seed)) >>> 0,
    speed: DEV_GAME_SPEEDS.includes(save.speed as GameSpeed) ? (save.speed as GameSpeed) : defaults.speed,
    listings,
    assets,
    goods,
    companies,
    reports: hydrateReports(save.reports, tick, market),
    accounts,
    staff,
    recruits: hydrateRecruits(save.recruits, tick, toNumber(save.rngState, defaults.rngState)),
    trials: hydrateTrials(save.trials, tick, defaults.trials, staff),
    skillPlans: hydrateSkillPlans(save.skillPlans),
    breakAt: typeof save.breakAt === 'number' && !getBreakError(save.breakAt) ? save.breakAt : undefined,
    newLearnAlone: save.newLearnAlone === true,
    rescue: isRecord(save.rescue) ? { owed: toNumber(save.rescue.owed, 0, 0) } : null,
    fund: hydrateFund(save.fund, { tick, accounts, assets, companies, goods, listings, stakes }),
    desk: hydrateDesk(save.desk, tick, staff, accounts, listings),
    mandate: MANDATES.some(({ id }) => id === save.mandate) ? String(save.mandate) : undefined,
    options: hydrateOptions(save.options, tick, accounts, market),
    deliveries: hydrateDeliveries(save.deliveries, tick, createDeliveries(defaults.seed), accounts),
    focus: hydrateFocus(save.focus, tick, defaults.focus, staff, market),
    knowledge: hydrateKnowledge(save.knowledge, staff),
    savings: hydrateSavings(save.savings, accounts),
    influence: hydrateInfluence(save.influence, staff),
    proof: hydrateProof(save.proof, tick, staff),
    staffReports: hydrateStaffReports(save.staffReports, accounts, staff, market),
    backing: hydrateBacking(save.backing, tick, defaults.backing, accounts, staff),
    attention: hydrateAttention(save.attention, tick, defaults.attention, staff),
    mistakes: hydrateMistakes(save.mistakes, staff),
    memories: hydrateMemories(save.memories, tick, staff),
    scouting: hydrateScouting(save.scouting, tick, defaults.scouting, companies),
    insight: hydrateInsight(save.insight, defaults.insight, staff),
    stakes,
    mergers: hydrateMergers(save.mergers, market),
    trade: hydrateTrade(save.trade, companies),
    bosses: hydrateBosses(save.bosses),
    teams: hydrateTeams(save.teams, tick, defaults.teams, accounts),
    ranking: hydrateRanking(save.ranking, accounts),
    rivals: hydrateRivals(save, tick, toNumber(save.seed, toNumber(save.rngState, defaults.seed)) >>> 0, hydrate, (raw) => hydrateStaff(raw, accounts, market)),
    lifeGoals: hydrateLifeGoals(save.lifeGoals, tick, defaults.lifeGoals, staff),
    risk: hydrateRisk(save.risk, accounts, staff, market),
    office: hydrateOffice(save.office, defaults.office),
    rooms: hydrateRooms(save.rooms, tick, defaults.rooms, staff),
    eyes: hydrateEyes(save.eyes, tick),
    depot: hydrateDepot(save.depot, tick, accounts),
    inquiries: hydrateInquiries(save.inquiries, tick, defaults.inquiries),
    macro: hydrateMacro(save.macro, tick),
    events: hydrateEvents(save.events, tick, market),
    eventChoices: hydrateEventChoices(save.eventChoices),
    moments: { rngState: toNumber(toRecord(save.moments).rngState, defaults.moments.rngState) >>> 0 },
    tips: hydrateTips(save.tips, tick, defaults.tips, staff, market),
    journal: hydrateJournal(save.journal),
    automation: hydrateAutomation(save.automation, tick, accounts, listings),
    commodities: hydrateCommodities(save.commodities, defaults.commodities),
    afk: hydrateAfk(save.afk),
    firmPath: hydrateFirmPath(save.firmPath),
    deals: hydrateDeals(save.deals, tick, defaults.deals, staff),
    engineering: hydrateEngineering(save.engineering, tick, defaults.engineering),
    clients: hydrateClients(save.clients, tick, defaults.clients, accounts, staff, market),
    startup: hydrateStartup(save.startup, accounts),
    testGame: save.testGame === true || undefined,
    hiddenRoads: Array.isArray(save.hiddenRoads) ? save.hiddenRoads.filter((id) => typeof id === 'string') : [],
  })
  const full = { ...state, briefing: hydrateBriefing(save.briefing, state) }
  const settled = returnFromTeams(returnFromClients(full))
  const checked = isRecord(save.insight) ? settled : knowEveryone(settled)
  // A firm from before the path gets what it has reached already, without any news of it.
  return isRecord(save.firmPath) ? checked : catchUp(checked)
}

/**
 * Turns parsed save data of any older version into a valid current state.
 * Returns null when the data is not a save, or is from a newer version.
 */
export function migrateSave(raw: unknown): GameState | null {
  if (!isRecord(raw)) return null
  let version = toNumber(raw.saveVersion, 0, 1)
  if (!Number.isInteger(version) || version < 1 || version > SAVE_VERSION) return null

  let save = raw
  while (version < SAVE_VERSION) {
    const migrate = MIGRATIONS[version]
    if (!migrate) return null
    save = migrate(save)
    version += 1
  }
  return hydrate(save)
}

/** Reads the text of a save. Returns null when there is nothing usable in it. */
export function parseSave(text: string): GameState | null {
  try {
    return migrateSave(JSON.parse(text))
  } catch {
    // Not JSON, or a migration failed.
    return null
  }
}

/** Returns false when storage is full or blocked. */
export function saveGame(state: GameState): boolean {
  try {
    saveStorage.write(state.testGame ? TEST_SAVE_KEY : SAVE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

/** The game to go on with. In dev mode that is the test game, as long as there is one. */
export function loadGame(): GameState | null {
  return (isDevMode() ? loadTestGame() : null) ?? loadOwnGame()
}

function loadTestGame(): GameState | null {
  try {
    const text = saveStorage.read(TEST_SAVE_KEY)
    const state = text ? parseSave(text) : null
    return state && { ...state, testGame: true }
  } catch {
    return null
  }
}

/** Ends the test game for good. The real one is as it was before. */
export function dropTestGame(): void {
  try {
    saveStorage.write(TEST_SAVE_KEY, '')
  } catch {
    // Storage is blocked, so there is no test game either.
  }
}

/** The player's real game. Returns null when there is no usable save. */
export function loadOwnGame(): GameState | null {
  let text: string | null
  try {
    text = saveStorage.read(SAVE_KEY)
  } catch {
    return null
  }
  if (text === null) return null

  const state = parseSave(text)
  if (state) return state
  try {
    saveStorage.write(BACKUP_KEY, text)
  } catch {
    // Storage is full. Nothing more can be done.
  }
  return null
}
