import { formatDuration } from '../afk'
import { TICKS_PER_DAY } from '../../data/config'
import { EQUIPMENT, EQUIPMENT_BY_ID } from '../../data/equipment'
import { GEAR_BUDGETS, GEAR_WISHES, type GearWish } from '../../data/gearShopping'
import { OFFICES, OFFICE_TIERS } from '../../data/offices'
import type { EquipmentItem, EquipmentLevel, FloorPlan, GameState, OfficeTier, SlotUsage } from '../../types/game'
import { FIRM_ID } from '../accounts'
import { getSpendable } from '../reserve'
import { getOfficeManager } from '../housekeeping'
import { getModifiers, getSourceModifiers } from '../modifiers'
import {
  countSeatedStaff,
  countTooMany,
  getFittingGear,
  getGearLevels,
  getNextOfficeTier,
  getOfficeMoves,
  getOfficeRefund,
  getOfficeTier,
  getStepOf,
  getOwned,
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
  /** Null without rooms to plan. */
  plan: FloorPlan | null
  bonuses: BonusView[]
  /** `choice`: the player could move there now, but it is not the next step of the road. */
  status: 'past' | 'current' | 'next' | 'choice' | 'later'
}

/** An office beside the road that the player could move to now. */
export interface OfficeChoiceView {
  tier: OfficeTierView
  /** Of the move. Below 0: this much comes back. */
  price: number
  canMove: boolean
  blockedReason: string | null
  /** Pieces of gear that lose their slot. */
  toStorage: number
  /** Running costs if the player moved now. */
  upkeepPerMinute: number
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
  /** An entry of `GEAR_THEMES`. */
  theme: string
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
  /** Null at the top level, and while a direction has to be picked. */
  next: GearLevelView | null
  /** The way it went. */
  kind: { id: string; name: string; description: string; refund: number } | null
  /** Ways it could go now. Empty before the last common level, and once one is picked. */
  directions: { id: string; name: string; description: string; next: GearLevelView; top: { level: number; bonuses: BonusView[] } }[]
}

export interface GearLevelView {
  level: number
  cost: number
  upkeepPerMinute: number
  bonuses: BonusView[]
  canBuy: boolean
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
  /** Every other move there is now. */
  choices: OfficeChoiceView[]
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
  /** How long the cash pays what dividends do not. Null if they pay it all. */
  cashLasts: string | null
  dividendsPerMinute: number
  overheadCoverage: number
  bonusRows: BonusRow[]
  /** Null while it is switched off. */
  shopping: GearShoppingView | null
}

export interface GearShoppingView {
  /** 0: only the player buys. */
  share: number
  wishId: string
  /** For one purchase now. */
  atMost: number
  /** The office manager. Null for a firm without one. */
  buyer: string | null
  last: { name: string; level: number; daysAgo: number } | null
  budgets: readonly number[]
  wishes: readonly GearWish[]
}

function getGearShoppingView(state: GameState): GearShoppingView | null {
  if (!isFeatureOn('gearShopping') || !isFeatureOn('equipment')) return null
  const { share = 0, wishId = GEAR_WISHES[0]?.id ?? '', last } = state.office.shopping ?? {}
  return {
    share,
    wishId,
    atMost: getSpendable(state, FIRM_ID) * share,
    buyer: getOfficeManager(state)?.name ?? null,
    last: last
      ? {
          name: EQUIPMENT_BY_ID.get(last.itemId)?.name ?? last.itemId,
          level: last.level,
          daysAgo: (state.tick - last.tick) / TICKS_PER_DAY,
        }
      : null,
    budgets: GEAR_BUDGETS,
    wishes: GEAR_WISHES,
  }
}

export function getOfficeTabView(state: GameState): OfficeTabView {
  const hud = getHudView(state)
  const slots = getSlotUsage(state)
  const current = getOfficeTier(state)
  const choices = getChoices(state)
  const tiers = (isFeatureOn('officeChoices') ? OFFICES : OFFICE_TIERS).map((tier) => getTierView(tier, getStatus(state, tier)))
  const equipment = onlyOn('equipment', EQUIPMENT).map((item) => getEquipmentView(state, item, slots))
  return {
    current: getTierView(current, 'current'),
    tiers,
    upgrade: getUpgradeView(state),
    downgrade: getDowngradeView(state),
    choices,
    seats: { used: countSeatedStaff(state), total: getStaffSlots(state) },
    slots,
    cleanliness: state.office.housekeeping.cleanliness,
    cleaners: state.office.housekeeping.cleaners,
    hasOfficeManager: getOfficeManager(state) !== undefined,
    shopping: getGearShoppingView(state),
    seating: getSeating(state),
    installed: equipment.filter((item) => item.installed),
    equipment,
    upkeep: getUpkeepBreakdown(state),
    cashLasts: getCashLasts(state, getUpkeepBreakdown(state).total - hud.dividendsPerMinute),
    dividendsPerMinute: hud.dividendsPerMinute,
    overheadCoverage: hud.overheadCoverage,
    bonusRows: getBonusRows(state),
  }
}

function getCashLasts(state: GameState, shortPerMinute: number): string | null {
  return shortPerMinute > 0 ? formatDuration((Math.max(0, state.accounts.firm.cash) / shortPerMinute) * 60) : null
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

function getStatus(state: GameState, tier: OfficeTier): OfficeTierView['status'] {
  const current = getOfficeTier(state)
  if (tier.id === current.id) return 'current'
  if (tier.id === getNextOfficeTier(state)?.id) return 'next'
  const offset = getStepOf(tier) - getStepOf(current)
  if (offset < 0) return 'past'
  return offset > 1 ? 'later' : 'choice'
}

function getChoices(state: GameState): OfficeChoiceView[] {
  const others = [getNextOfficeTier(state)?.id, getPreviousOfficeTier(state)?.id]
  return getOfficeMoves(state)
    .filter(({ tier, kind }) => kind !== 'down' && !others.includes(tier.id))
    .map(({ tier, price, tooMany }) => {
      const installedIds = getFittingGear(state, tier)
      const blockedReason =
        tooMany > 0
          ? `${tooMany} of your team must leave first. It has ${tier.staffSlots} seats.`
          : state.accounts.firm.cash < price
            ? 'Not enough cash'
            : null
      return {
        tier: getTierView(tier, 'choice'),
        price,
        canMove: blockedReason === null,
        blockedReason,
        toStorage: state.office.installedIds.length - installedIds.length,
        upkeepPerMinute: getUpkeepBreakdown({ ...state, office: { ...state.office, tierId: tier.id, installedIds } }).total,
      }
    })
}

function getTierView(tier: OfficeTier, status: OfficeTierView['status']): OfficeTierView {
  const { modifiers, plan = null, ...rest } = tier
  return { ...rest, plan: isFeatureOn('rooms') ? plan : null, bonuses: getBonusViews(modifiers ?? {}), status }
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
  const owned = getOwned(state, item.id)
  const kinds = isFeatureOn('gearKinds') ? (item.kinds ?? []) : []
  const levels = getGearLevels(item, owned?.kindId)
  const level = Math.min(owned?.level ?? 0, levels.length)
  const current = levels[level - 1]
  const getNext = (next: EquipmentLevel | undefined): GearLevelView | null =>
    next
      ? {
          level: level + 1,
          cost: next.cost,
          upkeepPerMinute: next.upkeepPerMinute,
          bonuses: getBonusViews(next.modifiers),
          canBuy: state.accounts.firm.cash >= next.cost,
        }
      : null
  const kind = kinds.find(({ id }) => id === owned?.kindId)
  const isAtFork = level === item.levels.length && !kind
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    spriteId: item.spriteId,
    slots: item.slots,
    theme: item.theme,
    level,
    maxLevel: item.levels.length + (kinds[0]?.levels.length ?? 0),
    installed: isInstalled(state, item.id),
    fits: slots.used + item.slots <= slots.total,
    bonuses: getBonusViews(current?.modifiers ?? {}),
    upkeepPerMinute: current?.upkeepPerMinute ?? 0,
    resaleValue: owned ? getResaleValue(item, owned) : 0,
    next: getNext(levels[level]),
    kind:
      kind && owned
        ? { id: kind.id, name: kind.name, description: kind.description, refund: getResaleValue(item, owned, item.levels.length) }
        : null,
    directions: (isAtFork ? kinds : []).flatMap(({ id, name, description, levels: ways }) => {
      const next = getNext(ways[0])
      const top = { level: level + ways.length, bonuses: getBonusViews(ways.at(-1)?.modifiers ?? {}) }
      return next ? [{ id, name, description, next, top }] : []
    }),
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
