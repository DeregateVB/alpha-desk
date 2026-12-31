import type { BossTeam } from './bosses'
import type { FactoryState, VisitTaskId } from './factory'
import type { GroupIncome, ManagementState, MineClaim, MineState, SupplyContract } from './subsidiaries'

/** Goods and companies, brands included. */

export type GoodId = string

/** One line of a recipe. */
export interface RecipeInput {
  goodId: GoodId
  /** Share of all costs that is spent on it. */
  share: number
  /** The quality of the product depends on the quality of this. */
  key?: boolean
}

/** Static registry entry: something companies make, together with its recipe. */
export interface GoodDefinition {
  id: GoodId
  name: string
  /** Where a company that mainly makes this is listed. None: nobody can. */
  sector?: string
  /** The shares may sum to less than 1. The rest never changes its price. */
  inputs: readonly RecipeInput[]
  /** Share of a cost change that ends up in the price. Below 1, or chains never fade. */
  passOn: number
  /** How slowly the price follows its costs and events. */
  delayDays: number
  /** Annualised volatility of its own moves. 0 = moves only for a reason. */
  volatility: number
  /** Comes from the ground, so everything in its chain counts as a buyer. */
  raw?: true
  /** People buy it, so its makers have a brand. Everyone else is a supplier with a reputation. */
  endProduct?: true
  /** Its makers only compete with each other. Missing: with everyone in the sector. */
  market?: ProductMarket
}

/** What makes customers prefer a company. See `STRENGTH_SOURCES` in `engine/growth.ts`. */
export type StrengthId = 'quality' | 'leader' | 'sales' | 'trust' | 'brand' | 'stock'

/** Static registry entry: the buyers of one good, and what they are like. */
export interface ProductMarket {
  /** Who buys it, as in "Players". */
  buyers: string
  /** How much each strength counts here. 2 = twice as much as usual. Missing: 1. */
  wins: Partial<Record<StrengthId, number>>
  /** How much the price reacts when buyers or makers are short. 1 = usual. */
  swing: number
}

/** The market of one good. */
export interface GoodState {
  /** 1 = normal. */
  price: number
  /** Missing: nobody makes it, or every level is alike. */
  quality?: GoodQuality
  /** Only for a good with a market of its own. Kept up to date by `engine/productMarkets.ts`. */
  buyers?: GoodBuyers
}

/** How much buyers want compared with what is on sale. */
export interface GoodBuyers {
  /** What they would spend per year, in dollars. */
  annual: number
  /** As a log. Above 0 buyers wait, below 0 makers do. */
  shortage: number
}

/** Who makes and wants which level of a good. Kept up to date by `engine/qualityMarket.ts`. */
export interface GoodQuality {
  /** Average level of everything on sale. */
  usual: number
  /** Average profit margin of its makers. Only where they earn well can a shortage add much. */
  margin: number
  /** The best level that anyone ever made. */
  record: number
  /** How wanted each level is, from level 1. 1 = buyers wait for it, -1 = nobody takes it. */
  pressure: number[]
}

export type GoodsState = Record<GoodId, GoodState>

/** Also the asset id of its stock, if it has one. */
export type CompanyId = string

/** Something a company makes. */
export interface ProductLine {
  goodId: GoodId
  /** Share of the company's business. The lines of a company sum to 1. */
  share: number
  /** The level that comes out, from 1. Worked out once a day by `getLineQuality`. */
  quality: number
  /** The best level that the owner wants. Missing: as good as it can. */
  aim?: number
  /** The best level it knows how to make. */
  technology: number
  /** Fixed suppliers. Every other input is bought on the open market. */
  suppliers: Record<GoodId, CompanyId>
  /** Share of what customers want from the company. Missing: the same as `share`. */
  demandShare?: number
  /** What this product usually keeps of its sales. Missing: as much as the whole company. */
  netMargin?: number
}

/** Static registry entry. */
export interface WorkerTier {
  id: string
  name: string
  /** Both relative to someone newly hired. */
  output: number
  wage: number
  /** Price of the course that leads to this tier, per person. */
  courseCost: number
}

/** Head count per tier. */
export type Workforce = Record<WorkerTier['id'], number>

export type DepartmentId = 'hiring' | 'training' | 'production' | 'cleaning' | 'logistics' | 'research'

/** The owner sets the budget, an officer decides, and a resource does the work. */
export interface DepartmentState {
  /** Skill of the officer who leads it. Read it with `getOfficerSkill`. */
  skill: number
  /** Dollars per year, set by the owner. */
  budgetAnnual: number
  /** Budget that has not been spent yet. */
  fund: number
  /**
   * For a department whose budget follows the size of the company, instead of
   * `budgetAnnual`. 1 = what is usual, and that is already part of the normal costs.
   */
  effort?: number
}

/** Who runs a company, as long as nobody needs to know more about them. */
export interface CompanyLeader {
  /** 1 to 99. */
  skill: number
  /** 0 = never grows faster than the team can handle, 1 = takes every order. */
  boldness: number
  /** The first one is gone. Missing: whoever founded the company may still lead it. */
  isLater?: true
}

/** The story of a company. The words are in `src/data/origins.ts`. */
export interface CompanyOrigin {
  id: string
  founder: string
  /** The name of the other company in it, which may be gone by now. */
  other?: string
  tick: number
}

/** What has to be true in the world: a company of the industry that just closed, or a giant with the same product. */
export type OriginNeed = 'closed' | 'giant'

/** Static registry entry: one way in which a company can start. */
export interface OriginDefinition {
  id: string
  /** Follows a colon, so it starts small. */
  headline: string
  story: string
  /** What it says about the company, for the player. */
  clue: string
  /** How often it happens next to the others. */
  weight: number
  needs?: OriginNeed
  /** What it changes. `sales`, `fixedCosts` and `rarity` (of a large idea) are factors, and the rest is added. */
  starts: Partial<
    Record<'sales' | 'fixedCosts' | 'rarity' | 'skill' | 'boldness' | 'talent' | 'brand', number>
  >
}

/**
 * Any company: the player's own, a subsidiary, a supplier or a rival. They all
 * work the same. How much detail one has depends only on what is filled in, and
 * whatever is missing runs normally. Its figures are in `engine/company.ts`.
 */
/** One turning point of a company, as the news told it. */
export interface ChronicleEntry {
  kind: string
  label: string
  tick: number
}

export interface CompanyState {
  name: string
  /** Another company, `PLAYER_ID`, or null when it is independent. */
  ownerId: CompanyId | null
  /** The lasting business, at normal prices and with everything running well. */
  revenueAnnual: number
  netMargin: number
  /**
   * What customers would buy from it per year if it was as good as its rivals. Its
   * revenue follows, by `engine/growth.ts`.
   */
  demandAnnual: number
  /** Null: nobody special. It is as good as its rivals, and never overdoes it. */
  leader: CompanyLeader | null
  /** Trouble from changing faster than the team can handle. 0 = none, 1 = a lot. */
  strain: number
  /** How much customers rely on it. 1 = fully. It follows the strain with a delay. */
  trust: number
  lines: ProductLine[]
  /** Null: there are always just enough. */
  workers: Workforce | null
  departments: Partial<Record<DepartmentId, DepartmentState>>
  /** Market days with a loss. A good day takes one back. */
  lossDays: number
  /** How well known and liked it is. Missing: like most others. */
  brand?: BrandState
  /** How it came to be. Missing: nobody knows. */
  origin?: CompanyOrigin
  /** Its last turning points, the newest first. Missing: none since the start. */
  chronicle?: ChronicleEntry[]
  /** What its contracts with other companies do to it. Missing: it has none. */
  trade?: CompanyTrade
  /** Costs per year that do not depend on sales. Missing: they are part of the margin. */
  fixedCostsAnnual?: number
  /** Sites and lines in detail. Missing: it always has enough of them. */
  factory?: FactoryState
  /** The people who run a listed company. Missing: `leader` stands for all of them. */
  bosses?: BossTeam
  /** The people who run a subsidiary. Missing: `leader` stands for all of them. */
  management?: ManagementState
  /** What it gets from the companies it owns, per year. Worked out once a day. */
  groupIncome?: GroupIncome
  /** Missing: not a mine. */
  mine?: MineState
  /** Permits for mines that are not open yet. */
  claims?: MineClaim[]
  /** Raw materials at a fixed price. */
  contracts?: SupplyContract[]
  /**
   * Contracts get signed without the player when they cost at most this many percent of the normal
   * price. Null: never. Missing: `USUAL_CONTRACT_LIMIT`.
   */
  contractLimit?: number | null
  /** What contracts have saved so far, compared with the price of each day. Below 0 is a loss. */
  contractsSaved?: number
  /** Help from the heads of other companies in the group, the newest first. */
  visits?: GroupVisit[]
  /** What the player decided for as long as an event lasts. Only the main company has it. */
  eventAnswer?: { choiceId: string; optionId: string }
}

/** Someone from another company of the group who helps for a while. */
export interface GroupVisit {
  taskId: VisitTaskId
  personId: string
  name: string
  /** The company that they come from. */
  fromName: string
  untilTick: number
  /** What they change, as a share. */
  strength: number
  /** What it saved so far, in dollars. */
  saved: number
  isOver: boolean
}

/** The brand of a company that sells to people, or the reputation of a supplier. */
export interface BrandState {
  /** From 1 to 100. */
  level: number
  /** Average level of those who make the same. Worked out once a day. */
  usual: number
  /** Marketing, as a share of what is usual for its size. */
  effort: number
}

/**
 * A contract between two companies: one delivers a good to the other at a fixed price. Transport
 * is a good like any other. How well it goes is hidden, and shows in the results of both.
 */
export interface TradeContract {
  supplierId: CompanyId
  customerId: CompanyId
  goodId: GoodId
  /** Dollars per year at the normal price of the good. */
  volumeAnnual: number
  /** Agreed for the whole time. 1 = the normal price of the good. */
  price: number
  endTick: number
  /** Share of what was promised that arrives, from 0 to 1. */
  delivered: number
  /** Days of deliveries that are missing. When it is too much, the customer leaves. */
  owed: number
  /** The customer has left and looks for someone else until `endTick`. */
  isBroken?: true
}

/** The sum of all contracts of one company. Worked out once a day from `GameState.trade`. */
export interface CompanyTrade {
  /** Costs per year of late deliveries, its own and those of its suppliers, next to usual delays. Below 0 it saves money. They pass. */
  lateAnnual: number
  /** What fixed prices bring per year compared with the prices of today. */
  swing: number
}

/** Why a company does not deliver all that it promised. The words are in `TRADE_TROUBLES`. */
export type TradeTroubleId = 'strain' | 'money' | 'leader' | 'operations' | 'supplies'
