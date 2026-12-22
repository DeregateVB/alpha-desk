import { SKILL_BUFFS } from '../data/staff'
import type { GameModifiers, GameState } from '../types/game'
import { getOutput, getSkillEntries, isWorking } from './staffMember'

export const BASE_MODIFIERS: Readonly<GameModifiers> = {
  slippageMult: 1,
  feeMult: 1,
  dividendYieldMult: 1,
  traderXpMult: 1,
  analystXpMult: 1,
  burnoutRateMult: 1,
  macroLeadTimeTicks: 0,
  automationTickSpeedMult: 1,
}

/** Offsets add up across sources. Every other key multiplies. */
const OFFSET_KEYS: ReadonlySet<keyof GameModifiers> = new Set(['macroLeadTimeTicks'])
const MODIFIER_KEYS = Object.keys(BASE_MODIFIERS) as (keyof GameModifiers)[]

/** Reads state and returns one contribution per bonus-giving item. */
export type ModifierSource = (state: GameState) => readonly Partial<GameModifiers>[]

/** Each skill of everyone at work, scaled by skill, morale and burnout. */
const staffModifiers: ModifierSource = (state) =>
  state.staff.filter(isWorking).flatMap((member) => {
    const output = getOutput(member)
    return getSkillEntries(member).map(([skill, value]) => {
      const contribution: Partial<GameModifiers> = {}
      for (const key of MODIFIER_KEYS) {
        const atFullSkill = SKILL_BUFFS[skill][key]
        if (atFullSkill === undefined) continue
        const change = atFullSkill * value * output
        contribution[key] = OFFSET_KEYS.has(key) ? change : 1 + change
      }
      return contribution
    })
  })

/** Plug Offices, Equipment and Prestige in here. */
const MODIFIER_SOURCES: readonly ModifierSource[] = [staffModifiers]

/** The only place where global bonuses are combined. */
export function getModifiers(state: GameState): GameModifiers {
  const result: GameModifiers = { ...BASE_MODIFIERS }
  for (const source of MODIFIER_SOURCES) {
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
