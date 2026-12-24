import { addAutomationRule, toggleAutomationRule } from '../../src/engine/actions'
import { RULE_TEMPLATES } from '../../src/data/automation'
import type { GameState } from '../../src/types/game'
import { beats } from '../checks'
import { returnPerYear, worstFall } from '../measures'
import { createGame, createTestPerson, unwrap, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const CASH = 50_000
const SKILLS = [10, 40, 75]
/** The rules that sell for the traders, just as the player gets them. */
const RULES = RULE_TEMPLATES.filter(({ settings }) => settings.triggerType === 'loss' || settings.triggerType === 'profit')

function withRule(state: GameState, templateId: string): GameState {
  const added = unwrap(addAutomationRule(state, templateId))
  const rule = added.automation.rules.at(-1)
  return !rule || rule.enabled ? added : unwrap(toggleAutomationRule(added, rule.id))
}

const groups = SKILLS.map((skill) => {
  const create = (seed: number) => withStaff(createGame(seed, CASH), createTestPerson('trader', skill))
  const free: Variant = { id: `${skill}-free`, label: `Skill ${skill}, no rule`, create }
  const ruled = RULES.map(({ id, name }): Variant => ({
    id: `${skill}-${id}`,
    label: `Skill ${skill}, ${name.toLowerCase()}`,
    create: (seed) => withRule(create(seed), id),
  }))
  return { free, ruled }
})

export const houseRules: Scenario = {
  id: 'house-rules',
  question: 'What does a rule for every trade do to weak and strong traders?',
  setup: 'One trader without a wage and $50,000. The ready-made rules apply to everything.',
  years: 3,
  games: 24,
  variants: groups.flatMap(({ free, ruled }) => [free, ...ruled]),
  measures: [returnPerYear, worstFall],
  // A rule is a choice: it must not ruin anyone.
  checks: groups.flatMap(({ free, ruled }) =>
    ruled.map((variant) => beats(variant, free, returnPerYear, -0.05, `${variant.label}: costs little return`)),
  ),
}
