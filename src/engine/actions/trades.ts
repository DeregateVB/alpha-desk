import type { AccountId, AssetDefinition, AssetId, GameState, Holding } from '../../types/game'
import { FIRM_ID, getAccount, setAccount } from '../accounts'
import { getMarket } from '../listings'
import { clampPrice } from '../market'
import { getModifiers } from '../modifiers'
import { getFreeHolding, SHARE_ROUNDING } from '../positions'
import { getAvailableShares, getFloat } from '../supply'
import { getOrderImpact, maxAffordableShares, quoteBuy, quoteSell } from '../trading'
import type { ActionResult, TradeQuantity } from './shared'
import { fail, isValidQuantity, ok } from './shared'

/** Buying and selling, for people and rules. The player never does. */

export function buyAsset(
  state: GameState,
  assetId: AssetId,
  quantity: TradeQuantity,
  accountId: AccountId = FIRM_ID,
): ActionResult {
  const def = getMarket(state).byId.get(assetId)
  const asset = state.assets[assetId]
  if (!def || !asset) return fail('Unknown asset.')
  const account = getAccount(state, accountId)
  if (!account) return fail('Unknown account.')

  const mods = getModifiers(state)
  const float = getFloat(def)
  const available = getAvailableShares(state, def)
  if (available < SHARE_ROUNDING) return fail(`Nobody sells ${def.ticker} any more.`)
  const shares =
    quantity === 'max'
      ? Math.min(Math.floor(available), maxAffordableShares(asset.price, account.cash, mods, float))
      : quantity
  if (quantity === 'max' && shares === 0) return fail(`Not enough cash for 1 ${def.ticker}.`)
  if (!isValidQuantity(shares)) return fail('Enter a quantity above zero.')

  if (shares > available + SHARE_ROUNDING) {
    return fail(`Only ${Math.floor(available).toLocaleString('en-US')} ${def.ticker} are left to buy.`)
  }
  const quote = quoteBuy(asset.price, shares, mods, float)
  if (quote.total > account.cash) return fail(`Not enough cash for ${shares} ${def.ticker}.`)

  const held: Holding = account.holdings[assetId] ?? { shares: 0, costBasis: 0 }
  return ok(
    setAccount(movePrice(state, def, shares), {
      ...account,
      cash: account.cash - quote.total,
      holdings: {
        ...account.holdings,
        [assetId]: { shares: held.shares + shares, costBasis: held.costBasis + quote.total },
      },
      stats: { ...account.stats, totalFees: account.stats.totalFees + quote.fee },
    }),
  )
}

/** Sells the player's own shares. Those of a trader are not the player's to sell. */
export function sellAsset(
  state: GameState,
  assetId: AssetId,
  quantity: TradeQuantity,
  accountId: AccountId = FIRM_ID,
): ActionResult {
  const def = getMarket(state).byId.get(assetId)
  const asset = state.assets[assetId]
  if (!def || !asset) return fail('Unknown asset.')
  const account = getAccount(state, accountId)
  if (!account) return fail('Unknown account.')

  const held = getFreeHolding(state, account, assetId)
  if (!held) return fail(`You hold no ${def.ticker}.`)
  const shares = quantity === 'max' ? held.shares : quantity
  if (!isValidQuantity(shares)) return fail('Enter a quantity above zero.')
  if (shares > held.shares) return fail(`You hold fewer than ${shares} ${def.ticker}.`)

  return sellLot(state, assetId, shares, held.costBasis * (shares / held.shares), accountId)
}

/**
 * Sells shares with a known cost, whoever they belong to. For the desk: the
 * caller makes sure that they are its own.
 */
export function sellLot(
  state: GameState,
  assetId: AssetId,
  shares: number,
  costSold: number,
  accountId: AccountId,
): ActionResult {
  const account = getAccount(state, accountId)
  const def = getMarket(state).byId.get(assetId)
  const asset = state.assets[assetId]
  const held = account?.holdings[assetId]
  if (!def || !account || !asset || !held || !isValidQuantity(shares)) return fail('Nothing to sell.')
  if (shares > held.shares + SHARE_ROUNDING) return fail('There are not that many shares.')

  const quote = quoteSell(asset.price, shares, getModifiers(state), getFloat(def))
  const holdings = { ...account.holdings }
  if (held.shares - shares < SHARE_ROUNDING) delete holdings[assetId]
  else {
    holdings[assetId] = {
      shares: held.shares - shares,
      costBasis: Math.max(0, held.costBasis - costSold),
    }
  }

  return ok(
    setAccount(movePrice(state, def, -shares), {
      ...account,
      cash: account.cash + quote.total,
      holdings,
      stats: {
        ...account.stats,
        totalFees: account.stats.totalFees + quote.fee,
        realizedPnl: account.stats.realizedPnl + quote.total - costSold,
      },
    }),
  )
}

/** What an order leaves behind. Hardly anything for a large company. */
function movePrice(state: GameState, def: AssetDefinition, shares: number): GameState {
  const asset = state.assets[def.id]
  const impact = getOrderImpact(shares, getFloat(def))
  if (!asset || impact === 1) return state
  const price = clampPrice(def, asset.price * impact)
  const moves = { ...asset.moves, orders: (asset.moves.orders ?? 0) + Math.log(price / asset.price) }
  return { ...state, assets: { ...state.assets, [def.id]: { ...asset, price, moves } } }
}

/** What happens to the dividends of an account: more of the same shares, or cash. */
export function setReinvesting(state: GameState, accountId: AccountId, isOn: boolean): ActionResult {
  const account = getAccount(state, accountId)
  if (!account) return fail('Unknown account.')
  return ok(setAccount(state, { ...account, reinvestsDividends: isOn }))
}
