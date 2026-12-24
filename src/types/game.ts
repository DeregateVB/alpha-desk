import type { WorldId } from '../data/tabs'
import type { LeaningId, Leanings } from '../engine/decision'
/** Core domain types. Pure types only: no values, no logic. */

export type AssetId = string
export type AssetKind = 'stock' | 'etf'
export type GameSpeed = 0 | 1 | 2 | 5

export interface Constituent {
  assetId: AssetId
  /** Share of the index at base prices. Weights of one ETF must sum to 1. */
  weight: number
}

interface AssetBase {
  id: AssetId
  ticker: string
  name: string
  sector: string
  spriteId: string
  /**
   * The long-run price of a stock while its business is as in the registry, and
   * the starting level of an ETF. Price limits are relative to it.
   */
  basePrice: number
  /** Annual fund fee, taken out of the dividend yield. 0 for stocks. */
  expenseRatioAnnual: number
  dividendYieldAnnual: number
  payoutIntervalTicks: number
}

/** A business on day one. */
export interface CompanyProfile {
  /** What it makes. Its recipe says what its costs are spent on. */
  productId: GoodId
  revenueAnnual: number
  /** Profit as a share of revenue. Must be above 0 here, but can fall below later. */
  netMargin: number
}

export interface ListedCompanyProfile extends CompanyProfile {
  sharesOutstanding: number
}

/** Static registry entry. Runtime values live in `AssetState` and `CompanyState`. */
export interface StockDefinition extends AssetBase {
  kind: 'stock'
  /** Part of all shares that can be traded. Missing: all of them. */
  floatShare?: number
  /** Starting price of a new game. */
  price: number
  /** Total annualised volatility, e.g. 0.3 = 30%, including market and sector. */
  volatility: number
  /** How strongly it moves with the whole market. 1 = just like it. */
  beta: number
  company: ListedCompanyProfile
}

/**
 * A stock described the way people talk about it. `listStock` works out the rest.
 * The stock list is written this way, and saves keep new stocks like this too.
 */
export interface StockListing {
  id: string
  ticker: string
  name: string
  /** From `SECTORS`. */
  sector: string
  /** What the company makes, from `GOODS`. Its costs follow from the recipe. */
  product: GoodId
  /** The long-run price. */
  basePrice: number
  /** Starting price, if it starts out cheap or expensive. */
  price?: number
  /** At the base price, in billions of dollars. */
  marketCapBn: number
  /** At the base price. */
  priceEarnings: number
  netMargin: number
  /** See `StockDefinition`. */
  volatility: number
  beta: number
  dividendYield: number
  floatShare?: number
}

/** How the stock market differs from the registry it started with. */
export interface ListingsState {
  /** Companies that went public during the game. */
  added: StockListing[]
  /** Stocks that are gone, with what old news and logs still show. */
  removed: Record<AssetId, { ticker: string; name: string }>
  /** Funds that hold other stocks by now than at the start, with everything they hold since. */
  funds: Record<AssetId, Constituent[]>
}

/** Static registry entry. Its price and swings come from its constituents. */
export interface EtfDefinition extends AssetBase {
  kind: 'etf'
  constituents: readonly Constituent[]
  /** The price moves against the constituents. */
  inverse?: boolean
  /** What it holds follows from this. Missing: always the same stocks. */
  rule?: FundRule
}

/** Which stocks a fund holds. Everything that is given has to fit. */
export interface FundRule {
  sector?: string
  /** 0.03 = stocks that pay at least 3% a year. */
  minYield?: number
  /** Only so many of the largest or smallest companies among them. */
  largest?: number
  smallest?: number
}

/** A fund with a rule. `listFund` works out the rest. */
export interface FundListing {
  id: AssetId
  ticker: string
  name: string
  /** An industry, or a kind of fund. */
  sector: string
  spriteId: string
  /** Taken from its dividends, per year. */
  expenseRatio: number
  rule: FundRule
}

export type AssetDefinition = StockDefinition | EtfDefinition

/** Static registry entry: stocks of one sector move together. */
export interface SectorDefinition {
  /** Also the name on screen, and what `sector` of a stock refers to. */
  id: string
  /** Annualised volatility of the moves that all its stocks share. */
  volatility: number
  /** Logo of its stocks while they have no image. See `SpriteFallback`. */
  color: string
  iconPath: string
}

// ---------------------------------------------------------------------------
// Goods and companies
// ---------------------------------------------------------------------------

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
}

/**
 * Any company: the player's own, a subsidiary, a supplier or a rival. They all
 * work the same. How much detail one has depends only on what is filled in, and
 * whatever is missing runs normally. Its figures are in `engine/company.ts`.
 */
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
  /** Costs per year that do not depend on sales. Missing: they are part of the margin. */
  fixedCostsAnnual?: number
  /** Sites and lines in detail. Missing: it always has enough of them. */
  factory?: FactoryState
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

// ---------------------------------------------------------------------------
// The small beginning of the player's company
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Brands
// ---------------------------------------------------------------------------

/** The brand of a company that sells to people, or the reputation of a supplier. */
export interface BrandState {
  /** From 1 to 100. */
  level: number
  /** Average level of those who make the same. Worked out once a day. */
  usual: number
  /** Marketing, as a share of what is usual for its size. */
  effort: number
}

// ---------------------------------------------------------------------------
// Raw materials
// ---------------------------------------------------------------------------

/** Static registry entry: a place that a raw material comes from. */
export interface MineType {
  id: string
  name: string
  description: string
  goodId: GoodId
  permitFee: number
  permitDays: number
  cost: number
  revenueAnnual: number
  netMargin: number
  /** Until it is empty. Null: never. */
  years: number | null
}

export interface MineState {
  typeId: MineType['id']
  /** What can still be sold, in dollars at normal prices. Null: it never runs out. */
  left: number | null
}

export interface MineClaim {
  id: number
  typeId: MineType['id']
  permitTick: number
}

export interface SupplyContract {
  goodId: GoodId
  supplierId: CompanyId
  /** Per year, in dollars at the normal price. It has to be taken, needed or not. */
  volumeAnnual: number
  /** 1 = the normal price of the good. */
  price: number
  endTick: number
}

// ---------------------------------------------------------------------------
// Subsidiaries
// ---------------------------------------------------------------------------

/** Someone who could run a subsidiary. */
export interface CeoCandidate extends FactoryManager {
  /** As for a `CompanyLeader`. */
  boldness: number
}

export type ManagementDuty = 'costs' | 'growth' | 'research'

/** A job below the CEO. See `src/data/management.ts`. */
export interface ManagementPost {
  id: string
  name: string
  description: string
  duty: ManagementDuty
}

export interface ManagementState {
  /** Their skill is copied to `leader` once a day, so everything else keeps reading that. */
  ceo: KeyPerson
  /** By the id of the job. The CEO does the rest on the side. */
  team: Record<ManagementPost['id'], KeyPerson>
  /** When the CEO thinks about the team again. */
  reviewTick: number
  /** Their own random numbers, so that no subsidiary ever changes the market. */
  rngState: number
  /** What the owner paid for each dollar of yearly profit. Missing if there was none. */
  paidMultiple?: number
  /** Missing: the owner never gave any. */
  extraMoney?: ExtraMoneyState
}

/** What the owner gives a subsidiary on top, and what became of it. */
export interface ExtraMoneyState {
  /** Of its sales per year. */
  share: number
  /** Not spent yet. */
  fund: number
  /** Money that was well spent on courses, less what was forgotten. */
  knowHow: number
  lastUse: { useId: string; amount: number } | null
}

/** At normal prices, apart from `swing`. */
export interface GroupIncome {
  /** Profits of the subsidiaries, less their losses. */
  profit: number
  /** What is saved by buying from them. Below 0 when they deliver badly. */
  supply: number
  /** What contracts for raw materials save. Below 0, because safety has a price. */
  contracts: number
  /** What today's prices of goods add to all of it. */
  swing: number
}

/** Bonuses for a subsidiary, from the skill trees of the people who run it. All are factors. */
export interface CompanyModifiers {
  /** Everything that making its products costs. */
  costMult: number
  growthMult: number
  researchPriceMult: number
  /** What its owner saves by buying from it. */
  supplyMult: number
  /** Skill of the people that the CEO finds, for the same wage. */
  teamSkillMult: number
  teamWageMult: number
}

// ---------------------------------------------------------------------------
// Factories
// ---------------------------------------------------------------------------

/** One product that a factory can make, and the line for it. */
export interface ProductBranch {
  name: string
  description: string
  goodId: GoodId
  netMargin: number
  /** Sales per year at which no new customers are left for one company alone. */
  marketAnnual: number
  line: {
    name: string
    cost: number
    /** What it makes in a year at normal pace, at normal prices. */
    revenueAnnual: number
    /** In square meters. */
    area: number
    /** At normal pace. */
    upkeepAnnual: number
    buildDays: number
  }
}

/** Static registry entry: one kind of company that the player can found. */
export interface IndustryDefinition extends ProductBranch {
  id: string
  /** What it can make, if that is more than one product. Read it with `getBranches`. */
  branches?: readonly [ProductBranch, ...ProductBranch[]]
  /** What the bank lends on the first day. It is the company's only money. */
  foundingLoan: number
  /** Share of the output that is lost if nobody ever cleans. */
  dirtLoss: number
  /** How strict the authorities are. 2 = every permit takes twice as long. */
  permitTimeMult: number
}

/** Static registry entry: a size of site. */
export interface SiteTier {
  id: string
  name: string
  /** What the permit allows, in square meters. */
  area: number
  permitFee: number
  permitDays: number
  /** What the work on one section takes. See `construction.ts`. */
  sectionDays: number
  /** Normal price of building all of it in one order. */
  cost: number
  upkeepAnnual: number
}

/** Static registry entry: a way to build one order. See `src/data/construction.ts`. */
export interface CrewOption {
  /** The work takes this many times less. */
  crews: number
  priceMult: number
}

/** Static registry entry: something that a site can have once. */
export interface SiteUpgrade {
  id: string
  name: string
  description: string
  /** Space it takes, as a share of the site. Below 0 it makes room. */
  areaShare: number
  /** Price and upkeep, as shares of what the site itself costs. */
  costShare: number
  upkeepShare: number
  /** For the lines on the site and the people at them. */
  effects: {
    /** Added to the mood, which runs from 0 to 1. */
    mood?: number
    /** Cleaners it takes. */
    dirtMult?: number
    lineUpkeepMult?: number
  }
}

/** Counts up from the application for a permit to a site that is in use. */
export interface FactorySite {
  /** Unique within the factory. */
  id: number
  tierId: SiteTier['id']
  /** Where it stands. At home if it is missing. */
  regionId?: RegionDefinition['id']
  /** What all its lines make. Missing: the first product of the industry. */
  productId?: GoodId
  /** `applied`: waits for the permit. `permitted`: can be built. `building`: nothing is finished yet. */
  status: 'applied' | 'permitted' | 'building' | 'open'
  /** When the permit arrives. */
  permitTick: number
  /** What is built, in square meters. Missing: all that the permit allows. */
  area?: number
  /** When each section that has been ordered is finished, the first one first. */
  sections?: number[]
  /** Finished lines. */
  lines: number
  /** Lines that its people run well in any case, because the plant had them before that mattered. */
  usedTo?: number
  /** When each line that is being built is finished. */
  building: number[]
  upgrades: SiteUpgrade['id'][]
  team: PlantTeam
}

/** Static registry entry: a place for plants. See `src/data/regions.ts`. */
export interface RegionDefinition {
  id: string
  name: string
  description: string
  /** Of the land, the building and what is added to it. */
  siteCostMult: number
  permitTimeMult: number
  /** For every plant there. */
  modifiers: Partial<FactoryModifiers>
}

/** Someone who can lead a region. */
export interface LeaderGrade extends PersonGrade {
  /** Character of people from older saves. */
  leanings: Leanings
}

/** What a leader left behind in a region, or is doing there. */
export interface RegionState {
  leader: KeyPerson | null
  /** When they look at the teams next. */
  reviewTick: number
  /** Their own luck. Null until the first decision. */
  rngState: number | null
  /** Most of the company's cash that the leader may spend on lines or buildings at once. At home it is the manager of the main plant. */
  spending: number
}

/** The people who work at one plant. Jobs for the whole company are in `FactoryState`. */
export interface PlantTeam {
  /** Null: the leader of the region or someone from the main plant looks after it. */
  manager: KeyPerson | null
  /** Who has which job, by the id of the job. The manager does the rest on the side. */
  keyPeople: Record<KeyPost['id'], KeyPerson>
}

/** Runs the departments of a factory. */
/** One step of how good people for a job are. Someone of it is made up in each game. */
export type PersonGrade = Pick<FactoryManager, 'id' | 'skill' | 'salaryAnnual'>

export interface FactoryManager {
  id: string
  name: string
  /** From `MIN_SKILL` to `MAX_SKILL`. */
  skill: number
  salaryAnnual: number
  /** Ids of what they were born with. Missing: it follows from their id. */
  traits?: readonly string[]
  /** Missing: it follows from their id. Null: no limit, as for people from older saves. */
  potential?: StaffPotential | null
}

/** Something that the player can ask people for. See `src/data/wishes.ts`. */
export interface WishDefinition {
  id: string
  name: string
  description: string
  leanings: Leanings
}

/** What someone thinks of the player. Their character is not saved, because it never changes. */
export interface Mind {
  /** What the player asked for last. Null: they have a free hand. */
  wishId: WishDefinition['id'] | null
  /** From 0 to 1. */
  trust: number
}

/** Someone who runs a factory or has a job in it, with what they learned there. */
export interface KeyPerson extends FactoryManager, Learner {
  xp: number
  /** Ids of all personal items they have earned. Those in use are also in `perks`. */
  items: string[]
  /** How often each feat has been counted. */
  feats: Partial<Record<FeatId, number>>
  /** Only people whom the player can ask for something. */
  mind?: Mind
}

/** Work in a factory that takes skill: leading the workers, or a department. */
export type FactoryDuty = 'leadership' | DepartmentId

/** A job that the player can give to one person. See `src/data/keyPeople.ts`. */
export interface KeyPost {
  id: string
  name: string
  description: string
  /** `plant`: every plant can have one. `company`: one person does it for all plants. */
  scope: 'plant' | 'company'
  duties: readonly FactoryDuty[]
}

/** Static registry entry: a kind of contract with the shipping partner. */
export interface FreightOffer {
  id: string
  name: string
  /** Market days until it ends. */
  days: number
  /** Share of the price of transport on the day it is signed. */
  price: number
}

/** Trucks that are paid until the end, whether they are needed or not. */
export interface FreightContract {
  trucks: number
  /** Price per truck. 1 = the normal price of transport. */
  rate: number
  endTick: number
}

/** Trucks that a factory bought. Those that it does not need any more wear out, so there can be a part of one. */
export interface Fleet {
  trucks: number
  /** Share of the trucks needed that the officer may cover with own ones. The owner decides. */
  limit: number
}

export interface FactoryState {
  industryId: IndustryDefinition['id']
  sites: FactorySite[]
  /**
   * Who has the jobs for the whole company, by the id of the job. The manager of the main
   * plant does the rest on the side.
   */
  keyPeople: Record<KeyPost['id'], KeyPerson>
  /** Regions that have or had a leader, by their id. */
  regions: Record<RegionDefinition['id'], RegionState>
  /** Owed to the bank. */
  loan: number
  /** How much the workers like it here, from 0 to 1. */
  mood: number
  /** From 0 to 1. */
  cleanliness: number
  cleaners: number
  /** Part of a person who will quit, saved up from day to day. */
  leaving: number
  /** Running contracts with the shipping partner. */
  freight: FreightContract[]
  fleet: Fleet
  /** How fast the lines run. 1 = normal. Whoever runs production sets it. */
  pace: number
  bigOrders: BigOrdersState
  talents: TalentsState
}

/** A worker who could do a job in the team. */
export interface Talent extends FactoryManager {
  /** The job they are made for, by its id. */
  slot: string
  /** Name of who found them. */
  foundBy: string
}

export interface TalentsState {
  /** Own random numbers. Null until they are needed. */
  rngState: number | null
  /** Newest first. */
  people: Talent[]
}

/** A lot of goods for one customer, by a fixed date. Amounts are in dollars at normal prices. */
export interface BigOrder {
  /** The plant that makes it. One at a time. */
  siteId: number
  /** Name of the customer. */
  customer: string
  /** Who agreed on it. Their name, because people leave. */
  managerName: string
  amount: number
  made: number
  /** The part of it that extra shifts made. */
  byShift: number
  /** What is left of the price after the usual costs. */
  profitShare: number
  dueTick: number
  hasShift: boolean
  /** Who ran the last extra shift for it. */
  shiftLeader: { id: string; name: string } | null
}

export interface BigOrderResult {
  tick: number
  siteId: number
  customer: string
  managerName: string
  isInTime: boolean
  profit: number
  parts: Contribution[]
}

export interface BigOrdersState {
  /** Own random numbers. Null until they are needed. */
  rngState: number | null
  running: BigOrder[]
  /** Newest first. */
  done: BigOrderResult[]
}

export interface AssetState {
  price: number
  /** Sampled prices, oldest first, for sparkline and % change. */
  history: number[]
  /** What moved the price lately, as log moves by cause. Older moves fade out. */
  moves: Record<string, number>
}

/** What a company said in its last report. Investors know no more than this. */
export interface CompanyReport {
  tick: number
  revenueAnnual: number
  /** Lasting profit at normal prices of goods, which everyone can look up. */
  profitAnnual: number
  /** Yearly growth of the revenue since the report before, as a log. 0.1 = about 10%. */
  growthAnnual: number
}

export interface Holding {
  /** Can be fractional, because dividends buy fractions. */
  shares: number
  /** Total cash paid for the shares still held, fees included. */
  costBasis: number
}

/** Lifetime totals of one account. */
export interface AccountStats {
  totalDividends: number
  totalFees: number
  realizedPnl: number
}

export type AccountId = string

/**
 * A separate pot of money: the trading firm, the hedge fund or the factory
 * company. Each has its own cash, shares, dividends and debts. The only money that
 * goes from one to another is what a hedge fund owes the firm in fees.
 */
/** Cash that traders and rules may not invest. See `reserve.ts`. */
export interface CashReserve {
  /** `percent` is of cash and the open trades of traders, as a whole percent. */
  unit: 'percent' | 'money'
  size: number
}

/** What a goal is about, such as a site and a number of lines. Its kind says what each one means. */
export type GoalArg = string | number

/** Something that the player saves for. */
export interface SavingsGoal {
  id: number
  /** One of `GOAL_KINDS`. */
  kind: string
  args: readonly GoalArg[]
  /** Bought as soon as the money for it is there. */
  isAutomatic: boolean
}

export interface SavingsPlan {
  /** The first one gets its money first. */
  goals: SavingsGoal[]
}

export interface AccountState {
  id: AccountId
  name: string
  cash: number
  reserve: CashReserve
  holdings: Record<AssetId, Holding>
  /** Dividends earned per asset since its last payout. */
  accruedDividends: Record<AssetId, number>
  /** Dividends buy more of the same shares instead of being paid as cash. */
  reinvestsDividends: boolean
  /** Dividends paid out as cash that no sweep rule has invested yet. */
  sweepableDividends: number
  upkeep: UpkeepState
  stats: AccountStats
}

/** The trading firm always exists. */
export interface Accounts {
  firm: AccountState
  [id: AccountId]: AccountState
}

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
  /** What the player saves for, by account. */
  savings: Record<AccountId, SavingsPlan>
  staff: StaffMember[]
  recruits: RecruitsState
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
  /** Who helped whom so far. */
  influence: InfluenceLink[]
  /** What the perks of people did in real decisions. */
  proof: ProofState
  /** What each person of the firm brought. See `staffReports.ts`. */
  staffReports: StaffReportsState
  /** What traders learned from trades that were a mistake. */
  mistakes: MistakesState
  /** How far the trading firm has come. */
  firmPath: FirmPathState
  /** People who give the firm money to invest for a while. */
  clients: ClientsState
  /** The player's company before it has a factory. Null before the start and after the first hall. */
  startup: StartupState | null
  /** What analysts found among companies that nobody knows. */
  focus: FocusState
  knowledge: KnowledgeState
  scouting: ScoutingState
  insight: InsightState
  /** Parts of companies without a stock. */
  stakes: Stake[]
  risk: RiskState
  office: OfficeState
  macro: MacroState
  events: EventsState
  eventChoices: EventChoicesState
  tips: TipsState
  moments: MomentsState
  journal: JournalEntry[]
  automation: AutomationState
  /** The report for a player who comes back. */
  briefing: BriefingState
  /** Worlds whose road the player does not want to see. See `road.ts`. */
  hiddenRoads: readonly string[]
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
  dividendYieldMult: number
  traderXpMult: number
  analystXpMult: number
  burnoutRateMult: number
  /** Added to the morale that people at work settle at. */
  moraleOffset: number
  macroLeadTimeTicks: number
  automationTickSpeedMult: number
}

// ---------------------------------------------------------------------------
// Market regimes
// ---------------------------------------------------------------------------

/** Static registry entry: a mood of the whole market. */
export interface MarketRegime {
  id: string
  name: string
  description: string
  /** Which way stocks lean. */
  tone: 'up' | 'down'
  /** The regime that follows. */
  nextId: string
  /** Added to the yearly log return of every stock. */
  driftAnnual: number
  volatilityMult: number
  /** What all companies can sell, compared with normal. A little above 1 on average, because some always have trouble. */
  demandMult: number
  /** Length in market days, drawn evenly between the two. */
  minDays: number
  maxDays: number
}

export interface MacroState {
  regimeId: string
  startedTick: number
  /** When the next regime starts. The UI may only show it as a forecast. */
  shiftTick: number
}

// ---------------------------------------------------------------------------
// Events and journal
// ---------------------------------------------------------------------------

/** What an event hits. */
export type EventTarget =
  | { reach: 'market' }
  | { reach: 'sector'; sector: string }
  | { reach: 'company'; assetId: AssetId }

/** Every number is at strength 1. */
export interface EventEffect {
  /** Defaults to what the event itself hits. */
  on?: EventTarget
  /** Total push on the price over the whole event. -0.2 = about 20% down. */
  priceMove?: number
  volatilityMult?: number
  /** Changes the business for good: what it can sell, and what it keeps of that. */
  revenueMult?: number
  marginMult?: number
  /** Changes how well liked a company is. It comes back over time. */
  brandMult?: number
  /** Pushes prices of goods while the event lasts, whatever it hits. 1.2 = 20% up. */
  goodPrices?: Readonly<Record<GoodId, number>>
  /** Brings buyers of goods with a market of their own, or takes them. Makers follow over time. */
  goodBuyers?: Readonly<Record<GoodId, number>>
}

/** Static registry entry: something that can happen. */
export interface GameEventDefinition {
  id: string
  name: string
  description: string
  /** The sector or company is drawn at random. */
  reach: EventTarget['reach']
  /** Limits the draw to these sectors, or to companies in them. */
  sectors?: readonly string[]
  /** How often it happens on average. 0 = only when something starts it. */
  timesPerYear: number
  durationDays: number
  effects: readonly EventEffect[]
  /**
   * How the story may go on when it ends, on the same target. At most one happens,
   * and nothing if the chances add up to less than 1.
   */
  followUps?: readonly { eventId: string; chance: number }[]
}

export interface ActiveEvent {
  /** Counts up over the whole game. */
  id: number
  eventId: string
  target: EventTarget
  strength: number
  startedTick: number
  endTick: number
}

/** What an event means for the player, whatever it is called. */
export type EventSituation = 'marketUp' | 'marketDown' | 'demandUp' | 'demandDown'

/** What a decision of the player does. Everything is as usual where it says nothing. */
export interface ChoiceEffects {
  // While the event lasts, for the trading firm.
  modifiers?: Partial<GameModifiers>
  // While the event lasts, for the company.
  /** Raises prices, as a share of the profit margin. Below 0 lowers them. */
  priceShare?: number
  // At once.
  /** Costs such a share of all that the firm has. */
  worthShare?: number
  /** Out of so many people without a job, the best one looks for one at the firm. */
  recruitPicks?: number
  /** Costs such a share of a year's profit of the company. */
  profitShare?: number
  brandMult?: number
  demandMult?: number
}

export interface OpenEventChoice {
  eventId: string
  choiceId: string
  /** Null until the player answers. */
  optionId: string | null
  /** What came of it at once, such as who asks for a job. */
  note: string | null
  endTick: number
  /** What the answer has changed in the profit of the company so far. */
  brought: number
}

/** At most one question at a time in each world. */
export interface EventChoicesState {
  open: Partial<Record<WorldId, OpenEventChoice>>
  /** When the next question may come. */
  nextTick: Partial<Record<WorldId, number>>
}

/** An event that will happen. The world knows it, and people may hear of it. */
export interface UpcomingEvent {
  /** Stays the same when the event starts. */
  id: number
  eventId: string
  target: EventTarget
  strength: number
  startTick: number
}

export interface EventsState {
  upcoming: UpcomingEvent[]
  active: ActiveEvent[]
  nextId: number
}

export type JournalKind =
  | 'regimeStarted'
  | 'eventStarted'
  | 'eventEnded'
  | 'hired'
  | 'left'
  | 'starRecruit'
  | 'talentShown'
  | 'gemShown'
  | 'talentFound'
  | 'flawShown'
  | 'levelUp'
  | 'lineFound'
  | 'courseDone'
  | 'burnedOut'
  | 'officeMoved'
  | 'listed'
  | 'delisted'
  | 'bankrupt'
  | 'founded'
  | 'permitGranted'
  | 'siteBuilt'
  | 'report'
  | 'leaderChanged'
  | 'leaderHired'
  | 'leaderBuilt'
  | 'savedFor'
  | 'breakthrough'
  | 'fundOpened'
  | 'fundClosed'
  | 'gemFound'
  | 'stakeLost'
  | 'takenOver'
  | 'subsidiaryClosed'
  | 'falseRumour'
  | 'afk'
  | 'stageReached'
  | 'milestone'
  | 'clientPaid'
  | 'clientLeft'
  | 'clientThanked'
  | 'startupMoved'

/** What one analyst believes about a story, before or while it happens. */
export interface NewsTip {
  analystId: string
  /** The id of the event. Null for a rumour that is not true, which the player must not see. */
  storyId: number | null
  eventId: string
  target: EventTarget
  /** How strong they think it is. 1 = as strong as usual. */
  strength: number
  heardTick: number
  /** When a rumour falls apart. Only counts without a story. */
  dueTick: number
  /** Everyone knows of it by now. */
  isPublic: boolean
}

/** Special moments of people with enough experience. */
export interface MomentsState {
  /** Own random numbers, apart from those of the market. */
  rngState: number
}

export interface TipsState {
  /** Own random numbers, apart from those of the market. */
  rngState: number
  tips: NewsTip[]
  /** How often what someone heard early turned out true, by person id. */
  records: Record<string, TipRecord>
}

export interface TipRecord {
  right: number
  wrong: number
}

/** One notable moment. News, missions and diaries can all read these. */
export interface JournalEntry {
  tick: number
  kind: JournalKind
  /** Registry or person id of what it is about. */
  subjectId: string
  /** Its name at that time, because people leave. */
  label: string
  /** The sector or asset an event hit. Null for the whole market and the rest. */
  targetId: string | null
}

// ---------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------

export type StaffRole = 'trader' | 'analyst' | 'riskOfficer' | 'officeManager' | 'hrManager'
export type StaffSkill =
  | 'execution'
  | 'macroSense'
  | 'riskControl'
  | 'quant'
  | 'research'
  | 'macroModeling'
  | 'valuation'
  | 'quantResearch'
  | 'riskAnalysis'
  | 'composure'
  | 'organization'
  | 'empathy'
  | 'judgment'

/** Exactly the skills that the role lists, from `MIN_SKILL` to `MAX_SKILL`. */
export type StaffSkills = Partial<Record<StaffSkill, number>>

/** Static registry entry: a kind of job. */
export interface RoleDefinition {
  id: StaffRole
  /** Heading of the group on the staff tab. */
  plural: string
  skills: readonly StaffSkill[]
  /** Which skills decide the result on each scope. Weights sum to 1. */
  scopeWeights: Readonly<Record<AssignmentScope, StaffSkills>>
  /** The global bonus that speeds up this role's XP. Null if none does. */
  xpModifier: 'traderXpMult' | 'analystXpMult' | null
  /** Works on everything at once: has no assignment, and a second one adds next to nothing. */
  isPost?: boolean
}

/** What a person covers. `macro` is the whole portfolio. */
export type StaffAssignment =
  | { scope: 'macro' }
  | { scope: 'sector'; sector: string }
  | { scope: 'ticker'; assetId: AssetId }
export type AssignmentScope = StaffAssignment['scope']

/** Static registry entry: a type of person within a role. */
export interface StaffArchetype {
  id: string
  role: StaffRole
  name: string
  description: string
  spriteId: string
  /** Grows fastest on a level up. */
  primarySkill: StaffSkill
  /** Only for people in the registry. Recruits have worked somewhere before. */
  isFirstJob?: true
  /** Traders only: money that a good one handles well at level 1. Skill and level count on top. */
  bookLimit?: number
  /** What makes this type work in another way than the others. It counts like a perk that nobody can lose. */
  nature?: Pick<Perk, 'modifiers' | 'leanings' | 'ability'>
}

export interface StaffCandidate {
  /** Also the id of the person once hired. */
  id: string
  role: StaffRole
  archetypeId: string
  name: string
  skills: StaffSkills
  hireCost: number
  salaryPerMinute: number
  /** Leave it out for someone without a limit of their own. */
  potential?: StaffPotential | null
  /** Ids of what they were born with. */
  traits?: readonly string[]
}

/** Fixed when a person is created. Hidden: read it through `potential.ts`. */
export interface StaffPotential {
  /** No skill grows past this. */
  limit: number
  /** Where in the range that others guess the limit lies, 0 = low end, 1 = high end. */
  guessAt: number
}

/** Someone who looks for a job for a while. */
export interface Recruit {
  person: StaffCandidate
  leavesTick: number
}

export interface RecruitsState {
  /** Their own random numbers, apart from those of the market. */
  rngState: number
  /** Makes ids that are never used twice. */
  nextNumber: number
  nextArrivalTick: number
  pool: Recruit[]
}

/** Bonuses for one person only, produced by `getPersonModifiers(member)`. */
export interface PersonModifiers {
  outputMult: number
  xpMult: number
  burnoutRateMult: number
  salaryMult: number
  bookLimitMult: number
  /** Most of the budget that a trader puts into one asset. */
  positionShareMult: number
  /** How far a trader falls for hype. */
  temptationMult: number
  /** How much an analyst helps the traders who cover the same assets. */
  researchMult: number
  /** How much a risk officer worries about large and wild positions. */
  cautionMult: number
  /** How long nobody may buy again what a risk officer closed. */
  stopDaysMult: number
  /** What each cleaner gets done under an office manager. */
  cleaningMult: number
  /** What a trader loses by clumsy orders. */
  slipMult: number
  /** How long a trader studies something before the order. */
  lookMult: number
  /** How well an analyst hears and judges news. */
  newsMult: number
  /** How well an analyst judges unknown companies. */
  scoutMult: number
  /** How often special moments happen, once the level has opened them. */
  momentMult: number
  /** How much faster a student learns, once the level allows to teach. */
  teachingMult: number
  /** How much comes out when they talk to people. */
  insightMult: number
  /** Results on each scope. */
  macroFocusMult: number
  sectorFocusMult: number
  tickerFocusMult: number
}

/**
 * Static registry entry: anything that changes how one person works. A step in
 * a skill tree, a personal item and a trait are all perks.
 */
/** Bonuses for a factory, from the skill trees of the people who run it. All are factors. */
export interface FactoryModifiers {
  /** What each worker gets done. */
  workMult: number
  /** What each line can make. */
  lineOutputMult: number
  lineUpkeepMult: number
  siteUpkeepMult: number
  /** How much growth the factory can take. */
  growthMult: number
  wordOfMouthMult: number
  /** Time to build sites and lines. */
  buildTimeMult: number
  /** Skill of the manager in jobs that nobody has. */
  sideJobMult: number
  /** Wages of the manager and all key people. */
  keySalaryMult: number
  workerWageMult: number
  /** One-time costs of hiring and firing workers. */
  hireCostMult: number
  /** Share of new workers who are trained already. */
  trainedHiresMult: number
  coursePriceMult: number
  /** What everyone above the lowest tier gets done. */
  trainedOutputMult: number
  /** Trucks it takes for the same goods. */
  freightNeedMult: number
  /** What a new level of technology costs. */
  researchPriceMult: number
  /** The same on top, for levels that most others know already. */
  catchUpPriceMult: number
}

export interface Perk {
  id: string
  /** `type` is what everyone of an archetype has. */
  kind: 'skill' | 'line' | 'item' | 'trait' | 'type'
  name: string
  description: string
  modifiers: Partial<PersonModifiers>
  /** What it does for the whole firm while the person is at work. */
  firmModifiers?: Partial<GameModifiers>
  /** What it does for the factory that the person works in. */
  factoryModifiers?: Partial<FactoryModifiers>
  /** What it does for the subsidiary that the person helps to run. */
  companyModifiers?: Partial<CompanyModifiers>
  /** Something that others cannot do at all. See `src/data/abilities.ts`. */
  ability?: AbilityId
  /** What it draws the person to, whatever it is worth. */
  leanings?: Leanings
}

/** `src/data/abilities.ts` says what each one is. */
/** Work that belongs to a type of employee. See `src/data/staffTypes.ts`. */
export type StaffTaskId =
  | 'trade'
  | 'advise'
  | 'earlyNews'
  | 'scout'
  | 'limitRisk'
  | 'stopTrades'
  | 'checkOrders'
  | 'runOffice'
  | 'seatPeople'
  | 'meetPeople'
  | 'inviteRecruits'
  | 'meetWorkers'
  | 'bookTrucks'
  | 'nextLevel'
  | 'bigOrder'
  | 'extraShift'
  | 'findTalent'
  | 'fillJobs'
  | 'orderLines'
  | 'growHome'
  | VisitTaskId
  | 'pickTeam'
  | 'spendExtra'

/** What a head of a subsidiary can do for another company of the group. */
export type VisitTaskId = 'costTrick' | 'lendTeam' | 'shareKnowHow'

/** Static registry entry: something that a type of employee does. */
export interface StaffTask {
  name: string
  description: string
  /** What it has an effect on, so that every type is tied into the rest of the game. */
  feeds: string
  /** Nobody else can do it. Otherwise it is everyday work, which others may share or cover. */
  isSpecial?: boolean
  /** Whoever covers the empty job still does this too. To make it special for real, end that. */
  isCovered?: boolean
}

export type AbilityId = 'secondOrder' | 'onTheWire' | 'helpingHands' | 'overreaches'

/** From the usual to the rarest. `src/data/rarities.ts` says what each means. */
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythical'

/** From worst to best. `TRAIT_RARITIES` says what each means. */
export type TraitRarity = 'flaw' | Extract<Rarity, 'common' | 'rare' | 'legendary' | 'mythical'>

/** Static registry entry: something a person is born with. */
export interface Trait extends Perk {
  kind: 'trait'
  rarity: TraitRarity
  /** A person has at most one trait of each theme. */
  theme: string
  /** Who can have it. Everyone if it is missing. */
  roles?: readonly string[]
  /** Always hidden at first. Others only sometimes, by `hideChance`. */
  isSecret?: true
}

/** Something at work that is counted for each person. `FEATS` in `items.ts` says how. */
export type FeatId =
  | 'downturnDays'
  | 'burnouts'
  | 'level'
  | 'profit'
  | 'closedTrades'
  | 'bigWins'
  | 'bigLosses'
  | 'rightStories'
  | 'rightStops'
  | 'cleanDays'
  | 'deliveryDays'
  | 'cleanPlantDays'
  | 'moments'

/** Static registry entry: something a person gets for what they went through. */
export interface PersonalItem extends Perk {
  kind: 'item'
  rarity: Rarity
  /** There is only one in the world. Nobody else can earn it while its owner works for the player. */
  isUnique?: boolean
  /** Who can earn it: roles of the staff, or jobs in the factory. All staff if it is missing. */
  roles?: readonly string[]
  /** It is earned once this feat has been counted `goal` times. */
  feat: FeatId
  goal: number
}

/** One step of a skill tree. */
export interface SkillStep extends Perk {
  kind: 'skill'
  /** In skill points. */
  cost: number
  /** The last step of a branch. Plans leave it until all their ordinary steps are done. */
  isMastery?: boolean
  /** A person can learn only one of the steps in a row that have the same choice. */
  choice?: string
}

/** A direction in which a person can grow. */
export interface SkillBranch {
  id: string
  name: string
  /** What it is good for, and when. */
  description: string
  /** Learned in this order. */
  steps: readonly SkillStep[]
}

/** Static registry entry: a branch that some people find in themselves at work. */
export interface SkillLine extends SkillBranch {
  /** How seldom it is drawn, as for traits. */
  rarity: Exclude<TraitRarity, 'flaw'>
  /** Trees of the people who can have it. */
  roles: readonly string[]
}

/** Static registry entry: everything that people of one role can learn. */
export interface SkillTree {
  branches: readonly SkillBranch[]
}

/** Ids of branches, in the order they are learned. Empty: the player decides. */
export type SkillPlan = string[]

/** Anyone who can learn from a skill tree. */
export interface Learner {
  id: string
  /** Names the tree in `SKILL_TREES`: a staff role, or a job in a factory. */
  role: string
  level: number
  /** Ids of what they were born with. Never changes. */
  traits?: readonly string[]
  /** Ids of what they learned, and of whatever else they have. */
  perks: string[]
  skillPlan: SkillPlan
  /** Id of the skill line they have found in themselves. Null or missing until then. */
  line?: string | null
}

/** What the player lets a person do. A future limit, such as on risk, goes here. */
export interface StaffMandate {
  /** Traders only: share of the cash outside the reserve, plus their own trades, that they may invest. 0 to 1. */
  budgetShare: number
  /** Traders only: also invests more than they handle well, and gets worse at it. */
  stretch?: boolean
  /** Burnout at which they take a break by themselves. 0 to 1, and 1 means never. Missing: like everyone. */
  breakAt?: number
}

/** A course that somebody takes. */
export interface StudyState {
  courseId: string
  /** What they want to get better at. */
  skill: StaffSkill
  endsTick: number
}

/** Lifetime totals of one person. */
export interface StaffRecord {
  /** Result of closed trades before costs. For an analyst, their part of it. */
  grossAlpha: number
  /** Trading fees and slippage. Always 0 for analysts. */
  tradingCosts: number
  /**
   * For a trader, closed trades and how many of them made money. For a risk officer,
   * trades they stopped, and after how many of them the price was lower.
   */
  closedTrades: number
  goodTrades: number
  salary: number
}

/** A hired person. */
export interface StaffMember {
  id: string
  role: StaffRole
  /** Who employs them: pays the salary and gets what they earn. */
  accountId: AccountId
  archetypeId: string
  name: string
  skills: StaffSkills
  /** Null for people without a limit of their own, such as those from old saves. */
  potential: StaffPotential | null
  /** Ids of what they were born with. Never changes. */
  traits: readonly string[]
  /** Ids of the perks they got since then. */
  perks: string[]
  /** Ids of all personal items they have earned. Those in use are also in `perks`. */
  items: string[]
  /** How often each feat happened. */
  feats: Partial<Record<FeatId, number>>
  /** How they spend skill points on their own. */
  skillPlan: SkillPlan
  /** Id of the skill line they have found in themselves. Null until then. */
  line: string | null
  level: number
  xp: number
  /** The course they take now. */
  study?: StudyState
  /** Ids of the courses they are done with. */
  courses?: string[]
  /** The colleague they teach. */
  studentId: string | null
  /** Before their personal bonuses. `getSalary` has the wage they are paid. */
  salaryPerMinute: number
  /** 0 = miserable, 1 = delighted. */
  morale: number
  /** 0 = fresh, 1 = burned out. */
  burnout: number
  /** Sent to rest by the player, until the player calls them back. */
  resting: boolean
  /** Forced rest. Ends without the player once they have recovered. */
  burnedOut: boolean
  /** A break of their own. Ends by itself, much sooner than a burnout would. */
  onBreak?: boolean
  assignment: StaffAssignment
  mandate: StaffMandate
  record: StaffRecord
}

// ---------------------------------------------------------------------------
// The path of the trading firm
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Risk
// ---------------------------------------------------------------------------

/** An asset that a risk officer closed. Traders of the account may not buy it for a while. */
export interface TradeStop {
  accountId: AccountId
  assetId: AssetId
  officerId: string
  /** When it was closed, to see later whether that was right. */
  price: number
  endsTick: number
}

export interface RiskState {
  stops: TradeStop[]
  /** How many orders each officer has refused, by their id. */
  refused: Record<string, number>
}

// ---------------------------------------------------------------------------
// Trading desk
// ---------------------------------------------------------------------------

/**
 * Shares that a trader bought. They lie in the account like all others, and this
 * only says who may sell them. Without it they are simply the player's.
 */
export interface DeskPosition {
  traderId: string
  accountId: AccountId
  assetId: AssetId
  shares: number
  /** Cash paid, costs included. */
  costBasis: number
  /** Fee and slippage of the purchase. */
  costs: number
  openedTick: number
  /** Whose research helped to pick it, and their share of the result. */
  research: { analystId: string; share: number; effect?: HelpEffect } | null
  /** Why it was bought. Missing for trades from before this was noted. */
  thought?: TradeThought
}

/**
 * What a person had in mind when they decided on an order, and what was true at that moment.
 * All moves are over the time a trade usually takes, 0.05 = a rise of 5%.
 */
/** Goods that follow from each other, the first cause first, such as oil and then transport. */
export interface ThoughtChain {
  links: { goodId: GoodId; isDearer: boolean }[]
  /** Whether the company sells the last one. Otherwise it is in its costs. */
  isSold: boolean
}

export interface TradeThought {
  price: number
  /** What there was to see, by the id of a signal. */
  signals: Readonly<Record<string, number>>
  /** All signals together: what a perfect trader would have expected. */
  expected: number
  /** What they expected themselves. */
  believed: number
  /** The part of that which a trap made them believe, and which one. 0 without. */
  tempted: number
  trap: string | null
  /** What they took each signal for. One that never came to their mind is missing. */
  read?: Readonly<Record<string, number>>
  /** From 0 to 1: how much of it they really understood, and how much they thought they did. */
  knows?: number
  sure?: number
  /** What decided it if it was their nature and not what they expected. */
  nature?: LeaningId
  /** What they followed, if they thought of `chains`. */
  chain?: ThoughtChain
}

/**
 * What help did to a choice, with the same luck: they would not have noticed it alone, they
 * would have chosen something else, or they would have done the same.
 */
export type HelpEffect = 'found' | 'convinced' | 'agreed'

/** A way to have a part in what somebody else does. */
export type ContributionKind = 'pick' | 'timing' | 'extraShift'

/** The part of one person in something that somebody else did. */
export interface Contribution {
  kind: ContributionKind
  personId: string
  /** Their name at that time, because people leave. */
  personName: string
  /** Null if it was not written down. */
  effect: HelpEffect | null
  /** Their part in the result. Null while there is no result, or for help that is not paid for. */
  money: number | null
}

/** All that one person has done for another in one way. */
export interface InfluenceLink {
  kind: ContributionKind
  fromId: string
  toId: string
  times: number
  /** How often it would have gone another way without them. */
  decisive: number
  /** Their part in the results so far. */
  money: number
}

/** One order placed by a trader. Stays readable after they have left. */
export interface DeskTrade {
  tick: number
  traderId: string
  traderName: string
  assetId: AssetId
  actionType: 'buy' | 'sell'
  shares: number
  /** Cash paid or received, costs included. */
  total: number
  /** What spoke for it: a signal id, or one of the reasons in `desk.ts`. */
  reason: string
  /** Result after costs. Null for a purchase. */
  profit: number | null
  /** What a critical trade brought on top. Part of the profit. */
  critical?: number
  /** What a contact in the industry took off the price. Only for a purchase. */
  contact?: number
  /** Who helped, and what it did. */
  parts?: Contribution[]
  /** Missing if there was nothing to decide, such as a rule of the house, or if it was never noted. */
  thought?: TradeThought
  /** For a sale: why it was bought, and when. */
  opened?: TradeThought & { tick: number }
  /** For a sale: fees and slippage of the whole trade. */
  costs?: number
  /** For a sale: what helped or hurt most lately without anyone planning for it. */
  cause?: string
  /** For a sale: what they got wrong when they bought it, if it was no good idea. */
  mistake?: Mistake
}

export interface Mistake {
  /** A signal or a trap, see `MISTAKES`. */
  matter: string
  /** Whether they saw it themselves. */
  isLearned: boolean
}

/** What a trader thinks about before the next order. */
export interface DeskLook {
  /** Null when nothing looks good. */
  subject: { assetId: AssetId; action: 'buy' | 'sell' } | null
  /** They decide then. */
  untilTick: number
}

export interface DeskState {
  /** By trader. Whoever has none starts one on the next day. */
  looks: Readonly<Record<string, DeskLook>>
  positions: DeskPosition[]
  /** Newest first, up to `DESK_LOG_LENGTH`. */
  trades: DeskTrade[]
}

// ---------------------------------------------------------------------------
// Hidden gems
// ---------------------------------------------------------------------------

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

/** What one person has decided to work on. The assignment itself is on the person. */
export interface FocusPlan {
  /** What the player would like them to work on. Null: no wish. */
  wish: StaffAssignment | null
  sinceTick: number
  /** When they think about it again. */
  nextTick: number
  /** Id of the reason. Null if they never picked anything themselves. */
  reason: string | null
}

/** Days that each person has worked in an industry, by person id and industry. */
export type KnowledgeState = Record<string, Record<string, number>>

/** Something that went another way because of a perk. The words are in `src/data/proof.ts`. */
export type ProofId =
  | 'hypeAvoided' | 'panicAvoided' | 'rumourAvoided' | 'saleAvoided'
  | 'hypeFollowed' | 'panicked' | 'rumourBelieved' | 'soldEarly'

export interface ProofCount {
  times: number
  /** The tick of the last time, by asset. Only the latest ones. */
  recent: Record<string, number>
}

/** By person id and perk id. */
export type ProofState = Record<string, Record<string, Partial<Record<ProofId, ProofCount>>>>

/** One thing that somebody did, once its result is known. */
export interface WorkCall {
  assetId: AssetId
  /** Dollars that it brought or cost, or that it saved. */
  money: number
  tick: number
}

/** A trade that somebody kept the firm out of, until it shows whether they were right. */
export interface WaitingCall {
  personId: string
  accountId: AccountId
  assetId: AssetId
  /** -1 for a purchase that did not happen or a trade they closed, 1 for a sale that did not happen. */
  side: 1 | -1
  price: number
  amount: number
  /** What it saved on top, whatever the price does. */
  costs: number
  endsTick: number
}

/** What is counted about the work of one person of the firm. */
export interface WorkReport {
  /** Dollars that trades would have lost without them. Below 0 if they were wrong more often. */
  saved: number
  right: number
  wrong: number
  best: WorkCall | null
  worst: WorkCall | null
  /** Hidden sides of people that they found out about. */
  found: number
  /** Dollars of the last while. Older days count less and less. */
  recent: { brought: number; paid: number; days: number }
  /** Totals at the last look, to see what is new. */
  seen: { accountId: AccountId; brought: number; paid: number }
}

export interface StaffReportsState {
  waiting: WaitingCall[]
  /** By person. */
  people: Record<string, WorkReport>
  /** Who invited a recruit, by the id of the recruit. */
  invited: Record<string, string>
}

/** How often someone learned from each kind of mistake. By person id and `MISTAKES` id. */
export type MistakesState = Record<string, Record<string, number>>

export interface FocusState {
  /** Own random numbers, apart from those of the market. */
  rngState: number
  /** By person id. */
  plans: Record<string, FocusPlan>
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

export interface RescueState {
  owed: number
}

// ---------------------------------------------------------------------------
// Hedge fund
// ---------------------------------------------------------------------------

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

export interface UpkeepState {
  /** Costs that neither dividends nor cash could cover. Settled first. */
  unpaid: number
  /** Lifetime totals. */
  paidFromDividends: number
  paidFromCash: number
}

// ---------------------------------------------------------------------------
// Office and equipment
// ---------------------------------------------------------------------------

/** Static registry entry. */
export interface OfficeTier {
  id: string
  name: string
  description: string
  spriteId: string
  /** One-time price of moving in. */
  cost: number
  rentPerMinute: number
  staffSlots: number
  equipmentSlots: number
  modifiers?: Partial<GameModifiers>
}

export interface EquipmentLevel {
  /** Price of this level alone, on top of the levels before it. */
  cost: number
  /** Replaces the values of the level before it. */
  upkeepPerMinute: number
  modifiers: Partial<GameModifiers>
}

/** Static registry entry. What the player owns is in `OfficeState`. */
export interface EquipmentItem {
  id: string
  name: string
  description: string
  spriteId: string
  /** Office slots taken while installed, at every level. */
  slots: number
  /** Level 1 first. */
  levels: readonly [EquipmentLevel, ...EquipmentLevel[]]
}

export interface OwnedEquipment {
  itemId: string
  /** Starts at 1. */
  level: number
}

export interface OfficeState {
  tierId: string
  owned: OwnedEquipment[]
  /** Owned items in use. The others are in storage: no bonus, upkeep or slot. */
  installedIds: string[]
  housekeeping: HousekeepingState
  /** Who sits beside whom. Everyone has one neighbour at most. */
  seats: SeatPair[]
}

/** Belongs to `seating.ts`. */
export interface SeatPair {
  ids: readonly [string, string]
  sinceTick: number
}

/** Belongs to `insight.ts`. */
export interface InsightState {
  /** Days that the player knows each person for, by their id. */
  days: Readonly<Record<string, number>>
  /** The same for how far they can grow, which takes much longer. */
  watched: Readonly<Record<string, number>>
  /** What somebody last thought of what a person does not say, and of how far they can grow. */
  opinions: Readonly<Record<string, { by: string; worth: number; limit?: number }>>
  /** Own random numbers, so that talks never change the market. */
  rngState: number
}

/** Belongs to `housekeeping.ts`. */
export interface HousekeepingState {
  /** 0 = filthy, 1 = spotless. */
  cleanliness: number
  /** Workers as a number. Only an office manager hires them. */
  cleaners: number
  /** Own random numbers, so that cleaners never change the market. */
  rngState: number
}

/** Derived from `OfficeState`, never saved. */
export interface SlotUsage {
  used: number
  total: number
}

// ---------------------------------------------------------------------------
// Automation
// ---------------------------------------------------------------------------

export type RuleTriggerType = 'dip' | 'profit' | 'loss' | 'regime' | 'dividends'
export type RuleActionType = 'buy' | 'sell'
/** `percent` is of cash when buying, and of the position when selling. */
export type RuleSizingMode = 'percent' | 'amount' | 'shares' | 'dividends'

/** One asset, or the best match in a sector. */
/** A trader stands for what they look after, whatever it is. */
export type RuleTarget = StaffAssignment | { scope: 'trader'; traderId: string }

/** What the player decides about a rule. */
export interface RuleSettings {
  triggerType: RuleTriggerType
  /** What the rule watches and trades. */
  target: RuleTarget
  /** In the unit of the trigger: whole percents, dollars or market days. */
  threshold: number
  /** Regime rules only: the regime to act on. */
  regimeId: string | null
  actionType: RuleActionType
  sizingMode: RuleSizingMode
  /** In the unit of the sizing mode. `dividends` ignores it. */
  size: number
  cooldownTicks: number
}

export interface AutomationRule extends RuleSettings {
  id: string
  /** Whose cash and shares the rule trades with. */
  accountId: AccountId
  enabled: boolean
  /** 1 runs first. Always the position in the list, plus 1. */
  priority: number
  lastTriggeredTick: number | null
  /** Start of the regime that a regime rule last acted on. */
  lastRegimeTick: number | null
  /** Orders placed so far. */
  runs: number
}

/** One order placed by a rule. Stays readable after the rule is deleted. */
export interface AutomationLogEntry {
  /** Whose trade a rule closed. Missing for shares that nobody looked after. */
  traderName?: string
  tick: number
  ruleId: string
  triggerType: RuleTriggerType
  actionType: RuleActionType
  assetId: AssetId
  shares: number
  /** Cash paid or received, costs included. */
  total: number
  /** Fee and slippage. */
  costs: number
  /** Placed ahead of a regime shift. */
  early: boolean
}

export interface AutomationState {
  rules: AutomationRule[]
  /** Newest first, up to `AUTOMATION_LOG_LENGTH`. */
  log: AutomationLogEntry[]
  /** Counts up to the next check of all rules. */
  checkProgress: number
}
