import type { CompanyId, GoodId } from './company'
import type { FactoryManager, KeyPerson } from './factory'

/** Subsidiaries and raw materials. */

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
