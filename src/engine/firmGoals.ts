import { EQUIPMENT_BY_ID } from '../data/equipment'
import { EYE_SOURCES_BY_ID } from '../data/eyes'
import type { AccountId, GameState, GoalArg } from '../types/game'
import { FIRM_ID } from './accounts'
import { getNextEyeLevel, getOwnedEye } from './eyes'
import { getFundOffer } from './fund'
import type { GoalKindDefinition } from './goalKinds'
import { getGearLevels, getOfficeMoves, getOwned, getOwnedLevel } from './office'
import { getJobSeekers } from './recruits'
import { isFeatureOn } from './switches'

/** What the trading firm can save for. Each entry can be deleted at any time. */

type Read = (state: GameState, args: readonly GoalArg[]) => { label: string; cost: number } | null

const forFirm = (read: Read): GoalKindDefinition => ({
  read: (state: GameState, accountId: AccountId, args: readonly GoalArg[]) =>
    accountId === FIRM_ID ? read(state, args) : null,
})

export const FIRM_GOALS = {
  /** Office. One step at a time, or another one at the same price, as when buying it by hand. */
  office: forFirm((state, [tierId]) => {
    const move = getOfficeMoves(state).find(({ tier }) => tier.id === tierId)
    return move && move.price > 0 ? { label: `Move to the ${move.tier.name}`, cost: move.price } : null
  }),
  /** Item, level and direction, so that it is done once this level is bought. */
  gear: forFirm((state, [itemId, level, kindId]) => {
    const item = EQUIPMENT_BY_ID.get(String(itemId))
    if (!item || getOwnedLevel(state, item.id) !== Number(level) - 1) return null
    const owned = getOwned(state, item.id)?.kindId
    // The player went another way since.
    if (owned !== undefined && kindId !== undefined && owned !== kindId) return null
    const picked = owned ?? (typeof kindId === 'string' ? kindId : undefined)
    const next = getGearLevels(item, picked)[Number(level) - 1]
    if (!next) return null
    const name = item.kinds?.find(({ id }) => id === picked && Number(level) > item.levels.length)?.name ?? item.name
    return { label: level === 1 ? name : `${name}, level ${level}`, cost: next.cost }
  }),
  /** Source and level, so that it is done once this level is bought. */
  eye: forFirm((state, [sourceId, level]) => {
    const source = EYE_SOURCES_BY_ID.get(String(sourceId))
    const next = source && isFeatureOn('eyes') ? getNextEyeLevel(state, source.id) : null
    if (!source || !next || (getOwnedEye(state, source.id)?.level ?? 0) !== Number(level) - 1) return null
    return { label: `${next.name}: ${source.name.toLowerCase()}`, cost: next.cost }
  }),
  /** Person. A recruit who takes another job leaves the list. */
  colleague: forFirm((state, [personId]) => {
    if (state.staff.some(({ id }) => id === personId)) return null
    const person = getJobSeekers(state).find((seeker) => seeker.person.id === personId)?.person
    return person ? { label: `Hire ${person.name}`, cost: person.hireCost } : null
  }),
  /** The licence, also while investors do not trust the firm enough yet. */
  fund: forFirm((state) =>
    state.fund ? null : { label: 'Licence for a hedge fund', cost: getFundOffer(state).licence },
  ),
} satisfies Record<string, GoalKindDefinition>
