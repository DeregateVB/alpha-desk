import { SWITCHED_OFF, type FeatureId } from '../data/features'

/**
 * Turns features and single entries of a registry off, for testing the balance or
 * because they are not ready. Off is not the same as deleted: whatever a player has of
 * it stays in the save and does nothing until it is on again.
 *
 * Switches are like the numbers in `config.ts`: they belong to the program and not to a
 * game, so they are not in `GameState`. Only the start of a program and the dev tab
 * set them, never a stage or an action.
 *
 * This file knows no registry, so everything may import it. `switchList.ts` names them.
 */

/** Which registry an entry is from. */
export type SwitchKind =
  | 'feature'
  | 'role'
  | 'job'
  | 'task'
  | 'department'
  | 'perk'
  | 'ability'
  | 'event'
  | 'signal'
  | 'client'
  | 'course'
  | 'lifeGoal'
  | 'equipment'
  | 'room'
  | 'industry'
  | 'siteUpgrade'
  | 'mine'
  | 'freightOffer'
  | 'extraUse'
  | 'fund'

let off: ReadonlySet<string> = new Set(SWITCHED_OFF)

/** A new object whenever a switch changes, for whoever remembers a result that depends on them. */
export const getSwitches = (): ReadonlySet<string> => off

export const getSwitchKey = (kind: SwitchKind, id: string): string => `${kind}:${id}`

export const getSwitchedOff = (): string[] => [...off]

/** Replaces all switches at once. Without an argument, the game is as players get it. */
export function setSwitchedOff(keys: Iterable<string> = SWITCHED_OFF): void {
  off = new Set(keys)
}

/** Asked many times per tick, so the usual case of nothing being off costs nothing. */
export const isOn = (kind: SwitchKind, id: string): boolean =>
  off.size === 0 || !off.has(getSwitchKey(kind, id))

export const isFeatureOn = (id: FeatureId): boolean => isOn('feature', id)

/** The entries of a registry that may be offered or used now. */
export const onlyOn = <T extends { id: string }>(kind: SwitchKind, entries: readonly T[]): readonly T[] =>
  off.size === 0 ? entries : entries.filter(({ id }) => isOn(kind, id))

/** A source or a stage of a feature. While the feature is off, `otherwise` answers instead. */
export const whenOn =
  <A extends unknown[], R>(
    id: FeatureId,
    source: (...args: A) => R,
    otherwise: (...args: A) => R,
  ): ((...args: A) => R) =>
  (...args) =>
    isFeatureOn(id) ? source(...args) : otherwise(...args)
