import { DESK_HURDLE, DESK_JUDGMENT_SCALE } from '../data/config'
import type { AutomationRule, GameModifiers, GameState } from '../types/game'
import { getAccount } from './accounts'
import { planRule } from './automation'
import { getMarket } from './listings'
import { getOutlooks } from './signals'
import { getRoundTripCosts } from './trading'
import { getAccountWorth } from './worth'

/** How well a rule fits what an account has today. All of it as a share of what the account is worth. */
export interface RuleFit {
  /** What its orders would bring from now on, compared with leaving everything as it is. */
  value: number
  /** How much is at stake, for `decide`. */
  scale: number
  orders: number
}

const NOTHING: RuleFit = { value: 0, scale: 0, orders: 0 }

/**
 * Asks the same plan that the engine would carry out, and the same signals that traders read. So a rule is good
 * for what is there now, and not in general. `sight` is the part of its orders that somebody looks at first:
 * they stop those that would do harm.
 */
export function getRuleFit(state: GameState, rule: AutomationRule, mods: GameModifiers, sight: number, getOutlook = getOutlooks(state, mods, undefined, rule.accountId)): RuleFit {
  const account = getAccount(state, rule.accountId)
  const worth = account ? getAccountWorth(state, account) : 0
  const plan = planRule(state, { ...rule, enabled: true, lastTriggeredTick: null, lastRegimeTick: null }, mods)
  if (worth <= 0 || plan.status !== 'ready') return NOTHING
  const { byId } = getMarket(state)
  return plan.orders.reduce((sum, { assetId, shares }) => {
    const def = byId.get(assetId)
    if (!def) return sum
    const amount = shares * (state.assets[assetId]?.price ?? 0)
    const { fee, slippage } = getRoundTripCosts(amount, mods)
    const gain = amount * (getOutlook(def).expected - DESK_HURDLE)
    const value = (rule.actionType === 'buy' ? gain : -gain) - (fee + slippage) / 2
    return {
      value: sum.value + ((1 - sight) * value + sight * Math.max(0, value)) / worth,
      scale: sum.scale + (amount * DESK_JUDGMENT_SCALE) / worth,
      orders: sum.orders + 1,
    }
  }, NOTHING)
}
