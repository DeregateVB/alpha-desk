import { DAYS_PER_YEAR, MAX_SKILL, TICKS_PER_DAY, OPTION_DAYS } from '../data/config'
import { SQUEEZE } from '../data/shorting'
import type { AssetDefinition, GameState, OptionContract } from '../types/game'
import { getAccount, setAccount } from './accounts'
import { getBorrowBps, getCrowdingIndex } from './credit'
import type { ForceSource } from './forces'
import { getMarket } from './listings'
import { isFeatureOn } from './switches'

/**
 * What a bet on a fall costs. Whoever sells a put covers it with borrowed shares and hands the cost
 * on, so the holder pays it every day. A crowded stock that rises squeezes those who borrowed.
 */

/** Crowded and rising. Then those who borrowed it have to buy it back. */
export function isSqueeze(state: GameState, def: AssetDefinition): boolean {
  if (!isFeatureOn('shortBorrow') || def.kind !== 'stock' || getCrowdingIndex(state, def) < SQUEEZE.crowding) return false
  const asset = state.assets[def.id]
  if (!asset || asset.history.length === 0) return false
  const average = asset.history.reduce((sum, price) => sum + price, 0) / asset.history.length
  return Math.log(asset.price / average) >= SQUEEZE.rise
}

/** A squeeze makes a price swing. Where it goes still follows from everything else. */
export const squeezeForces: ForceSource = (state) => {
  if (!isFeatureOn('shortBorrow')) return () => []
  const forces = [{ volatilityMult: SQUEEZE.swings }]
  return (def) => (isSqueeze(state, def) ? forces : [])
}

/** What borrowing the shares costs for `days`, as part of their price. 0 while the switch is off. */
export const getBorrowShare = (state: GameState, def: AssetDefinition, days: number = OPTION_DAYS): number =>
  isFeatureOn('shortBorrow') ? (getBorrowBps(state, def) / 10_000) * (days / DAYS_PER_YEAR) : 0

/** Part of a hedge that somebody dares to take on a crowded stock. Weaker traders take less. */
export const getHedgeRoom = (state: GameState, def: AssetDefinition, skill: number): number =>
  isFeatureOn('shortBorrow') ? 1 - getCrowdingIndex(state, def) * (1 - Math.min(1, skill / MAX_SKILL)) : 1

/**
 * Once a day: the holder of each put pays for the borrowed shares, out of the cash of the account that
 * holds it. What the cash cannot cover is owed, and comes off what the contract pays at its end.
 */
export function chargeBorrow(state: GameState, dt: number): GameState {
  if (!isFeatureOn('shortBorrow') || !state.options) return state
  const day = (tick: number) => Math.floor(tick / TICKS_PER_DAY)
  if (day(state.tick) === day(state.tick - dt) || !state.options.contracts.some(({ kind }) => kind === 'put')) return state
  const { byId } = getMarket(state)
  let next = state
  let paidNow = 0
  const contracts = state.options.contracts.map((contract): OptionContract => {
    const def = byId.get(contract.assetId)
    const account = getAccount(next, contract.accountId)
    if (contract.kind !== 'put' || !def || !account) return contract
    const fee = contract.units * (next.assets[def.id]?.price ?? 0) * getBorrowShare(next, def, 1)
    const paid = Math.min(fee, Math.max(0, account.cash))
    if (paid > 0) next = setAccount(next, { ...account, cash: account.cash - paid })
    paidNow += paid
    const owed = (contract.borrowOwed ?? 0) + fee - paid
    return { ...contract, borrowPaid: (contract.borrowPaid ?? 0) + paid, ...(owed > 0 && { borrowOwed: owed }) }
  })
  const { seller } = state.options
  return { ...next, options: { ...state.options, contracts, seller: { ...seller, borrow: (seller.borrow ?? 0) + paidNow } } }
}
