import { ASSETS } from '../data/assets'
import { STARTING_CASH } from '../data/config'
import { OFFICE_TIERS } from '../data/offices'
import type { AssetId, AssetState, GameState } from '../types/game'
import { createAutomationState } from './automationRule'
import { createMacroState } from './macro'
import { clampPrice, computeEtfPrice } from './market'

export const SAVE_VERSION = 4

/** A fresh game. Also supplies defaults for anything an older save lacks. */
export function createInitialState(seed: number = Date.now()): GameState {
  const assets: Record<AssetId, AssetState> = {}
  const addAsset = (id: AssetId, price: number, dripEnabled: boolean) => {
    assets[id] = { price, history: [price], dripEnabled, accruedDividend: 0 }
  }
  for (const def of ASSETS) {
    if (def.kind === 'stock') addAsset(def.id, clampPrice(def, def.price), def.dripEnabled)
  }
  for (const def of ASSETS) {
    if (def.kind === 'etf') addAsset(def.id, computeEtfPrice(def, assets), def.dripEnabled)
  }
  return {
    saveVersion: SAVE_VERSION,
    tick: 0,
    rngState: seed >>> 0,
    speed: 1,
    cash: STARTING_CASH,
    assets,
    holdings: {},
    stats: { totalDividends: 0, totalFees: 0, realizedPnl: 0 },
    staff: [],
    upkeep: { unpaid: 0, paidFromDividends: 0, paidFromCash: 0 },
    office: { tierId: OFFICE_TIERS[0].id, owned: [], installedIds: [] },
    macro: createMacroState(0),
    automation: createAutomationState(),
  }
}
