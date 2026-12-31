import { MOST_OF_FLOAT, SCARCITY } from '../data/config'
import type { AssetDefinition, AssetId, GameState } from '../types/game'

/**
 * Shares are limited. The accounts of the game hold some of the shares that can be
 * traded, and all other investors have the rest. The fewer they have left, the more
 * each one costs.
 *
 * The premium only depends on how much is held right now. So buying and selling the
 * same shares moves the price up and back down the same way, and nobody can make
 * money by pushing a price alone.
 */

type HasAccounts = Pick<GameState, 'accounts'>

/** Shares that can be traded. No limit for funds, which issue new ones as needed. */
export const getFloat = (def: AssetDefinition): number =>
  def.kind === 'stock' ? def.company.sharesOutstanding * (def.floatShare ?? 1) : Infinity

/** Added up once for each version of the accounts, which are replaced and never edited. */
const heldShares = new WeakMap<GameState['accounts'], ReadonlyMap<AssetId, number>>()

function countHeldShares(accounts: GameState['accounts']): ReadonlyMap<AssetId, number> {
  const known = heldShares.get(accounts)
  if (known) return known
  const held = new Map<AssetId, number>()
  for (const { holdings } of Object.values(accounts)) {
    for (const id in holdings) held.set(id, (held.get(id) ?? 0) + (holdings[id]?.shares ?? 0))
  }
  heldShares.set(accounts, held)
  return held
}

/** Held by all accounts together, whoever looks after them. */
export const getHeldShares = ({ accounts }: HasAccounts, id: AssetId): number => countHeldShares(accounts).get(id) ?? 0

/** What is left to buy from other investors. */
export const getAvailableShares = (state: HasAccounts, def: AssetDefinition): number =>
  Math.max(0, getFloat(def) - getHeldShares(state, def.id))

/**
 * What traders and rules may still buy. They stop long before a company is sold out, or a very rich
 * firm would own the smallest ones by accident.
 */
export const getSharesWithinReach = (state: HasAccounts, def: AssetDefinition): number =>
  Math.max(0, getFloat(def) * MOST_OF_FLOAT - getHeldShares(state, def.id))

/** 0 = nobody in the game holds any, 1 = other investors have none left. */
export const getHeldShare = (state: HasAccounts, def: AssetDefinition): number =>
  Math.min(1, getHeldShares(state, def.id) / getFloat(def))

/** How much more investors pay because shares are scarce. 1 = nothing. */
export const getScarcity = (state: HasAccounts, def: AssetDefinition): number =>
  Math.exp(SCARCITY * getHeldShare(state, def))

/** Part of the tradable shares that the firm and its rivals hold together. The desk of a rival is in the list itself. */
export function getCrowdedShare(state: GameState, def: AssetDefinition): number {
  if (def.kind !== 'stock') return 0
  const own = state.staff[0]?.id
  let held = getHeldShares(state, def.id)
  for (const { firm } of state.rivals.list) {
    if (own === undefined || firm.staff[0]?.id !== own) held += getHeldShares(firm, def.id)
  }
  return held / getFloat(def)
}
