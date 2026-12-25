import { RESCUE_REPAY_FROM, SECONDS_PER_YEAR, TICKS_PER_DAY } from '../../data/config'
import type { AssetDefinition, EtfDefinition, GameState } from '../../types/game'
import { getNetYield } from '../dividends'
import { getCompanyFigures } from '../investors'
import { getAssetLabel, getMarket } from '../listings'
import { getRegime, getRegimeForecast } from '../macro'
import { getModifiers } from '../modifiers'
import type { PriceReason } from '../moves'
import { getFundParts, getPriceReasons } from '../moves'
import { getFreeHolding } from '../positions'
import { getRescueDebt, getRescueOffer } from '../rescue'
import type { RescueOffer } from '../rescue'
import { getAvailableShares, getFloat } from '../supply'
import { maxAffordableShares } from '../trading'
import { getUpkeepBreakdown } from '../upkeep'
import { getAccountWorth } from '../worth'

/** The header, the list of what can be traded, and the mood of the market. */

/** Derived values for the UI, so that components never do game math. */

export interface HudView {
  netWorth: number
  cash: number
  /** At 1x speed. */
  dividendsPerMinute: number
  /** Dividends divided by upkeep. 1 = 100%, also when there is no upkeep. */
  overheadCoverage: number
  upkeepPerMinute: number
  /** Overdue costs. Already taken off net worth. */
  unpaid: number
  /** What is left of the rescue loan. Already taken off net worth. */
  loan: number
}

export interface MarketRow {
  def: AssetDefinition
  price: number
  /** Change across the sparkline's window. 0.05 = +5%. */
  change: number
  history: readonly number[]
  netYield: number
  /** Null for funds. */
  company: { marketCap: number; priceEarnings: number | null; growthAnnual: number } | null
  /** Null for stocks. */
  fund: {
    count: number
    largest: readonly string[]
    /** Of all its stocks together. Null if it rises when they fall. */
    figures: { priceEarnings: number | null; growthAnnual: number } | null
  } | null
  /** What moved the price lately, the biggest cause first. */
  reasons: readonly PriceReason[]
  shares: number
  /** Shares that no trader looks after. Only these can be sold here. */
  freeShares: number
  value: number
  unrealizedPnl: number
  /** Most whole shares the player can buy now. */
  maxBuy: number
}

export function getHudView(state: GameState): HudView {
  const mods = getModifiers(state)
  const { firm } = state.accounts
  let dividendsPerMinute = 0
  for (const def of getMarket(state).assets) {
    const shares = firm.holdings[def.id]?.shares ?? 0
    const value = shares * (state.assets[def.id]?.price ?? 0)
    dividendsPerMinute += (value * getNetYield(def, mods) * 60) / SECONDS_PER_YEAR
  }
  const upkeep = getUpkeepBreakdown(state).total
  return {
    netWorth: getAccountWorth(state, firm) - getRescueDebt(state),
    cash: firm.cash,
    dividendsPerMinute,
    overheadCoverage: upkeep > 0 ? dividendsPerMinute / upkeep : 1,
    upkeepPerMinute: upkeep,
    unpaid: firm.upkeep.unpaid,
    loan: getRescueDebt(state),
  }
}

/** The offer is null unless the firm can take the loan now. */
export function getRescueView(state: GameState): {
  offer: (RescueOffer & { repayFrom: number }) | null
} {
  const offer = getRescueOffer(state)
  return { offer: offer && { ...offer, repayFrom: RESCUE_REPAY_FROM } }
}

const SHOWN_MEMBERS = 3

/**
 * How many stocks a fund holds, which most of its money is in, and what all of them earn
 * together. A fund that rises when they fall has no such figures.
 */
function getFundContents(state: GameState, def: EtfDefinition): MarketRow['fund'] {
  const { byId } = getMarket(state)
  const parts = getFundParts(state, def.id).sort((a, b) => b.share - a.share)
  // What one dollar in the fund earns, losses included.
  let earnings = 0
  let growthAnnual = 0
  for (const { assetId, share } of parts) {
    const stock = byId.get(assetId)
    if (stock?.kind !== 'stock') continue
    const figures = getCompanyFigures(state, stock)
    earnings += (share * figures.profitAnnual) / figures.marketCap
    growthAnnual += share * figures.growthAnnual
  }
  return {
    count: def.constituents.length,
    largest: parts.slice(0, SHOWN_MEMBERS).map(({ assetId }) => getAssetLabel(state, assetId).ticker),
    figures: def.inverse ? null : { priceEarnings: earnings > 0 ? 1 / earnings : null, growthAnnual },
  }
}

export function getMarketRows(state: GameState): MarketRow[] {
  const mods = getModifiers(state)
  const { firm } = state.accounts
  return getMarket(state).assets.flatMap((def) => {
    const asset = state.assets[def.id]
    if (!asset) return []
    const holding = firm.holdings[def.id]
    const shares = holding?.shares ?? 0
    const value = shares * asset.price
    const start = asset.history[0] ?? asset.price
    return {
      def,
      price: asset.price,
      change: asset.price / start - 1,
      history: [...asset.history, asset.price],
      reasons: getPriceReasons(state, def.id),
      netYield: getNetYield(def, mods),
      company: def.kind === 'stock' ? getCompanyFigures(state, def) : null,
      fund: def.kind === 'etf' ? getFundContents(state, def) : null,
      shares,
      freeShares: getFreeHolding(state, firm, def.id)?.shares ?? 0,
      value,
      unrealizedPnl: value - (holding?.costBasis ?? 0),
      maxBuy: Math.min(
        Math.floor(getAvailableShares(state, def)),
        maxAffordableShares(asset.price, firm.cash, mods, getFloat(def)),
      ),
    }
  })
}

const getPriceEarnings = ({ company, fund }: MarketRow): number =>
  (company ?? fund?.figures)?.priceEarnings ?? Infinity

/** Orders of the market list. Funds have no size of their own, so they come last there. */
export const MARKET_SORTS: readonly {
  id: string
  label: string
  compare: (a: MarketRow, b: MarketRow) => number
}[] = [
  {
    id: 'size',
    label: 'Largest first',
    compare: (a, b) => (b.company?.marketCap ?? 0) - (a.company?.marketCap ?? 0),
  },
  { id: 'rise', label: 'Biggest rise', compare: (a, b) => b.change - a.change },
  { id: 'fall', label: 'Biggest fall', compare: (a, b) => a.change - b.change },
  { id: 'yield', label: 'Highest yield', compare: (a, b) => b.netYield - a.netYield },
  {
    id: 'cheap',
    label: 'Lowest P/E',
    compare: (a, b) => getPriceEarnings(a) - getPriceEarnings(b) || 0,
  },
  { id: 'name', label: 'Ticker', compare: (a, b) => a.def.ticker.localeCompare(b.def.ticker) },
]

export function matchesSearch({ def }: MarketRow, search: string): boolean {
  const text = search.trim().toLowerCase()
  return `${def.ticker} ${def.name}`.toLowerCase().includes(text)
}

export interface RegimeView {
  name: string
  description: string
  tone: 'up' | 'down'
  /** Null while the next shift is further away than the desk can see. */
  forecast: { name: string; tone: 'up' | 'down'; days: number } | null
  /** How far ahead the desk sees a shift, in market days. */
  leadDays: number
}

export function getRegimeView(state: GameState): RegimeView {
  const mods = getModifiers(state)
  const { name, description, tone } = getRegime(state)
  const forecast = getRegimeForecast(state, mods)
  return {
    name,
    description,
    tone,
    forecast: forecast && {
      name: forecast.regime.name,
      tone: forecast.regime.tone,
      days: forecast.ticksLeft / TICKS_PER_DAY,
    },
    leadDays: mods.macroLeadTimeTicks / TICKS_PER_DAY,
  }
}
