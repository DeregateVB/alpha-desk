import type { FloorPlan } from './rooms'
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
  /** Id of the office on the road whose step it shares. Missing for the road itself. */
  besideId?: string
  /** Only a large building has rooms that the player can plan. */
  plan?: FloorPlan
}

export interface EquipmentLevel {
  /** Price of this level alone, on top of the levels before it. */
  cost: number
  /** Replaces the values of the level before it. */
  upkeepPerMinute: number
  modifiers: Partial<GameModifiers>
}

/**
 * A direction that gear can take after its last common level. Only one of them at a time, and each
 * gives something up for what it is good at.
 */
export interface EquipmentKind {
  id: string
  name: string
  description: string
  /** They go on after the common ones, and state their full effect too. */
  levels: readonly [EquipmentLevel, ...EquipmentLevel[]]
}

/** Static registry entry. What the player owns is in `OfficeState`. */
export interface EquipmentItem {
  id: string
  name: string
  description: string
  spriteId: string
  /** An entry of `GEAR_THEMES`. */
  theme: string
  /** Office slots taken while installed, at every level. */
  slots: number
  /** Level 1 first. */
  levels: readonly [EquipmentLevel, ...EquipmentLevel[]]
  /** What it can become after that. */
  kinds?: readonly EquipmentKind[]
}

export interface OwnedEquipment {
  itemId: string
  /** Starts at 1, and goes on through the levels of the kind. */
  level: number
  /** Missing until the player picked a direction. */
  kindId?: string
}

export interface OfficeState {
  tierId: string
  owned: OwnedEquipment[]
  /** Owned items in use. The others are in storage: no bonus, upkeep or slot. */
  installedIds: string[]
  housekeeping: HousekeepingState
  /** Who sits beside whom. Everyone has one neighbour at most. */
  seats: SeatPair[]
  /** Missing while only the player buys gear. */
  shopping?: GearShopping
}

/** Belongs to `gearShopping.ts`. */
export interface GearShopping {
  /** Part of the free cash that one purchase may cost. */
  share: number
  /** An entry of `GEAR_WISHES`. */
  wishId: string
  last?: { itemId: string; level: number; tick: number }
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
