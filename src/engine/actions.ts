import { ASSETS_BY_ID } from '../data/assets'
import { GAME_SPEEDS } from '../data/config'
import { EQUIPMENT_BY_ID } from '../data/equipment'
import { CANDIDATES_BY_ID } from '../data/staff'
import type {
  AssetId,
  GameSpeed,
  GameState,
  Holding,
  OfficeState,
  StaffAssignment,
  StaffMember,
} from '../types/game'
import { getModifiers } from './modifiers'
import {
  getNextOfficeTier,
  getOwnedLevel,
  getResaleValue,
  getSlotUsage,
  getStaffSlots,
  isInstalled,
} from './office'
import { createStaffMember, isValidAssignment } from './staffMember'
import { createInitialState } from './state'
import { maxAffordableShares, quoteBuy, quoteSell } from './trading'

/**
 * Every player-driven change to the game goes through here. Actions are pure:
 * they validate, then return a new state or an error, and never throw.
 */
export type ActionResult = { ok: true; state: GameState } | { ok: false; error: string }
export type TradeQuantity = number | 'max'

const ok = (state: GameState): ActionResult => ({ ok: true, state })
const fail = (error: string): ActionResult => ({ ok: false, error })
const isValidQuantity = (quantity: number) => Number.isFinite(quantity) && quantity > 0

export function buyAsset(state: GameState, assetId: AssetId, quantity: TradeQuantity): ActionResult {
  const def = ASSETS_BY_ID.get(assetId)
  const asset = state.assets[assetId]
  if (!def || !asset) return fail('Unknown asset.')

  const mods = getModifiers(state)
  const shares = quantity === 'max' ? maxAffordableShares(asset.price, state.cash, mods) : quantity
  if (quantity === 'max' && shares === 0) return fail(`Not enough cash for 1 ${def.ticker}.`)
  if (!isValidQuantity(shares)) return fail('Enter a quantity above zero.')

  const quote = quoteBuy(asset.price, shares, mods)
  if (quote.total > state.cash) return fail(`Not enough cash for ${shares} ${def.ticker}.`)

  const held: Holding = state.holdings[assetId] ?? { shares: 0, costBasis: 0 }
  return ok({
    ...state,
    cash: state.cash - quote.total,
    holdings: {
      ...state.holdings,
      [assetId]: { shares: held.shares + shares, costBasis: held.costBasis + quote.total },
    },
    stats: { ...state.stats, totalFees: state.stats.totalFees + quote.fee },
  })
}

export function sellAsset(state: GameState, assetId: AssetId, quantity: TradeQuantity): ActionResult {
  const def = ASSETS_BY_ID.get(assetId)
  const asset = state.assets[assetId]
  if (!def || !asset) return fail('Unknown asset.')

  const held = state.holdings[assetId]
  if (!held) return fail(`You hold no ${def.ticker}.`)
  const shares = quantity === 'max' ? held.shares : quantity
  if (!isValidQuantity(shares)) return fail('Enter a quantity above zero.')
  if (shares > held.shares) return fail(`You hold fewer than ${shares} ${def.ticker}.`)

  const quote = quoteSell(asset.price, shares, getModifiers(state))
  const costSold = held.costBasis * (shares / held.shares)
  const holdings = { ...state.holdings }
  if (shares === held.shares) delete holdings[assetId]
  else holdings[assetId] = { shares: held.shares - shares, costBasis: held.costBasis - costSold }

  return ok({
    ...state,
    cash: state.cash + quote.total,
    holdings,
    stats: {
      ...state.stats,
      totalFees: state.stats.totalFees + quote.fee,
      realizedPnl: state.stats.realizedPnl + quote.total - costSold,
    },
  })
}

export function toggleDrip(state: GameState, assetId: AssetId): ActionResult {
  const asset = state.assets[assetId]
  if (!asset) return fail('Unknown asset.')
  return ok({
    ...state,
    assets: { ...state.assets, [assetId]: { ...asset, dripEnabled: !asset.dripEnabled } },
  })
}

export function hireStaff(state: GameState, candidateId: string): ActionResult {
  const candidate = CANDIDATES_BY_ID.get(candidateId)
  if (!candidate) return fail('Unknown candidate.')
  if (state.staff.some((member) => member.id === candidateId)) {
    return fail(`${candidate.name} already works here.`)
  }
  if (state.staff.length >= getStaffSlots(state)) {
    return fail('Every seat is taken. A bigger office has room for more people.')
  }
  if (candidate.hireCost > state.cash) return fail(`Not enough cash to hire ${candidate.name}.`)
  return ok({
    ...state,
    cash: state.cash - candidate.hireCost,
    staff: [...state.staff, createStaffMember(candidate)],
  })
}

/** Unpaid costs stay on the books, so firing someone does not cancel their wages. */
export function fireStaff(state: GameState, staffId: string): ActionResult {
  const staff = state.staff.filter((member) => member.id !== staffId)
  if (staff.length === state.staff.length) return fail('Nobody by that name works here.')
  return ok({ ...state, staff })
}

export function assignStaff(
  state: GameState,
  staffId: string,
  assignment: StaffAssignment,
): ActionResult {
  if (!isValidAssignment(assignment)) return fail('Unknown assignment.')
  return updateStaff(state, staffId, (member) => ({ ...member, assignment }))
}

export function toggleStaffRest(state: GameState, staffId: string): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (member?.burnedOut) return fail(`${member.name} is burned out and has to recover first.`)
  return updateStaff(state, staffId, (m) => ({ ...m, resting: !m.resting }))
}

function updateStaff(
  state: GameState,
  staffId: string,
  change: (member: StaffMember) => StaffMember,
): ActionResult {
  if (!state.staff.some((member) => member.id === staffId)) {
    return fail('Nobody by that name works here.')
  }
  return ok({
    ...state,
    staff: state.staff.map((member) => (member.id === staffId ? change(member) : member)),
  })
}

/** Moves up one tier. Staff and equipment move along. */
export function upgradeOffice(state: GameState): ActionResult {
  const next = getNextOfficeTier(state)
  if (!next) return fail('You already have the best office.')
  if (next.cost > state.cash) return fail(`Not enough cash for the ${next.name}.`)
  return ok({
    ...state,
    cash: state.cash - next.cost,
    office: { ...state.office, tierId: next.id },
  })
}

/**
 * Buys an item, or the next level of an item the player owns. A new item is
 * installed at once if it fits, and otherwise goes to storage.
 */
export function buyEquipment(state: GameState, itemId: string): ActionResult {
  const item = EQUIPMENT_BY_ID.get(itemId)
  if (!item) return fail('Unknown equipment.')
  const level = getOwnedLevel(state, itemId)
  const next = item.levels[level]
  if (!next) return fail(`${item.name} is already at the top level.`)
  if (next.cost > state.cash) return fail(`Not enough cash for ${item.name} level ${level + 1}.`)

  const { owned, installedIds } = state.office
  const { used, total } = getSlotUsage(state)
  const office: OfficeState =
    level > 0
      ? {
          ...state.office,
          owned: owned.map((o) => (o.itemId === itemId ? { ...o, level: level + 1 } : o)),
        }
      : {
          ...state.office,
          owned: [...owned, { itemId, level: 1 }],
          installedIds: used + item.slots <= total ? [...installedIds, itemId] : installedIds,
        }
  return ok({ ...state, cash: state.cash - next.cost, office })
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
  const level = getOwnedLevel(state, itemId)
  if (level === 0) return fail(`You do not own ${item.name}.`)
  return ok({
    ...state,
    cash: state.cash + getResaleValue(item, level),
    office: {
      ...state.office,
      owned: state.office.owned.filter((o) => o.itemId !== itemId),
      installedIds: state.office.installedIds.filter((id) => id !== itemId),
    },
  })
}

export function setGameSpeed(state: GameState, speed: GameSpeed): ActionResult {
  if (!GAME_SPEEDS.includes(speed)) return fail('Unknown speed.')
  return ok({ ...state, speed })
}

export function resetGame(_state: GameState): ActionResult {
  return ok(createInitialState())
}
