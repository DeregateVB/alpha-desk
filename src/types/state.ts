import type { DepotState } from './depot'
import type { EyesState } from './eyes'
import type { InquiriesState } from './inquiries'
import type { AccountId, Accounts, RescueState, SavingsPlan } from './account'
import type { AutomationState } from './automation'
import type { CommodityState } from './commodities'
import type { BossesState } from './bosses'
import type { CompanyId, CompanyState, GoodsState, TradeContract } from './company'
import type { AttentionState, BackingState, DeskState, InfluenceLink, MemoriesState, MistakesState, ProofState, RiskState, StaffReportsState } from './desk'
import type { DeliveriesState } from './deliveries'
import type { OptionsState } from './options'
import type { EventChoicesState, EventsState, JournalEntry, MomentsState, TipsState } from './events'
import type { DealsState } from './deals'
import type { EngineeringState } from './engineering'
import type { ClientsState, FirmPathState, FundState } from './firm'
import type { AssetId, AssetState, CompanyReport, ListingsState, MacroState, Merger } from './market'
import type { OfficeState } from './office'
import type { SkillPlan } from './perks'
import type { RoomsState } from './rooms'
import type { ScoutingState, Stake } from './scouting'
import type { FocusState, InsightState, KnowledgeState, RecruitsState, StaffMember, StaffRole, TrialsState } from './staff'
import type { StartupState } from './startup'
import type { LifeGoalsState } from './lifeGoals'
import type { RankingState, TeamsState } from './teams'
import type { RivalsState } from './rivals'

/** The whole game, as it is saved, and what belongs to no part of it alone. */

export type GameSpeed = 0 | 1 | 2 | 5

/**
 * The entire serialisable game. Must stay plain JSON.
 * New top-level slices start optional, or get a default in `createInitialState`.
 */
export interface GameState {
  saveVersion: number
  tick: number
  rngState: number
  /** Never changes. Whoever is made up from a number gets a different one in every game. */
  seed: number
  speed: GameSpeed
  listings: ListingsState
  assets: Record<AssetId, AssetState>
  goods: GoodsState
  companies: Record<CompanyId, CompanyState>
  /** By stock. One without a report yet is seen as it is. */
  reports: Record<AssetId, CompanyReport>
  accounts: Accounts
  /** The charter of the desk, from `MANDATES`. Missing: none. */
  mandate?: string
  /** What the player saves for, by account. */
  savings: Record<AccountId, SavingsPlan>
  staff: StaffMember[]
  recruits: RecruitsState
  /** Who works here on trial. See `trial.ts`. */
  trials: TrialsState
  /** Extra teams that their chiefs run alone. Their people are in `staff`, with the account of the team. */
  teams: TeamsState
  ranking: RankingState
  /** Other trading firms, and people who look for a new job. */
  rivals: RivalsState
  /** What traders and chiefs want from life. */
  lifeGoals: LifeGoalsState
  /** The plan that new people of a role start with. */
  skillPlans: Partial<Record<StaffRole, SkillPlan>>
  /** Whoever the player hires from now on spends skill points on their own. */
  newLearnAlone: boolean
  /** Burnout at which everyone takes a break, unless their mandate says something else. Missing: the usual one. */
  breakAt?: number
  /** Null until the firm takes the loan. Stays at 0 owed once it is paid back. */
  rescue: RescueState | null
  /** The player's hedge fund. Its money is in the account `FUND_ID`. */
  fund: FundState | null
  desk: DeskState
  /** Calls and puts that the firm has bought. Null for a firm that no seller deals with. */
  options: OptionsState | null
  /** Raw materials of later at a price of today. Null for a firm that has no partner for it. */
  deliveries: DeliveriesState | null
  /** Who helped whom so far. */
  influence: InfluenceLink[]
  /** What the perks of people did in real decisions. */
  proof: ProofState
  /** What each person of the firm brought. See `staffReports.ts`. */
  staffReports: StaffReportsState
  /** Whom each desk leader backs. See `backing.ts`. */
  backing: BackingState
  /** Whom each analyst helps. See `advice.ts`. */
  attention: AttentionState
  /** What traders learned from trades that were a mistake. */
  mistakes: MistakesState
  memories: MemoriesState
  /** How far the trading firm has come. */
  firmPath: FirmPathState
  /** People who give the firm money to invest for a while. */
  clients: ClientsState
  /** What the dealmaker works on, and what the firm bought from them. */
  deals: DealsState
  /** What the systems engineer knows about the rules of the house, and what they try out. */
  engineering: EngineeringState
  /** The player's company before it has a factory. Null before the start and after the first hall. */
  startup: StartupState | null
  /** What analysts found among companies that nobody knows. */
  focus: FocusState
  knowledge: KnowledgeState
  scouting: ScoutingState
  insight: InsightState
  /** Parts of companies without a stock. */
  stakes: Stake[]
  /** Deals between listed companies that are not done yet. */
  mergers: Merger[]
  /** Contracts between companies. */
  trade: TradeContract[]
  /** People who could run a listed company and have no job now. The others are in their company. */
  bosses: BossesState
  risk: RiskState
  office: OfficeState
  rooms: RoomsState
  eyes: EyesState
  /** How the shares of an account did over time. */
  depot: DepotState
  /** What analysts find out about the people who run listed companies. */
  inquiries: InquiriesState
  macro: MacroState
  events: EventsState
  eventChoices: EventChoicesState
  tips: TipsState
  moments: MomentsState
  journal: JournalEntry[]
  automation: AutomationState
  commodities: CommodityState
  /** The report for a player who comes back. */
  briefing: BriefingState
  /** Worlds whose road the player does not want to see. See `road.ts`. */
  hiddenRoads: readonly string[]
  /** The dev console has changed this game. It has a slot of its own, see `save.ts`. */
  testGame?: boolean
  /** What goes on while the player is away. */
  afk: AfkState
}

export interface AfkState {
  /** Null while the player is here. */
  run: AfkRun | null
  /** What each person earns lately, by id. */
  pace: Record<string, { accountId: AccountId; total: number; perDay: number }>
}

export interface AfkRun {
  /** The clock of AFK mode, because `tick` stands still. */
  ticks: number
  /** Real time. */
  seconds: number
  earned: Record<AccountId, number>
}

export interface BriefingState {
  isOpen: boolean
  /** How things stood when the player closed the last briefing. */
  look: BriefingLook
}

export interface BriefingLook {
  tick: number
  /** By id of a figure in `briefing.ts`. */
  figures: Record<string, number>
  /** What each person had earned by then, by id. */
  people: Record<string, number>
}

/** Global multipliers and offsets, produced only by `getModifiers(state)`. */
export interface GameModifiers {
  slippageMult: number
  feeMult: number
  /** What it costs that somebody places an order badly. */
  clumsyMult: number
  dividendYieldMult: number
  /** How much money traders handle well. */
  bookLimitMult: number
  traderXpMult: number
  analystXpMult: number
  burnoutRateMult: number
  /** Added to the morale that people at work settle at. */
  moraleOffset: number
  macroLeadTimeTicks: number
  automationTickSpeedMult: number
}
