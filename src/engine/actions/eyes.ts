import { EYE_SOURCES_BY_ID } from '../../data/eyes'
import type { EyeField, GameState, OwnedEye } from '../../types/game'
import { getEyeLevel, getNextEyeLevel, getOwnedEye, getVisibleStocks } from '../eyes'
import { isFeatureOn } from '../switches'
import type { ActionResult } from './shared'
import { fail, OFF, ok, payFromFirm } from './shared'

/** Pictures from above: which source the firm owns, and where it looks. */

const setEye = (state: GameState, sourceId: string, eye: OwnedEye): GameState => ({
  ...state,
  eyes: { ...state.eyes, [sourceId]: eye },
})

/** Buys a source, or the next level of it. */
export function buyEye(state: GameState, sourceId: string): ActionResult {
  if (!isFeatureOn('eyes')) return fail(OFF)
  if (!EYE_SOURCES_BY_ID.has(sourceId)) return fail('Unknown pictures.')
  const next = getNextEyeLevel(state, sourceId)
  if (!next) return fail('There is nothing better yet.')
  const paid = payFromFirm(state, next.cost, `Not enough cash for: ${next.name}.`)
  if (!paid.ok) return paid
  const old = getOwnedEye(state, sourceId) ?? { level: 0, fields: [], record: { trades: 0, good: 0, money: 0, paid: 0 } }
  return ok(setEye(paid.state, sourceId, { ...old, level: old.level + 1 }))
}

/** Looks at one more industry, or at another one instead of `insteadOf`. */
export function watchIndustry(state: GameState, sourceId: string, sector: string, insteadOf?: string): ActionResult {
  if (!isFeatureOn('eyes')) return fail(OFF)
  const source = EYE_SOURCES_BY_ID.get(sourceId)
  const eye = getOwnedEye(state, sourceId)
  if (!source || !eye) return fail('You do not have these pictures yet.')
  if (eye.fields.some((field) => field.sector === sector)) return fail('You have pictures of it already.')
  if (getVisibleStocks(state, source, sector).length === 0) return fail('There is nothing to see from above.')
  const fresh: EyeField = { sector, sinceTick: state.tick }
  const isSwap = eye.fields.some((field) => field.sector === insteadOf)
  if (!isSwap && eye.fields.length >= getEyeLevel(eye).fields) return fail('It cannot look at more industries at the same time.')
  const fields = isSwap ? eye.fields.map((field) => (field.sector === insteadOf ? fresh : field)) : [...eye.fields, fresh]
  return ok(setEye(state, sourceId, { ...eye, fields }))
}

/** Nobody pays for pictures that nobody takes. */
export function stopWatching(state: GameState, sourceId: string, sector: string): ActionResult {
  const eye = getOwnedEye(state, sourceId)
  if (!eye?.fields.some((field) => field.sector === sector)) return fail('Nobody looks there.')
  return ok(setEye(state, sourceId, { ...eye, fields: eye.fields.filter((field) => field.sector !== sector) }))
}
