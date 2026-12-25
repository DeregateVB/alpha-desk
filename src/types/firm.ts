import type { AccountId } from './account'
import type { StaffAssignment, StaffMandate } from './staff'

/** The path of the trading firm: stages, clients and the hedge fund. */

/** Something that can be counted and reached. `GOALS` in `firmPath.ts` reads each. */
export type GoalId =
  | 'worth'
  | 'team'
  | 'goodTrades'
  | 'office'
  | 'reputation'
  | 'clientsServed'
  | 'clientGain'
  | 'fundSize'

export interface FirmGoal {
  id: GoalId
  amount: number
}

/** Static registry entry. */
export interface FirmStage {
  id: string
  name: string
  description: string
  /** What the player's own job is in this stage. */
  job: string
  /** What is new, one line each. */
  opens: readonly string[]
  /** All of them have to be true at the same time, once. */
  goals: readonly FirmGoal[]
}

/** Static registry entry: something that counts only the first time. */
export interface FirmMilestone {
  id: string
  name: string
  goal: FirmGoal
  reputation: number
}

export interface FirmPathState {
  /** The highest stage so far. A firm never falls back. */
  stageId: string
  /** Ids of all milestones reached. The reputation follows from them. */
  milestones: string[]
}

/** What a client asks for, and what they pay. A term that is missing does not count. */
export interface ClientTerms {
  /** The money must have grown by this share at the end. */
  minGain?: number
  /** It must have done better than the index fund. */
  beatMarket?: true
  /** The client leaves at once when the money has lost this share. */
  maxLoss?: number
}

/** Static registry entry. */
export interface ClientType {
  id: string
  name: string
  description: string
  /** How much they bring, as a part of what the best trader of the firm handles well for them. */
  size: number
  days: number
  /** They want one sector only, drawn for each of them. */
  isSectorOnly?: true
  /** Only firms with this much reputation hear of them. */
  minReputation: number
  terms: ClientTerms
  /** What they pay if all terms are met: a share of the money, and one of the gain. */
  fee: number
  gainShare: number
}

export interface ClientOffer {
  id: number
  typeId: string
  name: string
  money: number
  /** Null: anything may be bought. */
  sector: string | null
  leavesTick: number
  /** The gain that they ask for, next to what is usual for the kind. Missing: 1. */
  ask?: number
}

/** One trader who works with the money of one client. It lies in an account of its own. */
export interface ClientJob {
  id: number
  accountId: AccountId
  typeId: string
  name: string
  money: number
  sector: string | null
  staffId: string
  startTick: number
  endsTick: number
  /** Price of the index fund at the start. */
  marketPrice: number
  /** What the trader does again afterwards. */
  before: { assignment: StaffAssignment; mandate: StaffMandate }
  /** As in the offer. */
  ask?: number
  /** What the pay is multiplied by, because somebody bargained. Missing: 1. */
  deal?: number
  /** By how much the client asks for less, because somebody looks after them. 0.2 = 20% less. Missing: 0. */
  patience?: number
  /** The client manager who bargained. */
  managerId?: string
  /** They also picked the trader, and not the player. */
  isTheirPick?: true
}

export interface ClientResult {
  tick: number
  name: string
  staffName: string
  money: number
  gain: number
  /** 0 if the client was not happy. */
  pay: number
  /** No pay, but also no hard feelings: the market fell, and the trader lost less. */
  isThanked?: true
}

export interface ClientsState {
  /** Own random numbers, apart from those of the market. */
  rngState: number
  nextId: number
  nextArrivalTick: number
  offers: ClientOffer[]
  jobs: ClientJob[]
  /** Lifetime totals. */
  served: number
  disappointed: number
  earned: number
  bestGain: number
  /** Newest first, up to `CLIENT_RESULTS_KEPT`. */
  results: ClientResult[]
}

/** What investors were told at the end of a quarter. */
export interface FundReport {
  tick: number
  /** Change of a unit in that quarter, after wages and fees. 0.05 = +5%. */
  gain: number
  /** The same for the index fund. */
  marketGain: number
  fees: number
  /** New money, and money asked back. */
  joined: number
  left: number
}

/**
 * Money that investors entrusted to the player. They own units of the fund, so its
 * results do not depend on who joins or leaves. What a unit is worth is derived.
 */
export interface FundState {
  openedTick: number
  /** All units, including those of investors who are leaving. */
  units: number
  /** Asked back, and not paid out yet. */
  unitsLeaving: number
  /** The best value of a unit so far. Only gains above it cost a performance fee. */
  highestUnitPrice: number
  /** Fees that the firm has earned and the fund has not paid yet. */
  feesOwed: number
  /** Lifetime total paid to the firm. */
  feesPaid: number
  /** Where the running quarter started. */
  quarter: { startTick: number; unitPrice: number; marketPrice: number }
  /** Newest first, up to `FUND_REPORTS_KEPT`. */
  reports: FundReport[]
}
