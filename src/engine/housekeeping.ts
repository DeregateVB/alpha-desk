import {
  CLEANER_WAGE_PER_MINUTE,
  CLEANLINESS_BURNOUT,
  CLEANLINESS_MORALE,
  CLEANLINESS_PER_DAY,
  CLEAN_OFFICE_VALUE,
  HOUSEKEEPING_REVIEW_DAYS,
  MAX_SKILL,
  PEOPLE_PER_CLEANER,
  SELF_CLEANING_TEAM,
  TICKS_PER_DAY,
  USUAL_CLEANLINESS,
} from '../data/config'
import type { GameModifiers, GameState, HousekeepingState, StaffMember } from '../types/game'
import { decide } from './decision'
import { countSeatedStaff, OFFICE_ACCOUNTS } from './office'
import { getPersonModifiers } from './person'
import { findPostHolder, getEffectiveness, getOutput } from './staffMember'
import { isFeatureOn } from './switches'

/**
 * How clean the office is, and the cleaners. The office manager decides how many
 * there are, and what is clean changes burnout and morale through the modifiers.
 * Without an office manager there are no cleaners, and people tidy up themselves.
 */

export const createHousekeeping = (seed: number): HousekeepingState => ({
  cleanliness: USUAL_CLEANLINESS,
  cleaners: 0,
  // Mixed, so that it does not follow the same numbers as the market.
  rngState: (seed ^ 0x2f6b4d17) >>> 0,
})

/** Who runs the office now. The best one, if there are several. */
export const getOfficeManager = (state: GameState): StaffMember | undefined =>
  findPostHolder(state, 'runOffice', OFFICE_ACCOUNTS)

export const getCleaningCosts = (state: GameState): number =>
  isFeatureOn('cleanliness') ? state.office.housekeeping.cleaners * CLEANER_WAGE_PER_MINUTE : 0

/** How many people one cleaner cleans up after under this manager. */
export const getPeoplePerCleaner = (manager: StaffMember): number =>
  PEOPLE_PER_CLEANER * getOutput(manager) * getPersonModifiers(manager).cleaningMult

/** Where this many cleaners bring the office in the end. */
export function getCleanlinessGoal(
  people: number,
  cleaners: number,
  manager: StaffMember | undefined,
): number {
  if (people === 0) return 1
  const alone = USUAL_CLEANLINESS * Math.min(1, SELF_CLEANING_TEAM / people)
  if (!manager) return alone
  return alone + (1 - alone) * Math.min(1, (cleaners * getPeoplePerCleaner(manager)) / people)
}

export const getCleanlinessModifiers = (state: GameState) =>
  getModifiersAt(state.office.housekeeping.cleanliness)

function getModifiersAt(cleanliness: number): Pick<GameModifiers, 'burnoutRateMult' | 'moraleOffset'> {
  const above = cleanliness - USUAL_CLEANLINESS
  return {
    burnoutRateMult: 1 - above * CLEANLINESS_BURNOUT,
    moraleOffset: above * CLEANLINESS_MORALE,
  }
}

/** What the office manager and the cleaners change about the team, compared with an office without them. */
export function getCleaningGain(state: GameState): { slowerBurnout: number; morale: number } {
  const now = getCleanlinessModifiers(state)
  const alone = getModifiersAt(getCleanlinessGoal(countSeatedStaff(state), 0, undefined))
  return {
    slowerBurnout: 1 - now.burnoutRateMult / alone.burnoutRateMult,
    morale: now.moraleOffset - alone.moraleOffset,
  }
}

/** Every number of cleaners that could make sense, compared with what there is. */
function chooseCleaners(
  { cleaners, rngState }: HousekeepingState,
  people: number,
  manager: StaffMember,
): { cleaners: number; rngState: number } {
  const worth = (count: number) =>
    getCleanlinessGoal(people, count, manager) * people * CLEAN_OFFICE_VALUE -
    count * CLEANER_WAGE_PER_MINUTE
  const most = Math.max(cleaners, 2 * Math.ceil(people / PEOPLE_PER_CLEANER))
  const options = Array.from({ length: most + 1 }, (_, count) => ({
    choice: count,
    value: worth(count) - worth(cleaners),
    // A bigger change is harder to judge.
    scale: Math.abs(count - cleaners) * CLEANER_WAGE_PER_MINUTE,
  })).filter(({ choice }) => choice !== cleaners)
  const { picked, rngState: next } = decide(rngState, options, getEffectiveness(manager) * MAX_SKILL)
  return { cleaners: picked?.choice ?? cleaners, rngState: next }
}

/** Once per market day: the office gets cleaner or dirtier, and cleaners come and go. */
export function runHousekeeping(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const people = countSeatedStaff(state)
  const manager = getOfficeManager(state)
  let { housekeeping } = state.office
  if (!manager && housekeeping.cleaners > 0) housekeeping = { ...housekeeping, cleaners: 0 }
  if (manager && state.tick % (HOUSEKEEPING_REVIEW_DAYS * TICKS_PER_DAY) === 0) {
    housekeeping = { ...housekeeping, ...chooseCleaners(housekeeping, people, manager) }
  }
  const goal = getCleanlinessGoal(people, housekeeping.cleaners, manager)
  const cleanliness =
    housekeeping.cleanliness + (goal - housekeeping.cleanliness) * CLEANLINESS_PER_DAY
  return { ...state, office: { ...state.office, housekeeping: { ...housekeeping, cleanliness } } }
}
