import type { AbilityId, Learner } from '../types/game'
import { getPerks } from './person'
import { isOn } from './switches'

/** Whether a perk lets this person do something that others cannot. */
export const hasAbility = (person: Pick<Learner, 'traits' | 'perks'>, id: AbilityId): boolean =>
  isOn('ability', id) && getPerks(person).some(({ ability }) => ability === id)
