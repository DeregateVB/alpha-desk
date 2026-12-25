import type { Leanings } from '../engine/decision'
import type { DepartmentId, GoodId } from './company'
import type { Contribution } from './desk'
import type { FeatId, Learner } from './perks'
import type { StaffPotential } from './staff'

/** The factories of a company and the people who run them. */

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

/** What a head of a subsidiary can do for another company of the group. */
export type VisitTaskId = 'costTrick' | 'lendTeam' | 'shareKnowHow'
