/** Core domain types. Pure types only: no values, no logic. */

export type AssetId = string
export type AssetKind = 'stock' | 'etf'
export type GameSpeed = 0 | 1 | 2 | 5

export interface Constituent {
  assetId: AssetId
  /** Share of the index at base prices. Weights of one ETF must sum to 1. */
  weight: number
}

/** Static registry entry. Runtime values live in `AssetState`. */
export interface AssetDefinition {
  id: AssetId
  ticker: string
  name: string
  kind: AssetKind
  sector: string
  spriteId: string
  /** Starting price of a new game. ETFs ignore it: their price is computed. */
  price: number
  /** Long-run anchor that prices revert toward. For an ETF, its index base. */
  basePrice: number
  /** Annualised volatility, e.g. 0.3 = 30%. ETFs inherit theirs, so use 0. */
  volatility: number
  /** ETFs only. */
  constituents?: readonly Constituent[]
  /** Annual fund fee, taken out of the dividend yield. 0 for stocks. */
  expenseRatioAnnual: number
  dividendYieldAnnual: number
  payoutIntervalTicks: number
  /** Initial DRIP setting. The player's choice lives in `AssetState`. */
  dripEnabled: boolean
}

export interface AssetState {
  price: number
  /** Sampled prices, oldest first, for sparkline and % change. */
  history: number[]
  dripEnabled: boolean
  /** Dividends earned since the last payout. */
  accruedDividend: number
}

export interface Holding {
  /** Can be fractional, because DRIP buys fractions. */
  shares: number
  /** Total cash paid for the shares still held, fees included. */
  costBasis: number
}

export interface GameStats {
  totalDividends: number
  totalFees: number
  realizedPnl: number
}

/**
 * The entire serialisable game. Must stay plain JSON.
 * New top-level slices start optional, or get a default in `createInitialState`.
 */
export interface GameState {
  saveVersion: number
  tick: number
  rngState: number
  speed: GameSpeed
  cash: number
  assets: Record<AssetId, AssetState>
  holdings: Record<AssetId, Holding>
  stats: GameStats

  // Future slices. Nothing reads or writes these yet.
  staff?: StaffMember[]
  automationRules?: AutomationRule[]
  office?: OfficeState
  equipment?: EquipmentItem[]
  prestige?: PrestigeState
}

/** Global multipliers and offsets, produced only by `getModifiers(state)`. */
export interface GameModifiers {
  slippageMult: number
  feeMult: number
  dividendYieldMult: number
  traderXpMult: number
  analystXpMult: number
  burnoutRateMult: number
  macroLeadTimeTicks: number
  automationTickSpeedMult: number
}

// ---------------------------------------------------------------------------
// Stubs for future systems
// ---------------------------------------------------------------------------

export type StaffRole = 'trader' | 'analyst'

export interface StaffArchetype {
  id: string
  role: StaffRole
  name: string
  description: string
  spriteId: string
  hireCost: number
  salaryPerMinute: number
  modifiers?: Partial<GameModifiers>
}

/** A hired person. */
export interface StaffMember {
  id: string
  archetypeId: string
  role: StaffRole
  name: string
  level: number
  xp: number
  /** 0 = fresh, 1 = burned out. */
  burnout: number
  assignedAssetId?: AssetId
}

export interface AutomationRule {
  id: string
  enabled: boolean
  /** Lower runs first. */
  priority: number
  assetId: AssetId
  condition: {
    metric: 'price' | 'changePct' | 'cash'
    comparator: 'above' | 'below'
    value: number
  }
  action: { type: 'buy' | 'sell'; quantity: number | 'max' }
  cooldownTicks: number
  lastRunTick?: number
}

export interface OfficeTier {
  id: string
  name: string
  description: string
  spriteId: string
  cost: number
  rentPerMinute: number
  staffSlots: number
  equipmentSlots: number
  modifiers?: Partial<GameModifiers>
}

export interface OfficeState {
  tierId: string
}

export interface EquipmentDefinition {
  id: string
  name: string
  description: string
  spriteId: string
  cost: number
  upkeepPerMinute: number
  modifiers?: Partial<GameModifiers>
}

/** An owned piece of equipment. */
export interface EquipmentItem {
  id: string
  definitionId: string
  level: number
}

export interface PrestigeState {
  points: number
  resets: number
}
