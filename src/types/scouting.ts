import type { AccountId } from './account'
import type { CompanyId } from './company'

/** Hidden gems, and parts of companies without a stock. */

/** A company in the background that an analyst wants to tell the player about. */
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
}

export interface ScoutingState {
  /** Own random numbers, apart from those of the market. */
  rngState: number
  nextId: number
  /** Open ones, oldest first. */
  finds: Find[]
  /** Companies that the player turned down. Nobody brings them again. */
  declined: CompanyId[]
  /** When each analyst has something to say next, by person id. */
  searches: Record<string, number>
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
  /** What it was worth, oldest first. */
  history: number[]
}
