import { TICKS_PER_DAY, FUND_REVIEW_DAYS } from '../data/config'
import { chooseMembers, splitBySize } from '../data/funds'
import type { AssetId, Constituent, EtfDefinition, FundRule, GameModifiers, GameState, StockDefinition } from '../types/game'
import { getMarket } from './listings'

/**
 * What the funds with a rule hold while the game runs. Now and then each looks which
 * stocks fit its rule by now. It never asks whose company it is, so the player's own one
 * gets in like any other.
 */

const getPriceReader =
  ({ assets }: Pick<GameState, 'assets'>) =>
  ({ id, basePrice }: StockDefinition): number =>
    assets[id]?.price ?? basePrice

/** A new split of the same money. `goneId` is a stock that is about to leave the market. */
export function refillFund(state: GameState, rule: FundRule, value: number, goneId?: AssetId): Constituent[] {
  const getPrice = getPriceReader(state)
  const stocks = getMarket(state).stocks.filter(({ id }) => id !== goneId)
  return splitBySize(chooseMembers(stocks, rule, getPrice), value, getPrice)
}

/** What a fund holds is worth so many times its base price. */
export function getPriceLevel(state: GameState, { constituents }: EtfDefinition): number {
  const { byId } = getMarket(state)
  return constituents.reduce((sum, { assetId, weight }) => {
    const base = byId.get(assetId)?.basePrice
    return base ? sum + (weight * (state.assets[assetId]?.price ?? base)) / base : sum
  }, 0)
}

const isSameGroup = (a: readonly Constituent[], b: readonly Constituent[]): boolean => {
  const ids = new Set(a.map(({ assetId }) => assetId))
  return a.length === b.length && b.every(({ assetId }) => ids.has(assetId))
}

/** Every `FUND_REVIEW_DAYS`. Buying and selling at today's prices moves no price of a fund. */
export function reviewFunds(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % (FUND_REVIEW_DAYS * TICKS_PER_DAY) !== 0) return state
  const changed = getMarket(state).etfs.flatMap((fund) => {
    if (!fund.rule) return []
    const constituents = refillFund(state, fund.rule, getPriceLevel(state, fund) || 1)
    // Weights by size stay right by themselves.
    return isSameGroup(fund.constituents, constituents) ? [] : [[fund.id, constituents] as const]
  })
  if (changed.length === 0) return state
  const funds = { ...state.listings.funds, ...Object.fromEntries(changed) }
  return { ...state, listings: { ...state.listings, funds } }
}
