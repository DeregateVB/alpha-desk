import type { AccountId } from './account'
import type { GoodId } from './company'
import type { IndustryDefinition } from './factory'
import type { StaffPotential } from './staff'

/** The small beginning of the player's company. */

/** Static registry entry: where the company works before it has a factory. */
export interface StartupPlace {
  id: string
  name: string
  description: string
  /** Paid once to move in. */
  cost: number
  rentPerMinute: number
  /** What one person can make here, compared with the garage. */
  output: number
  /** What all customers in reach would buy per minute once everyone knows the company. */
  customersPerMinute: number
  /** Share of those who do not know it yet that hear of it with each good order. */
  word: number
  /** What it costs to make room for each person, in order. Their number is the limit. */
  hands: readonly number[]
}

/** Static registry entry: something for the workbench, bought once. */
export interface StartupTool {
  id: string
  placeId: StartupPlace['id']
  name: string
  description: string
  cost: number
  speed?: number
  /** Added to the skill of everyone when it is about how good the work gets. */
  care?: number
  customers?: number
}

/** Static registry entry: whom the company works for. */
export interface StartupCustomer {
  id: string
  name: string
  description: string
  /** What they pay, compared with the usual price. */
  price: number
  /** How many of them there are, compared with the usual number. */
  customers: number
  /** How good the work has to be, on the scale of skills. */
  standard: number
  /** How much they talk about good work. */
  word: number
  from: readonly string[]
}

/** Static registry entry: what helpers of one kind have in common. */
export interface HelperType extends Omit<StartupHelper, 'name' | 'skill' | 'potential'> {
  /** The lowest and the highest that someone starts with. */
  skill: readonly [number, number]
}

/** Someone who helps for a share of what their orders bring. */
export interface StartupHelper {
  id: string
  name: string
  story: string
  skill: number
  speed: number
  /** Added to their skill when it is about how good the work gets. */
  care: number
  share: number
  /** How fast they learn. 1 = usual. */
  learning?: number
  /** Null: no limit, as for people from older saves. */
  potential: StaffPotential | null
}

export interface StartupOrder {
  customer: string
  item: string
  /** What the customer pays if it is good. */
  price: number
  /** Chance that it is good enough, from 0 to 1. */
  chance: number
  startTick: number
  /** The work is done and paid. */
  readyTick: number
  /** The next customer comes. */
  nextTick: number
  isPaid: boolean
}

export interface StartupPerson extends Omit<StartupHelper, 'story'> {
  order: StartupOrder | null
  /** Finished orders. */
  done: number
}

/** A finished order, for the list on the screen. */
export interface StartupResult {
  tick: number
  personName: string
  customer: string
  item: string
  isGood: boolean
  /** What was left for the company. */
  profit: number
}

export interface StartupState {
  /** Its account, which becomes the one of the company with the first hall. */
  accountId: AccountId
  name: string
  industryId: IndustryDefinition['id']
  productId: GoodId
  placeId: StartupPlace['id']
  customerId: StartupCustomer['id']
  toolIds: StartupTool['id'][]
  people: StartupPerson[]
  /** Share of all customers in reach who know the company, from 0 to 1. */
  known: number
  /** Own random numbers, apart from those of the market. */
  rngState: number
  /** Newest first. */
  results: StartupResult[]
}
