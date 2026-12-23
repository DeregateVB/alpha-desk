import { STOCKS } from '../../src/data/assets'
import { assignStaff } from '../../src/engine/actions'
import { getSkillTree } from '../../src/engine/skillTree'
import type { StaffAssignment } from '../../src/types/game'
import { returnPerYear, worstFall } from '../measures'
import { BRANCH_LEVEL, createGame, createTestPerson, unwrap, withStaff } from '../setups'
import { isNumber, mean } from '../statistics'
import type { Check, Scenario, Variant } from '../types'

/** Situations that a branch can be good or bad for. */
const SITUATIONS: readonly {
  id: string
  label: string
  cash: number
  skill: number
  assignment: StaffAssignment
}[] = [
  { id: 'beginner', label: 'beginner, whole market', cash: 15_000, skill: 15, assignment: { scope: 'macro' } },
  { id: 'rich', label: 'skilled, $2,000,000', cash: 2_000_000, skill: 60, assignment: { scope: 'macro' } },
  {
    id: 'sector',
    label: 'skilled, one sector',
    cash: 50_000,
    skill: 40,
    assignment: { scope: 'sector', sector: STOCKS[0]?.sector ?? '' },
  },
]

const CHOICES = [
  { id: 'none', name: 'Nothing learned', perks: [] as string[] },
  ...getSkillTree('trader').branches.map(({ id, name, steps }) => ({
    id,
    name,
    perks: steps.map((step) => step.id),
  })),
]

const groups = SITUATIONS.map((situation) => ({
  situation,
  variants: CHOICES.map((choice): Variant => ({
    id: `${situation.id}-${choice.id}`,
    label: `${choice.name}: ${situation.label}`,
    create: (seed) => {
      const person = {
        ...createTestPerson('trader', situation.skill),
        level: BRANCH_LEVEL,
        perks: choice.perks,
      }
      const state = withStaff(createGame(seed, situation.cash), person)
      return unwrap(assignStaff(state, person.id, situation.assignment))
    },
  })),
}))

/** Compares averages only. The table shows how close they are. */
const noBranchAlwaysWins: Check = (results) => {
  const winners = groups.map(({ variants }) => {
    const averages = variants.map(({ id }) => mean(results(id, returnPerYear.id).filter(isNumber)))
    return CHOICES[averages.indexOf(Math.max(...averages))]?.name ?? ''
  })
  const list = groups.map(({ situation }, i) => `${winners[i]} (${situation.label})`).join(', ')
  return {
    verdict: new Set(winners).size === groups.length ? 'ok' : 'problem',
    text: `Each situation has another best branch: ${list}.`,
  }
}

export const skillTrees: Scenario = {
  id: 'skill-trees',
  question: 'Is every branch of the trader tree the best choice somewhere, and none everywhere?',
  setup: 'One trader with enough experience for one branch, without a base wage and with one full branch each.',
  years: 2,
  games: 60,
  variants: groups.flatMap(({ variants }) => variants),
  measures: [returnPerYear, worstFall],
  checks: [noBranchAlwaysWins],
}
