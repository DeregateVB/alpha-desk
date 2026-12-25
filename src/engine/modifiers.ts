import { ALONE_BURNOUT, CLOSE_TEAM_SIZE } from '../data/config'
import { SKILL_BUFFS } from '../data/staff'
import type { GameModifiers, GameState } from '../types/game'
import { getMainStaff } from './accounts'
import { getMachineModifiers } from './engineering'
import { getFirmChoice } from './eventChoices'
import { getCleanlinessModifiers } from './housekeeping'
import { getInstalledLevels, getOfficeTier } from './office'
import { getFirmContributions } from './person'
import { rememberWhile } from './remember'
import { stackModifiers } from './stacking'
import { getOutput, getSkillEntries, isWorking } from './staffMember'
import { isFeatureOn } from './switches'

export const BASE_MODIFIERS: Readonly<GameModifiers> = {
  slippageMult: 1,
  feeMult: 1,
  clumsyMult: 1,
  dividendYieldMult: 1,
  bookLimitMult: 1,
  traderXpMult: 1,
  analystXpMult: 1,
  burnoutRateMult: 1,
  moraleOffset: 0,
  macroLeadTimeTicks: 0,
  automationTickSpeedMult: 1,
}

/** Plain sums, such as seconds. Every other key is a factor, stacked by `stacking.ts`. */
export const OFFSET_KEYS: ReadonlySet<keyof GameModifiers> = new Set(['macroLeadTimeTicks', 'moraleOffset'])
const MODIFIER_KEYS = Object.keys(BASE_MODIFIERS) as (keyof GameModifiers)[]

/** Reads state and returns one contribution per bonus-giving item. */
export type ModifierSource = (state: GameState) => readonly Partial<GameModifiers>[]

/** Each skill of everyone at work, scaled by skill, morale and burnout, and their perks. */
const staffModifiers: ModifierSource = (state) =>
  // An extra team keeps what it is good at to itself.
  getMainStaff(state.staff).filter(isWorking).flatMap((member) => {
    const output = getOutput(member)
    const skills = getSkillEntries(member).map(([skill, value]) => {
      const contribution: Partial<GameModifiers> = {}
      for (const key of MODIFIER_KEYS) {
        const atFullSkill = SKILL_BUFFS[skill][key]
        if (atFullSkill === undefined) continue
        const change = atFullSkill * value * output
        contribution[key] = OFFSET_KEYS.has(key) ? change : 1 + change
      }
      return contribution
    })
    return [...skills, ...getFirmContributions(member)]
  })

const officeModifiers: ModifierSource = (state) => {
  const { modifiers } = getOfficeTier(state)
  return [...(modifiers ? [modifiers] : []), ...(isFeatureOn('cleanliness') ? [getCleanlinessModifiers(state)] : [])]
}

const equipmentModifiers: ModifierSource = (state) =>
  getInstalledLevels(state).map((level) => level.modifiers)

/** People in a small team look after each other, and nobody asks too much of them. */
const closeTeamModifiers: ModifierSource = ({ staff }) => {
  const missing = Math.max(0, CLOSE_TEAM_SIZE - Math.max(1, staff.length)) / (CLOSE_TEAM_SIZE - 1)
  return missing > 0 ? [{ burnoutRateMult: 1 - missing * (1 - ALONE_BURNOUT) }] : []
}

/** What the player decided for as long as an event lasts. */
const eventChoiceModifiers: ModifierSource = (state) => {
  const { modifiers } = getFirmChoice(state)
  return modifiers ? [modifiers] : []
}

/** Machines that place orders, run by a systems engineer. */
const machineModifiers: ModifierSource = (state) => {
  const modifiers = getMachineModifiers(state)
  return modifiers ? [modifiers] : []
}

/** To connect a system that gives bonuses, add a source. */
const MODIFIER_SOURCES = {
  staff: staffModifiers,
  office: officeModifiers,
  equipment: equipmentModifiers,
  closeTeam: closeTeamModifiers,
  eventChoice: eventChoiceModifiers,
  machines: machineModifiers,
} satisfies Record<string, ModifierSource>

export type ModifierSourceId = keyof typeof MODIFIER_SOURCES

/** All global bonuses. The tick, the actions and the UI use these. They look at the whole staff, so each state is asked once. */
export const getModifiers = rememberWhile((state: GameState): GameModifiers => combine(state, Object.values(MODIFIER_SOURCES)))

/** What some of the sources add on their own. Only for showing where bonuses come from. */
export function getSourceModifiers(state: GameState, ...ids: ModifierSourceId[]): GameModifiers {
  return combine(state, ids.map((id) => MODIFIER_SOURCES[id]))
}

/** The only place where global bonuses are combined. */
const combine = (state: GameState, sources: readonly ModifierSource[]): GameModifiers =>
  stackModifiers(BASE_MODIFIERS, sources.flatMap((source) => source(state)), OFFSET_KEYS)
