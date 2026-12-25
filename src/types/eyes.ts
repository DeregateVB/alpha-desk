import type { StaffSkill } from './staff'

/** Pictures from above that the firm buys, and where they are taken. */

/** Static registry entry: something to count from above. Its id is also the id of the signal that traders read. */
export interface EyeSource {
  id: string
  name: string
  description: string
  /** Whose business shows: companies that sell to people, or those that sell to other companies. */
  shows: 'endProduct' | 'supplies'
  /** The skill of a trader that reads these pictures. */
  skill: StaffSkill
  buyReason: string
  sellReason: string
  /** What the picture of one company looks like, from the best to the worst. */
  looks: readonly [string, string, string, string, string]
  /** What somebody learns from getting them wrong. */
  mistake: { name: string; lesson: string }
}

/** Static registry entry. All sources share the same levels. */
export interface EyeLevel {
  name: string
  description: string
  cost: number
  /** Industries that it can watch at the same time. */
  fields: number
  /** How many company reports further than everybody else traders can think with its pictures. */
  reports: number
  /** For each industry that it watches. */
  upkeepPerMinute: number
}

export interface EyeField {
  sector: string
  sinceTick: number
}

/** Trades in which a source spoke for buying, once they are over. */
export interface EyeRecord {
  trades: number
  good: number
  /** Its part in what they brought, in dollars. */
  money: number
  /** What the pictures have cost, without the price of buying the source. */
  paid: number
}

export interface OwnedEye {
  /** From 1. */
  level: number
  /** Empty if it looks nowhere, which costs nothing. */
  fields: EyeField[]
  record: EyeRecord
}

/** Belongs to `eyes.ts`. By the id of the source. */
export type EyesState = Record<string, OwnedEye>
