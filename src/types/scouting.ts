import type { AccountId } from './account'
import type { CompanyId } from './company'

/** Hidden gems, and parts of companies without a stock. */

/** A company in the background that an analyst tells the traders about. */
export interface Find {
  id: number
  companyId: CompanyId
  analystId: string
  /** Their name and skill at that time, because people leave and learn. */
  analystName: string
  skill: number
  /** Price of the whole company that the owners ask. */
  asked: number
  /** What the analyst expects it to be worth later, as a multiple of that price. */
  estimate: number
  /** Id of what convinced them, from `ARGUMENTS`. */
  argumentId: string
  foundTick: number
  /** The owners wait until then. */
  endTick: number
  /** Traders who looked at it and said no. */
  refused: { id: string; name: string }[]
}

export interface ScoutingState {
  /** Own random numbers, apart from those of the market. */
  rngState: number
  nextId: number
  /** Open ones, oldest first. */
  finds: Find[]
  /** When each analyst has something to say next, by person id. */
  searches: Record<string, number>
}

/** The trader who looks after a stake, and why they bought it. */
export interface StakeKeeper {
  id: string
  name: string
  /** What they expected it to be worth later, as a multiple of the price. Null if they took it over. */
  estimate: number | null
  /** What decided it, a `Reason` of `decision.ts`. Null if they took it over. */
  reason: string | null
  /** They would not have bought it without the analyst. */
  isConvinced: boolean
}

/** A part of a company without a stock. It turns into shares when the company goes public. */
export interface Stake {
  companyId: CompanyId
  /** Its name, for when the company is gone. */
  name: string
  accountId: AccountId
  /** Of the whole company. 0.05 = 5%. */
  share: number
  paid: number
  boughtTick: number
  /** Who found it. Null if nobody did. */
  foundBy: string | null
  /** Missing if it is a deal, or from before traders decided, until one takes it over. */
  keeper?: StakeKeeper
  /** What it was worth, oldest first. */
  history: number[]
}
