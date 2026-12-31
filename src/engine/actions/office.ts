import { EQUIPMENT_BY_ID } from '../../data/equipment'
import { GEAR_BUDGETS, GEAR_WISHES } from '../../data/gearShopping'
import type { GameState, GearShopping, OfficeState } from '../../types/game'
import { setAccount } from '../accounts'
import { record } from '../journal'
import {
  getFittingGear,
  getGearLevels,
  getNextOfficeTier,
  getOfficeMoves,
  getOwned,
  getOwnedLevel,
  getPreviousOfficeTier,
  getResaleValue,
  getSlotUsage,
  isInstalled,
} from '../office'
import { applyRescue, getRescueOffer } from '../rescue'
import { isFeatureOn, isOn } from '../switches'
import type { ActionResult } from './shared'
import { fail, OFF, ok, payFromFirm } from './shared'

/** The office and its gear. */

/**
 * Moves to another office: one step up or down, or to one at the same price. On the way down and to
 * the side, part of the old price comes back. Gear without a slot goes to storage. Nobody is sent
 * away: the player decides who leaves first.
 */
export function moveOffice(state: GameState, tierId: string): ActionResult {
  const move = getOfficeMoves(state).find(({ tier }) => tier.id === tierId)
  if (!move) return fail('Your firm cannot move there from here.')
  const { tier, price, tooMany } = move
  if (tooMany > 0) return fail(`The ${tier.name} has too few seats. ${tooMany} of your team must leave first.`)
  const paid = payFromFirm(state, price, `Not enough cash for the ${tier.name}.`)
  if (!paid.ok) return paid
  const moved = { ...paid.state, office: { ...state.office, tierId: tier.id, installedIds: getFittingGear(state, tier) } }
  return ok(record(moved, { kind: 'officeMoved', subjectId: tier.id, label: tier.name }))
}

/** Moves one step up the road. Staff and equipment move along. */
export function upgradeOffice(state: GameState): ActionResult {
  const next = getNextOfficeTier(state)
  return next ? moveOffice(state, next.id) : fail('You already have the best office.')
}

/** Moves one step back down the road and returns part of the price. */
export function downgradeOffice(state: GameState): ActionResult {
  const previous = getPreviousOfficeTier(state)
  return previous ? moveOffice(state, previous.id) : fail('This is already the smallest office.')
}

/** The way back for a firm that has nothing left. */
export function takeRescueLoan(state: GameState): ActionResult {
  if (!isFeatureOn('rescueLoan')) return fail(OFF)
  const offer = getRescueOffer(state)
  if (offer) return ok(applyRescue(state, offer))
  return fail(state.rescue ? 'You already had a rescue loan.' : 'The bank only helps firms that are broke.')
}

/**
 * Buys an item, or the next level of an item the player owns. A new item is
 * installed at once if it fits, and otherwise goes to storage. After the common levels it needs
 * a direction, and `kindId` picks it.
 */
export function buyEquipment(state: GameState, itemId: string, kindId?: string): ActionResult {
  if (!(isFeatureOn('equipment') && isOn('equipment', itemId))) return fail(OFF)
  const item = EQUIPMENT_BY_ID.get(itemId)
  if (!item) return fail('Unknown equipment.')
  const level = getOwnedLevel(state, itemId)
  const before = getOwned(state, itemId)?.kindId
  const needsKind = level >= item.levels.length && before === undefined && isFeatureOn('gearKinds')
  const picked = needsKind ? kindId : before
  if (needsKind && item.kinds?.length && !item.kinds.some(({ id }) => id === picked)) {
    return fail(`Pick a direction for ${item.name} first.`)
  }
  const next = getGearLevels(item, picked)[level]
  if (!next) return fail(`${item.name} is already at the top level.`)
  const paid = payFromFirm(state, next.cost, `Not enough cash for ${item.name} level ${level + 1}.`)
  if (!paid.ok) return paid

  const { owned, installedIds } = state.office
  const { used, total } = getSlotUsage(state)
  const office: OfficeState =
    level > 0
      ? {
          ...state.office,
          owned: owned.map((o) => (o.itemId === itemId ? { ...o, level: level + 1, ...(picked && { kindId: picked }) } : o)),
        }
      : {
          ...state.office,
          owned: [...owned, { itemId, level: 1 }],
          installedIds: used + item.slots <= total ? [...installedIds, itemId] : installedIds,
        }
  return ok({ ...paid.state, office })
}

/** Lets the firm buy gear by itself. Null: only the player does. */
export function setGearShopping(state: GameState, wanted: Pick<GearShopping, 'share' | 'wishId'> | null): ActionResult {
  if (!isFeatureOn('gearShopping')) return fail(OFF)
  const { shopping, ...office } = state.office
  if (!wanted) return ok({ ...state, office })
  const { share, wishId } = wanted
  if (!GEAR_BUDGETS.includes(share)) return fail('Unknown budget.')
  if (!GEAR_WISHES.some(({ id }) => id === wishId)) return fail('Unknown wish.')
  return ok({ ...state, office: { ...office, shopping: { ...shopping, share, wishId } } })
}

/** Gives up the direction of an item for part of its price, so that another one can be picked. */
export function leaveEquipmentKind(state: GameState, itemId: string): ActionResult {
  const item = EQUIPMENT_BY_ID.get(itemId)
  const owned = getOwned(state, itemId)
  if (!item || !owned) return fail('Unknown equipment.')
  if (owned.kindId === undefined) return fail(`${item.name} has no direction yet.`)
  const common = item.levels.length
  const { firm } = state.accounts
  return ok({
    ...setAccount(state, { ...firm, cash: firm.cash + getResaleValue(item, owned, common) }),
    office: {
      ...state.office,
      owned: state.office.owned.map((o) => (o === owned ? { itemId, level: common } : o)),
    },
  })
}

export function toggleEquipmentInstalled(state: GameState, itemId: string): ActionResult {
  const item = EQUIPMENT_BY_ID.get(itemId)
  if (!item) return fail('Unknown equipment.')
  if (getOwnedLevel(state, itemId) === 0) return fail(`You do not own ${item.name}.`)

  const { installedIds } = state.office
  if (isInstalled(state, itemId)) {
    return ok({
      ...state,
      office: { ...state.office, installedIds: installedIds.filter((id) => id !== itemId) },
    })
  }
  const { used, total } = getSlotUsage(state)
  if (used + item.slots > total) return fail(`Not enough free slots for ${item.name}.`)
  return ok({ ...state, office: { ...state.office, installedIds: [...installedIds, itemId] } })
}

export function sellEquipment(state: GameState, itemId: string): ActionResult {
  const item = EQUIPMENT_BY_ID.get(itemId)
  if (!item) return fail('Unknown equipment.')
  const sold = getOwned(state, itemId)
  if (!sold) return fail(`You do not own ${item.name}.`)
  const { firm } = state.accounts
  return ok({
    ...setAccount(state, { ...firm, cash: firm.cash + getResaleValue(item, sold) }),
    office: {
      ...state.office,
      owned: state.office.owned.filter((o) => o.itemId !== itemId),
      installedIds: state.office.installedIds.filter((id) => id !== itemId),
    },
  })
}
