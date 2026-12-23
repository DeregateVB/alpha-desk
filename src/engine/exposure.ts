import type { AccountState, AssetId, GameState } from '../types/game'
import { getMarket } from './listings'

/** How much money of an account depends on one company. */
export interface Exposure {
  /** Value of its shares. */
  shares: number
  /** The part of ETFs that is invested in it. Below 0 for funds that gain when it falls. */
  throughFunds: number
}

/** Every company that the account has money in, with its shares or through ETFs. */
export function getExposure(
  state: Pick<GameState, 'assets' | 'listings'>,
  { holdings }: AccountState,
): Map<AssetId, Exposure> {
  const { byId } = getMarket(state)
  const result = new Map<AssetId, Exposure>()
  const add = (id: AssetId, key: keyof Exposure, value: number) => {
    const before = result.get(id) ?? { shares: 0, throughFunds: 0 }
    result.set(id, { ...before, [key]: before[key] + value })
  }
  for (const [id, { shares }] of Object.entries(holdings)) {
    const def = byId.get(id)
    const value = shares * (state.assets[id]?.price ?? 0)
    if (!def || value <= 0) continue
    if (def.kind === 'stock') {
      add(id, 'shares', value)
      continue
    }
    // Weights count at base prices, so a stock that has grown is a larger part today.
    const parts = def.constituents.map(({ assetId, weight }) => ({
      assetId,
      size: (weight * (state.assets[assetId]?.price ?? 0)) / (byId.get(assetId)?.basePrice ?? 1),
    }))
    const total = parts.reduce((sum, { size }) => sum + size, 0)
    if (total <= 0) continue
    for (const { assetId, size } of parts) {
      add(assetId, 'throughFunds', (value * size * (def.inverse ? -1 : 1)) / total)
    }
  }
  return result
}
