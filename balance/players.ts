import { DEFAULT_BUDGET_SHARE } from '../src/data/config'
import { EQUIPMENT } from '../src/data/equipment'
import { STAFF_CANDIDATES } from '../src/data/staff'
import {
  buyAsset,
  buyEquipment,
  hireStaff,
  setTraderBudget,
  upgradeOffice,
  type ActionResult,
} from '../src/engine/actions'
import { getNextOfficeTier, getOwnedLevel, getSlotUsage } from '../src/engine/office'
import type { GameState } from '../src/types/game'
import { getWorth } from './measures'
import type { Player } from './types'

/**
 * Simple stand-ins for a player. A habit is one thing they keep doing, and a
 * player is a list of habits. They use the same actions as a real player, so
 * they cannot do anything that the game does not allow.
 */

/** The first habits come first when money is short. */
export const withHabits =
  (...habits: readonly Player[]): Player =>
  (state) =>
    habits.reduce((next, habit) => habit(next), state)

/** What the game does not allow is simply not done. */
const attempt = (state: GameState, result: ActionResult): GameState =>
  result.ok ? result.state : state

const canSpend = (state: GameState, cost: number, share: number): boolean =>
  cost <= state.accounts.firm.cash * share

/**
 * Hires the best person that costs at most this share of the cash. Everyone else
 * only helps traders, so there are never more of them than there are traders.
 */
export const hirePeople =
  (share: number): Player =>
  (state) => {
    const traders = state.staff.filter(({ role }) => role === 'trader').length
    const needsTrader = traders <= state.staff.length - traders
    const person = STAFF_CANDIDATES.filter(
      ({ id, role, hireCost }) =>
        (role === 'trader' || !needsTrader) &&
        canSpend(state, hireCost, share) &&
        !state.staff.some((member) => member.id === id),
    ).sort((a, b) => b.hireCost - a.hireCost)[0]
    return person ? attempt(state, hireStaff(state, person.id)) : state
  }

export const moveOffice =
  (share: number): Player =>
  (state) => {
    const next = getNextOfficeTier(state)
    return next && canSpend(state, next.cost, share) ? attempt(state, upgradeOffice(state)) : state
  }

const setBudgets = (state: GameState, share: number): GameState =>
  state.staff
    .filter(({ role, mandate }) => role === 'trader' && mandate.budgetShare !== share)
    .reduce((next, { id }) => attempt(next, setTraderBudget(next, id, share)), state)

/**
 * Moves once the office costs at most this share of what the firm is worth. If
 * the money is in shares, traders may not buy new ones until there is enough.
 */
export const saveForOffice =
  (share: number): Player =>
  (state) => {
    const next = getNextOfficeTier(state)
    if (!next || next.cost > getWorth(state) * share) return setBudgets(state, DEFAULT_BUDGET_SHARE)
    const moved = upgradeOffice(state)
    return moved.ok ? setBudgets(moved.state, DEFAULT_BUDGET_SHARE) : setBudgets(state, 0)
  }

/** Buys the cheapest gear that fits, or its next level. */
export const buyGear =
  (share: number): Player =>
  (state) => {
    const { used, total } = getSlotUsage(state)
    const offers = EQUIPMENT.flatMap((item) => {
      const level = getOwnedLevel(state, item.id)
      const cost = item.levels[level]?.cost
      if (cost === undefined || !canSpend(state, cost, share)) return []
      return level > 0 || used + item.slots <= total ? [{ id: item.id, cost }] : []
    }).sort((a, b) => a.cost - b.cost)
    return offers[0] ? attempt(state, buyEquipment(state, offers[0].id)) : state
  }

/** Puts all cash into one asset and keeps it. */
export const buyAndHold =
  (assetId: string): Player =>
  (state) =>
    attempt(state, buyAsset(state, assetId, 'max'))
