import { EQUIPMENT_RESALE_SHARE } from '../data/config'
import { EQUIPMENT_BY_ID } from '../data/equipment'
import { OFFICE_TIERS } from '../data/offices'
import type {
  EquipmentItem,
  EquipmentLevel,
  GameState,
  OfficeTier,
  SlotUsage,
} from '../types/game'
import { FIRM_ID } from './accounts'

/** Facts about the office and its gear, shared by stages, actions, modifiers and UI. */

export function getOfficeTier(state: GameState): OfficeTier {
  return OFFICE_TIERS.find((tier) => tier.id === state.office.tierId) ?? OFFICE_TIERS[0]
}

/** Null in the best office. */
export function getNextOfficeTier(state: GameState): OfficeTier | null {
  return OFFICE_TIERS[OFFICE_TIERS.indexOf(getOfficeTier(state)) + 1] ?? null
}

/** People who need a seat. Other accounts, such as a factory, seat their own. */
export const countFirmStaff = (state: GameState): number =>
  state.staff.filter((member) => member.accountId === FIRM_ID).length

/** How many people the office seats. */
export const getStaffSlots = (state: GameState): number => getOfficeTier(state).staffSlots

export const isInstalled = (state: GameState, itemId: string): boolean =>
  state.office.installedIds.includes(itemId)

/** 0 when the player does not own the item. */
export const getOwnedLevel = (state: GameState, itemId: string): number =>
  state.office.owned.find((owned) => owned.itemId === itemId)?.level ?? 0

export function getSlotUsage(state: GameState): SlotUsage {
  let used = 0
  for (const id of state.office.installedIds) used += EQUIPMENT_BY_ID.get(id)?.slots ?? 0
  return { used, total: getOfficeTier(state).equipmentSlots }
}

/** The current level of every installed item. */
export function getInstalledLevels(state: GameState): EquipmentLevel[] {
  return state.office.installedIds.flatMap((id) => {
    const level = EQUIPMENT_BY_ID.get(id)?.levels[getOwnedLevel(state, id) - 1]
    return level ? [level] : []
  })
}

/** Cash returned for an item at `level`, from the price of all levels bought. */
export function getResaleValue(item: EquipmentItem, level: number): number {
  const paid = item.levels.slice(0, level).reduce((sum, { cost }) => sum + cost, 0)
  return paid * EQUIPMENT_RESALE_SHARE
}
