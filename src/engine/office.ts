import { EQUIPMENT_RESALE_SHARE, OFFICE_REFUND_SHARE } from '../data/config'
import { EQUIPMENT_BY_ID } from '../data/equipment'
import { OFFICES, OFFICE_TIERS } from '../data/offices'
import type {
  AccountId,
  EquipmentItem,
  EquipmentLevel,
  GameState,
  OfficeTier,
  OwnedEquipment,
  SlotUsage,
} from '../types/game'
import { FIRM_ID, FUND_ID, getEmployer } from './accounts'
import { isFeatureOn, isOn } from './switches'

/** Facts about the office and its gear, shared by stages, actions, modifiers and UI. */

export function getOfficeTier(state: Pick<GameState, 'office'>): OfficeTier {
  return OFFICES.find((tier) => tier.id === state.office.tierId) ?? OFFICE_TIERS[0]
}

/** How far up the road an office is, from 0. One beside the road has the step of its neighbour. */
export const getStepOf = ({ id, besideId = id }: OfficeTier): number =>
  Math.max(0, OFFICE_TIERS.findIndex((tier) => tier.id === besideId))

export const getOfficeStep = (state: Pick<GameState, 'office'>): number => getStepOf(getOfficeTier(state))

/** The next step of the road. Null on the last one. */
export function getNextOfficeTier(state: GameState): OfficeTier | null {
  return OFFICE_TIERS[getOfficeStep(state) + 1] ?? null
}

/** The way back down the road. A bridge leads back to the office it stands beside. Null in the first office. */
export function getPreviousOfficeTier(state: GameState): OfficeTier | null {
  const current = getOfficeTier(state)
  const step = getStepOf(current)
  const beside = OFFICE_TIERS[step]
  return (beside && beside.cost < current.cost ? beside : OFFICE_TIERS[step - 1]) ?? null
}

/** Cash that comes back for the current office when moving to a smaller one, or to another at the same price. */
export const getOfficeRefund = (state: GameState): number =>
  getOfficeTier(state).cost * OFFICE_REFUND_SHARE

export interface OfficeMove {
  tier: OfficeTier
  kind: 'up' | 'side' | 'down'
  /** What the player pays, less what comes back for the old office. Below 0 for a way down. */
  price: number
  /** People who would have to go first. */
  tooMany: number
}

/** Where the firm could move now: one step up, one step down, or to another office of the same step. */
export function getOfficeMoves(state: GameState): OfficeMove[] {
  const current = getOfficeTier(state)
  const step = getStepOf(current)
  const refund = getOfficeRefund(state)
  const open = isFeatureOn('officeChoices') ? OFFICES : OFFICE_TIERS
  return open.filter((tier) => tier !== current && Math.abs(getStepOf(tier) - step) <= 1).flatMap((tier): OfficeMove[] => {
    const kind = tier.cost > current.cost ? 'up' : tier.cost < current.cost ? 'down' : 'side'
    // Nothing comes back for the old office on the way up.
    const price = kind === 'up' ? tier.cost : kind === 'side' ? tier.cost - refund : -refund
    // A team that was too large before may still move up.
    const tooMany = tier.staffSlots < current.staffSlots ? countTooMany(state, tier) : 0
    return [{ tier, kind, price, tooMany }]
  })
}

/** People who must go before the team fits into an office. */
export const countTooMany = (state: GameState, tier: OfficeTier): number =>
  Math.max(0, countSeatedStaff(state) - tier.staffSlots)

/** Whose people work in the office. Other accounts, such as a factory, seat their own. */
export const OFFICE_ACCOUNTS: readonly AccountId[] = [FIRM_ID, FUND_ID]

/** People who need a seat. Whoever is on trial has a chair of their own. */
export const countSeatedStaff = (state: GameState): number =>
  state.staff.filter(
    ({ id, accountId }) => id !== state.trials.current?.person.id && OFFICE_ACCOUNTS.includes(getEmployer(accountId)),
  ).length

/** How many people the office seats. */
export const getStaffSlots = (state: GameState): number => getOfficeTier(state).staffSlots

export const isInstalled = (state: GameState, itemId: string): boolean =>
  state.office.installedIds.includes(itemId)

export const getOwned = (state: GameState, itemId: string): OwnedEquipment | undefined =>
  state.office.owned.find((owned) => owned.itemId === itemId)

/** All levels of an item, one after the other. The common ones only, as long as there is no kind. */
export function getGearLevels(item: EquipmentItem, kindId?: string): readonly EquipmentLevel[] {
  const kind = isFeatureOn('gearKinds') ? item.kinds?.find(({ id }) => id === kindId) : undefined
  return kind ? [...item.levels, ...kind.levels] : item.levels
}

/** 0 when the player does not own the item. */
export const getOwnedLevel = (state: GameState, itemId: string): number =>
  getOwned(state, itemId)?.level ?? 0

/** Installed gear that fits into an office. What was installed last goes to storage first. */
export function getFittingGear(state: GameState, tier: OfficeTier): string[] {
  let used = 0
  return state.office.installedIds.filter((id) => {
    const slots = EQUIPMENT_BY_ID.get(id)?.slots ?? 0
    if (used + slots > tier.equipmentSlots) return false
    used += slots
    return true
  })
}

export function getSlotUsage(state: GameState): SlotUsage {
  let used = 0
  for (const id of state.office.installedIds) used += EQUIPMENT_BY_ID.get(id)?.slots ?? 0
  return { used, total: getOfficeTier(state).equipmentSlots }
}

/** The current level of every installed item. */
export function getInstalledLevels(state: GameState): EquipmentLevel[] {
  if (!isFeatureOn('equipment')) return []
  return state.office.installedIds.flatMap((id) => {
    if (!isOn('equipment', id)) return []
    const item = EQUIPMENT_BY_ID.get(id)
    const owned = getOwned(state, id)
    if (!item || !owned) return []
    const levels = getGearLevels(item, owned.kindId)
    const level = levels[Math.min(owned.level, levels.length) - 1]
    return level ? [level] : []
  })
}

/** Cash returned for the levels above `from`, by what they cost. */
export function getResaleValue(item: EquipmentItem, { level, kindId }: OwnedEquipment, from = 0): number {
  const paid = getGearLevels(item, kindId).slice(from, level).reduce((sum, { cost }) => sum + cost, 0)
  return paid * EQUIPMENT_RESALE_SHARE
}
