import { DESK_HURDLE, HOLD_DAYS, MAX_SKILL, TICKS_PER_DAY } from '../data/config'
import type { AutomationRule, DeskPosition, GameModifiers, GameState } from '../types/game'
import { decide } from './decision'
import { areRulesStopped, canCheck, getCare, getEngineer } from './engineering'
import { getMarket } from './listings'
import { getNature } from './person'
import { nextUniform } from './rng'
import { getOutlooks } from './signals'
import { getEffectiveness } from './staffMember'
import { watchCall } from './staffReports'
import { getRoundTripCosts } from './trading'

/**
 * A program that knows its rule looks at an order before it goes out. If the order looks like
 * a mistake, it waits, and the rule asks again later. The program sees the same as traders do
 * (`signals.ts`), and is as good as the engineer who wrote it.
 */

interface Order {
  assetId: string
  shares: number
  position: DeskPosition | null
}

/** Whether an order of a rule may go out now. */
export function checkRuleOrder(
  state: GameState,
  rule: AutomationRule,
  { assetId, shares, position }: Order,
  mods: GameModifiers,
): { state: GameState; isHeld: boolean } {
  const engineer = getEngineer(state)
  const care = getCare(state, rule.id)?.care ?? 0
  const def = getMarket(state).byId.get(assetId)
  if (!engineer || !def || care <= 0 || !canCheck(rule) || areRulesStopped(state)) return { state, isHeld: false }
  const { rngState, value: luck } = nextUniform(state.engineering.rngState)
  const looked = { ...state, engineering: { ...state.engineering, rngState } }
  if (luck >= care) return { state: looked, isHeld: false }

  const amount = shares * (state.assets[assetId]?.price ?? 0)
  const { fee, slippage } = getRoundTripCosts(amount, mods)
  // What the price does until a trader would think about it again. Money that is free finds something else.
  const gain = amount * (getOutlooks(state, mods)(def).expected - DESK_HURDLE)
  const isSale = rule.actionType === 'sell'
  const { rngState: after, picked } = decide(
    rngState,
    [{ choice: true, value: (isSale ? gain : -gain) + (fee + slippage) / 2, scale: amount, isKnown: true }],
    getEffectiveness(engineer) * MAX_SKILL,
    getNature(engineer),
  )
  const judged = { ...state, engineering: { ...state.engineering, rngState: after } }
  if (!picked) return { state: judged, isHeld: false }
  const held = { ruleId: rule.id, assetId, traderId: position?.traderId ?? null, untilTick: state.tick + HOLD_DAYS * TICKS_PER_DAY }
  const next = { ...judged, engineering: { ...judged.engineering, held: [...judged.engineering.held, held] } }
  return {
    state: watchCall(next, { personId: engineer.id, accountId: rule.accountId, assetId, side: isSale ? 1 : -1, amount, costs: (fee + slippage) / 2 }),
    isHeld: true,
  }
}
