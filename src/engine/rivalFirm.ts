import { OFFICE_TIERS } from '../data/offices'
import type { FirmSlice, GameState, RivalFirm } from '../types/game'
import { createFirmAccount } from './accounts'
import { createAttention } from './advice'
import { createAutomationState } from './automationRule'
import { createBacking } from './backing'
import { createClients } from './clients'
import { createDeals } from './deals'
import { createEngineering } from './engineering'
import { createEventChoices } from './eventChoiceStage'
import { createFirmPath } from './firmPath'
import { createFocus } from './focus'
import { createHousekeeping } from './housekeeping'
import { createInquiries } from './inquiries'
import { createInsight } from './insight'
import { createKnowledge } from './knowledge'
import { createLifeGoals } from './lifeGoals'
import { createMoments } from './moments'
import { createDeskState } from './positions'
import { createRiskState } from './riskOffice'
import { createRooms } from './rooms'
import { createScouting } from './scouting'
import { createStaffReports } from './staffReports'
import { createRanking } from './teamRanking'
import { createTeams } from './teams'
import { createTips } from './tips'
import { createTrials } from './trial'

/**
 * How the code of the game runs a second trading firm. A stage or an action only knows a
 * `GameState` with one firm in it. `enter` puts a rival where the firm of the player is, so
 * everything works for it by the same rules, and `leave` takes it out again. The rival never sees
 * the player's firm, and nothing it does can touch that firm: only its own slices and the prices
 * of shares come back.
 */

/** Everything that a rival keeps. It is all of `FirmSlice`, which the compiler checks. */
const OWN: Readonly<Record<FirmSlice, true>> = {
  rngState: true,
  accounts: true,
  staff: true,
  desk: true,
  office: true,
  influence: true,
  proof: true,
  staffReports: true,
  backing: true,
  attention: true,
  mistakes: true,
  memories: true,
  focus: true,
  knowledge: true,
  insight: true,
  risk: true,
  rooms: true,
  tips: true,
  moments: true,
  lifeGoals: true,
}
const OWN_SLICES = Object.keys(OWN) as FirmSlice[]

/** What the firm of the player has and a rival does not. A slice that is missing here would show a rival what is the player's. */
type Without =
  | 'mandate' | 'options' | 'deliveries' | 'savings' | 'recruits' | 'teams' | 'ranking' | 'skillPlans' | 'newLearnAlone' | 'breakAt' | 'rescue' | 'fund' | 'firmPath' | 'clients'
  | 'deals' | 'engineering' | 'startup' | 'scouting' | 'stakes' | 'eyes' | 'depot' | 'inquiries' | 'eventChoices' | 'journal'
  | 'automation' | 'trials' | 'briefing' | 'hiddenRoads' | 'afk' | 'testGame'

/** The world that all firms share, with one market for everybody. */
type Shared =
  | 'saveVersion' | 'tick' | 'seed' | 'speed' | 'listings' | 'assets' | 'goods' | 'companies' | 'reports' | 'mergers' | 'trade'
  | 'bosses' | 'macro' | 'events' | 'rivals' | 'commodities'

/** A new slice of the game has to go into one of the three lists. Until then, this is a type error. */
type Unsorted = Exclude<keyof GameState, FirmSlice | Without | Shared>
export const EVERY_SLICE_IS_SORTED: [Unsorted] extends [never] ? true : Unsorted = true

const createNothing = (): Omit<Pick<GameState, Without>, 'briefing' | 'afk' | 'hiddenRoads' | 'testGame'> => ({
  // Rivals have no access to calls and puts yet. Their options traders buy shares.
  options: null,
  deliveries: null,
  mandate: undefined,
  savings: {},
  recruits: { rngState: 0, nextNumber: 1, nextArrivalTick: 0, pool: [] },
  ranking: createRanking(),
  teams: createTeams(0),
  skillPlans: {},
  newLearnAlone: true,
  breakAt: undefined,
  rescue: null,
  fund: null,
  firmPath: createFirmPath(),
  clients: createClients(0),
  deals: createDeals(0),
  engineering: createEngineering(0),
  startup: null,
  scouting: createScouting(0),
  stakes: [],
  eyes: {},
  depot: {},
  inquiries: createInquiries(0),
  eventChoices: createEventChoices(),
  journal: [],
  automation: createAutomationState(),
  trials: createTrials(0),
})

let nothing: ReturnType<typeof createNothing> | null = null

/** The world as somebody sees it who works for this rival. */
export const enter = (state: GameState, firm: RivalFirm): GameState => ({ ...state, ...(nothing ??= createNothing()), ...firm })

/** Only the slices of the firm, out of a whole game. */
export const takeFirm = (view: GameState): RivalFirm =>
  Object.fromEntries(OWN_SLICES.map((slice) => [slice, view[slice]])) as unknown as RivalFirm

/** What a rival did: its firm as it is now, and the world with the prices that its orders moved. */
export const leave = (state: GameState, view: GameState): { state: GameState; firm: RivalFirm } => ({
  state: view.assets === state.assets ? state : { ...state, assets: view.assets },
  firm: takeFirm(view),
})

/** A founder starts with the same money and the same office as the player. */
export const createRivalFirm = (seed: number): RivalFirm => ({
  rngState: seed >>> 0,
  accounts: { firm: createFirmAccount() },
  staff: [],
  desk: createDeskState(),
  office: { tierId: OFFICE_TIERS[0].id, owned: [], installedIds: [], housekeeping: createHousekeeping(seed), seats: [] },
  influence: [],
  proof: {},
  staffReports: createStaffReports(),
  backing: createBacking(seed),
  attention: createAttention(seed),
  mistakes: {},
  memories: {},
  focus: createFocus(seed),
  knowledge: createKnowledge(),
  insight: createInsight(seed),
  risk: createRiskState(),
  rooms: createRooms(seed),
  tips: createTips(seed),
  moments: createMoments(seed),
  lifeGoals: createLifeGoals(seed),
})
