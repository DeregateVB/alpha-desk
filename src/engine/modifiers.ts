import { SKILL_BUFFS } from '../data/staff'
import type { GameModifiers, GameState } from '../types/game'
import { getCleanlinessModifiers } from './housekeeping'
import { getInstalledLevels, getOfficeTier } from './office'
import { getFirmContributions } from './person'
import { getOutput, getSkillEntries, isWorking } from './staffMember'

export const BASE_MODIFIERS: Readonly<GameModifiers> = {
  slippageMult: 1,
  feeMult: 1,
  dividendYieldMult: 1,
  traderXpMult: 1,
  analystXpMult: 1,
  burnoutRateMult: 1,
  moraleOffset: 0,
  macroLeadTimeTicks: 0,
  automationTickSpeedMult: 1,
}

/** Offsets add up across sources. Every other key multiplies. */
const OFFSET_KEYS: ReadonlySet<keyof GameModifiers> = new Set(['macroLeadTimeTicks', 'moraleOffset'])
const MODIFIER_KEYS = Object.keys(BASE_MODIFIERS) as (keyof GameModifiers)[]

/** Reads state and returns one contribution per bonus-giving item. */
export type ModifierSource = (state: GameState) => readonly Partial<GameModifiers>[]

/** Each skill of everyone at work, scaled by skill, morale and burnout, and their perks. */
const staffModifiers: ModifierSource = (state) =>
  state.staff.filter(isWorking).flatMap((member) => {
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
  return [...(modifiers ? [modifiers] : []), getCleanlinessModifiers(state)]
}

const equipmentModifiers: ModifierSource = (state) =>
  getInstalledLevels(state).map((level) => level.modifiers)

/** Plug Prestige in here. */
const MODIFIER_SOURCES = {
  staff: staffModifiers,
  office: officeModifiers,
  equipment: equipmentModifiers,
} satisfies Record<string, ModifierSource>

export type ModifierSourceId = keyof typeof MODIFIER_SOURCES

/** All global bonuses. The tick, the actions and the UI use these. */
export function getModifiers(state: GameState): GameModifiers {
  return combine(state, Object.values(MODIFIER_SOURCES))
}

/** What one source adds on its own. Only for showing where bonuses come from. */
export function getSourceModifiers(state: GameState, id: ModifierSourceId): GameModifiers {
  return combine(state, [MODIFIER_SOURCES[id]])
}

/** The only place where global bonuses are combined. */
function combine(state: GameState, sources: readonly ModifierSource[]): GameModifiers {
  const result: GameModifiers = { ...BASE_MODIFIERS }
  for (const source of sources) {
    for (const contribution of source(state)) {
      for (const key of MODIFIER_KEYS) {
        const value = contribution[key]
        if (value === undefined || !Number.isFinite(value)) continue
        result[key] = OFFSET_KEYS.has(key) ? result[key] + value : result[key] * value
      }
    }
  }
  return result
}
