import { DESK_HURDLE, HOLD_DAYS, TICKS_PER_DAY } from '../data/config'
import type { AutomationRule, DeskPosition, GameModifiers, GameState, StaffMember } from '../types/game'
import { decide } from './decision'
import { areRulesStopped, canCheck, getCare, getEngineer } from './engineering'
import { getMarket } from './listings'
import { getNature } from './person'
import { nextUniform } from './rng'
import { getSight } from './ruleSteward'
import { getOutlooks } from './signals'
import { getWorkSkill } from './staffMember'
import { watchCall } from './staffReports'
import { isFeatureOn } from './switches'
import { getChief } from './teams'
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

/** Who looks at the orders of a rule, and at how many of them. A chief looks at those of their team. */
function getOverseer(state: GameState, rule: AutomationRule): { person: StaffMember; care: number } | null {
  const team = state.teams.list.find(({ accountId }) => accountId === rule.accountId)
  if (team) {
    const chief = getChief(state, team)
    return chief ? { person: chief, care: getSight(chief) } : null
  }
  const person = getEngineer(state)
  if (!person || !canCheck(rule)) return null
  // Whoever picked a rule also watches it. A rule of the player only has the program that they wrote for it.
  const own = rule.staffId === undefined || !isFeatureOn('ruleStewards') ? 0 : getSight(person)
  return { person, care: Math.max(own, getCare(state, rule.id)?.care ?? 0) }
}

/** Whether an order of a rule may go out now. */
export function checkRuleOrder(
  state: GameState,
  rule: AutomationRule,
  { assetId, shares, position }: Order,
  mods: GameModifiers,
): { state: GameState; isHeld: boolean } {
  const overseer = getOverseer(state, rule)
  const def = getMarket(state).byId.get(assetId)
  if (!overseer || !def || overseer.care <= 0 || areRulesStopped(state)) return { state, isHeld: false }
  const { rngState, value: luck } = nextUniform(state.engineering.rngState)
  const looked = { ...state, engineering: { ...state.engineering, rngState } }
  const { person, care } = overseer
  if (luck >= care) return { state: looked, isHeld: false }

  const amount = shares * (state.assets[assetId]?.price ?? 0)
  const { fee, slippage } = getRoundTripCosts(amount, mods)
  // What the price does until a trader would think about it again. Money that is free finds something else.
  const gain = amount * (getOutlooks(state, mods, undefined, rule.accountId)(def).expected - DESK_HURDLE)
  const isSale = rule.actionType === 'sell'
  const { rngState: after, picked } = decide(
    rngState,
    [{ choice: true, value: (isSale ? gain : -gain) + (fee + slippage) / 2, scale: amount, isKnown: true }],
    getWorkSkill(person),
    getNature(person),
  )
  const judged = { ...state, engineering: { ...state.engineering, rngState: after } }
  if (!picked) return { state: judged, isHeld: false }
  const held = { ruleId: rule.id, assetId, traderId: position?.traderId ?? null, untilTick: state.tick + HOLD_DAYS * TICKS_PER_DAY }
  const next = { ...judged, engineering: { ...judged.engineering, held: [...judged.engineering.held, held] } }
  return {
    state: watchCall(next, { personId: person.id, accountId: rule.accountId, assetId, side: isSale ? 1 : -1, amount, costs: (fee + slippage) / 2 }),
    isHeld: true,
  }
}
