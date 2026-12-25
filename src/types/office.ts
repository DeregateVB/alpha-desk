import type { GameModifiers } from './state'

/** The office, its gear, its seats and how clean it is. */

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
