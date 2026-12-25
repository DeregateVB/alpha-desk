import { EQUIPMENT } from '../../data/equipment'
import { OFFICE_TIERS } from '../../data/offices'
import type { EquipmentItem, GameState, OfficeTier, SlotUsage } from '../../types/game'
import { getOfficeManager } from '../housekeeping'
import { getModifiers, getSourceModifiers } from '../modifiers'
import {
  countSeatedStaff,
  countTooMany,
  getFittingGear,
  getNextOfficeTier,
  getOfficeRefund,
  getOfficeTier,
  getOwnedLevel,
  getPreviousOfficeTier,
  getResaleValue,
  getSlotUsage,
  getStaffSlots,
  isInstalled,
} from '../office'
import { getCloseness, getSeatResearch, getSeatXp } from '../seating'
import { canDo } from '../staffTasks'
import { isFeatureOn, onlyOn } from '../switches'
import type { UpkeepBreakdown } from '../upkeep'
import { getUpkeepBreakdown } from '../upkeep'
import type { BonusView } from './bonuses'
import { getBonusViews } from './bonuses'
import { toPercent } from './desk'
import { getHudView } from './market'

/** The office, its gear and its seats. */

export interface OfficeTierView {
  id: string
  name: string
  description: string
  spriteId: string
  cost: number
  rentPerMinute: number
  staffSlots: number
  equipmentSlots: number
  bonuses: BonusView[]
  status: 'past' | 'current' | 'next' | 'later'
}

export interface OfficeUpgradeView {
  cost: number
  canUpgrade: boolean
  blockedReason: string | null
  /** Running costs and coverage if the player moved now. */
  upkeepPerMinute: number
  overheadCoverage: number
}

export interface OfficeDowngradeView {
  name: string
  refund: number
  canMove: boolean
  blockedReason: string | null
  /** Pieces of gear that lose their slot. */
  toStorage: number
  /** Running costs if the player moved now. */
  upkeepPerMinute: number
}

export interface EquipmentView {
  id: string
  name: string
  description: string
  spriteId: string
  slots: number
  /** 0 when not owned. */
  level: number
  maxLevel: number
  installed: boolean
  /** Whether there is room to install it now. */
  fits: boolean
  /** Of the current level. Empty and 0 when not owned. */
  bonuses: BonusView[]
  upkeepPerMinute: number
  resaleValue: number
  /** Null at the top level. */
  next: {
    level: number
    cost: number
    upkeepPerMinute: number
    bonuses: BonusView[]
    canBuy: boolean
  } | null
}

export interface BonusRow {
  label: string
  dormant: boolean
  staff: BonusView
  office: BonusView
  equipment: BonusView
  total: BonusView
}

export interface SeatView {
  key: string
  names: [string, string]
  /** 0 to 1: how well they know each other's way of working. */
  closeness: number
  effects: string[]
}

export interface OfficeTabView {
  current: OfficeTierView
  tiers: OfficeTierView[]
  /** Null in the best office. */
  upgrade: OfficeUpgradeView | null
  /** Null in the first office. */
  downgrade: OfficeDowngradeView | null
  seats: SlotUsage
  slots: SlotUsage
  /** 0 to 1. */
  cleanliness: number
  cleaners: number
  /** Someone decides about cleaners. */
  hasOfficeManager: boolean
  /** Who sits together, and what it brings now. */
  seating: SeatView[]
  installed: { id: string; name: string; slots: number }[]
  equipment: EquipmentView[]
  upkeep: UpkeepBreakdown
  dividendsPerMinute: number
  overheadCoverage: number
  bonusRows: BonusRow[]
}

export function getOfficeTabView(state: GameState): OfficeTabView {
  const hud = getHudView(state)
  const slots = getSlotUsage(state)
  const currentIndex = OFFICE_TIERS.indexOf(getOfficeTier(state))
  const tiers = OFFICE_TIERS.map((tier, index) => getTierView(tier, index - currentIndex))
  const equipment = onlyOn('equipment', EQUIPMENT).map((item) => getEquipmentView(state, item, slots))
  return {
    current: getTierView(getOfficeTier(state), 0),
    tiers,
    upgrade: getUpgradeView(state),
    downgrade: getDowngradeView(state),
    seats: { used: countSeatedStaff(state), total: getStaffSlots(state) },
    slots,
    cleanliness: state.office.housekeeping.cleanliness,
    cleaners: state.office.housekeeping.cleaners,
    hasOfficeManager: getOfficeManager(state) !== undefined,
    seating: getSeating(state),
    installed: equipment.filter((item) => item.installed),
    equipment,
    upkeep: getUpkeepBreakdown(state),
    dividendsPerMinute: hud.dividendsPerMinute,
    overheadCoverage: hud.overheadCoverage,
    bonusRows: getBonusRows(state),
  }
}

function getSeating(state: GameState): SeatView[] {
  if (!isFeatureOn('seating')) return []
  return state.office.seats.flatMap((pair) => {
    const [a, b] = pair.ids.map((id) => state.staff.find((member) => member.id === id))
    if (!a || !b) return []
    const effects = [a, b].flatMap((member) => {
      const other = member === a ? b : a
      const xp = getSeatXp(state, member) - 1
      const help = canDo(member, 'advise') && canDo(other, 'trade') && member.accountId === other.accountId
      const research = help ? getSeatResearch(state, member.id, other.id) - 1 : 0
      return [
        ...(xp > 0 ? [`${member.name} learns ${toPercent(xp)}% faster`] : []),
        ...(research > 0 ? [`${member.name} helps ${other.name} ${toPercent(research)}% more`] : []),
      ]
    })
    return [{ key: pair.ids.join(':'), names: [a.name, b.name], closeness: getCloseness(pair, state.tick), effects }]
  })
}

function getTierView(tier: OfficeTier, offset: number): OfficeTierView {
  const { modifiers, ...rest } = tier
  let status: OfficeTierView['status'] = offset < 0 ? 'past' : 'later'
  if (offset === 0) status = 'current'
  if (offset === 1) status = 'next'
  return { ...rest, bonuses: getBonusViews(modifiers ?? {}), status }
}

function getUpgradeView(state: GameState): OfficeUpgradeView | null {
  const next = getNextOfficeTier(state)
  if (!next) return null
  const after = getHudView({ ...state, office: { ...state.office, tierId: next.id } })
  const canUpgrade = state.accounts.firm.cash >= next.cost
  return {
    cost: next.cost,
    canUpgrade,
    blockedReason: canUpgrade ? null : 'Not enough cash',
    upkeepPerMinute: after.upkeepPerMinute,
    overheadCoverage: after.overheadCoverage,
  }
}

function getDowngradeView(state: GameState): OfficeDowngradeView | null {
  const previous = getPreviousOfficeTier(state)
  if (!previous) return null
  const installedIds = getFittingGear(state, previous)
  const tooMany = countTooMany(state, previous)
  const after = { ...state, office: { ...state.office, tierId: previous.id, installedIds } }
  return {
    name: previous.name,
    refund: getOfficeRefund(state),
    canMove: tooMany === 0,
    blockedReason:
      tooMany === 0
        ? null
        : `${tooMany} of your team must leave first. It has ${previous.staffSlots} seats.`,
    toStorage: state.office.installedIds.length - installedIds.length,
    upkeepPerMinute: getUpkeepBreakdown(after).total,
  }
}

function getEquipmentView(state: GameState, item: EquipmentItem, slots: SlotUsage): EquipmentView {
  const level = getOwnedLevel(state, item.id)
  const current = item.levels[level - 1]
  const next = item.levels[level]
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    spriteId: item.spriteId,
    slots: item.slots,
    level,
    maxLevel: item.levels.length,
    installed: isInstalled(state, item.id),
    fits: slots.used + item.slots <= slots.total,
    bonuses: getBonusViews(current?.modifiers ?? {}),
    upkeepPerMinute: current?.upkeepPerMinute ?? 0,
    resaleValue: getResaleValue(item, level),
    next: next
      ? {
          level: level + 1,
          cost: next.cost,
          upkeepPerMinute: next.upkeepPerMinute,
          bonuses: getBonusViews(next.modifiers),
          canBuy: state.accounts.firm.cash >= next.cost,
        }
      : null,
  }
}

function getBonusRows(state: GameState): BonusRow[] {
  const staff = getBonusViews(getSourceModifiers(state, 'staff', 'closeTeam'))
  const office = getBonusViews(getSourceModifiers(state, 'office'))
  const equipment = getBonusViews(getSourceModifiers(state, 'equipment'))
  return getBonusViews(getModifiers(state)).flatMap((total, i) => {
    const [fromStaff, fromOffice, fromEquipment] = [staff[i], office[i], equipment[i]]
    if (!fromStaff || !fromOffice || !fromEquipment) return []
    return {
      label: total.label,
      dormant: total.dormant,
      staff: fromStaff,
      office: fromOffice,
      equipment: fromEquipment,
      total,
    }
  })
}
