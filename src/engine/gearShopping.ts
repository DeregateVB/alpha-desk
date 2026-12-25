import { GEAR_SHOP_SKILL, GEAR_WISH_WEIGHT, MAX_SKILL, TICKS_PER_DAY, GEAR_REVIEW_DAYS } from '../data/config'
import { EQUIPMENT } from '../data/equipment'
import { GEAR_EFFECT_SIGNS, GEAR_WISHES } from '../data/gearShopping'
import type { EquipmentItem, EquipmentLevel, GameModifiers, GameState } from '../types/game'
import { FIRM_ID } from './accounts'
import { buyEquipment } from './actions/office'
import { decide } from './decision'
import { getOfficeManager } from './housekeeping'
import { getGearLevels, getOwned, getSlotUsage, isInstalled } from './office'
import { getSpendable } from './reserve'
import { getEffectiveness } from './staffMember'
import { onlyOn } from './switches'

/**
 * Buys gear by itself, within what the player allows for one purchase. The office manager picks,
 * and a small firm without one picks worse. Nobody ever picks a direction: that stays with the player.
 */

export interface GearOffer {
  item: EquipmentItem
  level: number
  cost: number
}

/** What could be bought now and used at once, whatever it costs. */
export function getGearOffers(state: GameState): GearOffer[] {
  const { used, total } = getSlotUsage(state)
  return onlyOn('equipment', EQUIPMENT).flatMap((item) => {
    const owned = getOwned(state, item.id)
    if (owned ? !isInstalled(state, item.id) : used + item.slots > total) return []
    const level = owned?.level ?? 0
    // Without a direction the list ends at the common levels, so nothing here can pick one.
    const next = getGearLevels(item, owned?.kindId)[level]
    return next ? [{ item, level: level + 1, cost: next.cost }] : []
  })
}

/** How much better a level is than the one before, in the eyes of somebody with this wish. */
function getGain(before: EquipmentLevel | undefined, after: EquipmentLevel, likes: readonly string[]): number {
  return (Object.entries(GEAR_EFFECT_SIGNS) as [keyof GameModifiers, 1 | -1][]).reduce((sum, [key, sign]) => {
    const neutral = key === 'moraleOffset' ? 0 : 1
    const change = (after.modifiers[key] ?? neutral) - (before?.modifiers[key] ?? neutral)
    return sum + sign * change * (likes.includes(key) ? GEAR_WISH_WEIGHT : 1)
  }, 0)
}

export function shopForGear(state: GameState): GameState {
  const { shopping, housekeeping } = state.office
  if (!shopping || state.tick % (GEAR_REVIEW_DAYS * TICKS_PER_DAY) !== 0) return state
  const budget = getSpendable(state, FIRM_ID) * shopping.share
  const likes = GEAR_WISHES.find(({ id }) => id === shopping.wishId)?.likes ?? []
  const offers = getGearOffers(state)
    .filter(({ cost }) => cost <= budget)
    .map((offer) => {
      const levels = getGearLevels(offer.item, getOwned(state, offer.item.id)?.kindId)
      const after = levels[offer.level - 1]
      return { offer, value: after ? getGain(levels[offer.level - 2], after, likes) / offer.cost : 0 }
    })
  const scale = Math.max(0, ...offers.map(({ value }) => value))
  if (scale <= 0) return state
  const manager = getOfficeManager(state)
  const { picked, rngState } = decide(
    housekeeping.rngState,
    offers.filter(({ value }) => value > 0).map(({ offer, value }) => ({ choice: offer, value: value / scale, scale: 1 })),
    manager ? Math.min(MAX_SKILL, getEffectiveness(manager) * MAX_SKILL) : GEAR_SHOP_SKILL,
  )
  const next = { ...state, office: { ...state.office, housekeeping: { ...housekeeping, rngState } } }
  if (!picked) return next
  const { item, level } = picked.choice
  const bought = buyEquipment(next, item.id)
  if (!bought.ok) return next
  const { office } = bought.state
  return { ...bought.state, office: { ...office, shopping: { ...shopping, last: { itemId: item.id, level, tick: state.tick } } } }
}
