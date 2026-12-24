import { EQUIPMENT_BY_ID } from '../data/equipment'
import type { AccountId, GameState, GoalArg } from '../types/game'
import { FIRM_ID } from './accounts'
import { getFundOffer } from './fund'
import type { GoalKindDefinition } from './goalKinds'
import { getNextOfficeTier, getOwnedLevel } from './office'
import { getJobSeekers } from './recruits'

/** What the trading firm can save for. Each entry can be deleted at any time. */

type Read = (state: GameState, args: readonly GoalArg[]) => { label: string; cost: number } | null

const forFirm = (read: Read): GoalKindDefinition => ({
  read: (state: GameState, accountId: AccountId, args: readonly GoalArg[]) =>
    accountId === FIRM_ID ? read(state, args) : null,
})

export const FIRM_GOALS = {
  /** Office. One step at a time, as when buying it by hand. */
  office: forFirm((state, [tierId]) => {
    const next = getNextOfficeTier(state)
    return next?.id === tierId && next ? { label: `Move to the ${next.name}`, cost: next.cost } : null
  }),
  /** Item and level, so that it is done once this level is bought. */
  gear: forFirm((state, [itemId, level]) => {
    const item = EQUIPMENT_BY_ID.get(String(itemId))
    const next = item?.levels[Number(level) - 1]
    if (!item || !next || getOwnedLevel(state, item.id) !== Number(level) - 1) return null
    return { label: level === 1 ? item.name : `${item.name}, level ${level}`, cost: next.cost }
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
