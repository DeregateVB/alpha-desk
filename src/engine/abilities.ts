import type { AbilityId } from '../types/game'
import { getPerks } from './person'
import { isOn } from './switches'

/** Whether a perk lets this person do something that others cannot. */
export const hasAbility = (person: Parameters<typeof getPerks>[0], id: AbilityId): boolean =>
  isOn('ability', id) && getPerks(person).some(({ ability }) => ability === id)
