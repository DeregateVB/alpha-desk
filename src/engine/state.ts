import { ETFS, STOCKS } from '../data/assets'
import { OFFICE_TIERS } from '../data/offices'
import type { AssetId, AssetState, GameState } from '../types/game'
import { createFirmAccount } from './accounts'
import { createAutomationState } from './automationRule'
import { createCompanies } from './company'
import { createDeskState } from './positions'
import { createEventsState } from './events'
import { createGoods } from './goods'
import { createMacroState } from './macro'
import { clampPrice, computeEtfPrice } from './market'

export const SAVE_VERSION = 5

/** A fresh game. Also supplies defaults for anything an older save lacks. */
export function createInitialState(seed: number = Date.now()): GameState {
  const assets: Record<AssetId, AssetState> = {}
  const addAsset = (id: AssetId, price: number) => {
    assets[id] = { price, history: [price] }
  }
  for (const def of STOCKS) addAsset(def.id, clampPrice(def, def.price))
  for (const def of ETFS) addAsset(def.id, computeEtfPrice(def, assets))
  return {
    saveVersion: SAVE_VERSION,
    tick: 0,
    rngState: seed >>> 0,
    speed: 1,
    assets,
    goods: createGoods(),
    companies: createCompanies(),
    accounts: { firm: createFirmAccount() },
    staff: [],
    desk: createDeskState(),
    office: { tierId: OFFICE_TIERS[0].id, owned: [], installedIds: [] },
    macro: createMacroState(0),
    events: createEventsState(),
    journal: [],
    automation: createAutomationState(),
  }
}
