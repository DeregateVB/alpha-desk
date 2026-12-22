import { ASSETS } from '../data/assets'
import { GAME_SPEEDS, HISTORY_LENGTH } from '../data/config'
import type { AssetState, GameSpeed, GameState, Holding } from '../types/game'
import { clampPrice, computeEtfPrice } from './market'
import { createInitialState, SAVE_VERSION } from './state'

export const SAVE_KEY = 'alpha-desk:save'
/** An unreadable save is copied here before a new game can overwrite it. */
export const BACKUP_KEY = 'alpha-desk:save-backup'

type RawRecord = Record<string, unknown>

/**
 * `MIGRATIONS[n]` turns a version n save into version n + 1. Only needed when
 * existing data changes shape: new slices get defaults from `hydrate`.
 */
const MIGRATIONS: Readonly<Record<number, (save: RawRecord) => RawRecord>> = {}

const isRecord = (value: unknown): value is RawRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const toRecord = (value: unknown): RawRecord => (isRecord(value) ? value : {})

const toNumber = (value: unknown, fallback: number, min = -Infinity): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback

/** Fills gaps with defaults and replaces invalid values. */
function hydrate(save: RawRecord): GameState {
  const defaults = createInitialState()
  const rawAssets = toRecord(save.assets)
  const rawHoldings = toRecord(save.holdings)
  const rawStats = toRecord(save.stats)

  const assets: Record<string, AssetState> = {}
  const holdings: Record<string, Holding> = {}

  for (const def of ASSETS) {
    const fallback = defaults.assets[def.id]
    if (!fallback) continue
    const raw = toRecord(rawAssets[def.id])
    const price = clampPrice(def, toNumber(raw.price, fallback.price))
    const history = (Array.isArray(raw.history) ? raw.history : [])
      .filter((p): p is number => typeof p === 'number' && Number.isFinite(p) && p > 0)
      .slice(-HISTORY_LENGTH)
    assets[def.id] = {
      price,
      history: history.length > 0 ? history : [price],
      dripEnabled: typeof raw.dripEnabled === 'boolean' ? raw.dripEnabled : fallback.dripEnabled,
      accruedDividend: toNumber(raw.accruedDividend, 0, 0),
    }

    const rawHolding = toRecord(rawHoldings[def.id])
    const shares = toNumber(rawHolding.shares, 0, 0)
    if (shares > 0) {
      holdings[def.id] = { shares, costBasis: toNumber(rawHolding.costBasis, shares * price, 0) }
    }
  }
  for (const def of ASSETS) {
    const asset = assets[def.id]
    if (def.kind === 'etf' && asset) asset.price = computeEtfPrice(def, assets)
  }

  return {
    ...defaults,
    // Carries slices that have no validation here yet.
    ...save,
    saveVersion: SAVE_VERSION,
    tick: Math.floor(toNumber(save.tick, 0, 0)),
    rngState: toNumber(save.rngState, defaults.rngState) >>> 0,
    speed: GAME_SPEEDS.includes(save.speed as GameSpeed) ? (save.speed as GameSpeed) : defaults.speed,
    cash: toNumber(save.cash, defaults.cash),
    assets,
    holdings,
    stats: {
      totalDividends: toNumber(rawStats.totalDividends, 0),
      totalFees: toNumber(rawStats.totalFees, 0),
      realizedPnl: toNumber(rawStats.realizedPnl, 0),
    },
  }
}

/**
 * Turns parsed save data of any older version into a valid current state.
 * Returns null when the data is not a save, or is from a newer version.
 */
export function migrateSave(raw: unknown): GameState | null {
  if (!isRecord(raw)) return null
  let version = toNumber(raw.saveVersion, 0, 1)
  if (!Number.isInteger(version) || version < 1 || version > SAVE_VERSION) return null

  let save = raw
  while (version < SAVE_VERSION) {
    const migrate = MIGRATIONS[version]
    if (!migrate) return null
    save = migrate(save)
    version += 1
  }
  return hydrate(save)
}

/** Returns false when storage is full or blocked. */
export function saveGame(state: GameState): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

/** Returns null when there is no usable save. */
export function loadGame(): GameState | null {
  let text: string | null
  try {
    text = localStorage.getItem(SAVE_KEY)
  } catch {
    return null
  }
  if (text === null) return null

  try {
    const state = migrateSave(JSON.parse(text))
    if (state) return state
  } catch {
    // Not JSON, or a migration failed. Back it up below.
  }
  try {
    localStorage.setItem(BACKUP_KEY, text)
  } catch {
    // Storage is full. Nothing more can be done.
  }
  return null
}
