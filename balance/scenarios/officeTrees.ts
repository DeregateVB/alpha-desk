import { MAX_STAFF_LEVEL } from '../../src/data/config'
import { OFFICE_TIERS } from '../../src/data/offices'
import { ROLES } from '../../src/data/roles'
import { createStaffMember } from '../../src/engine/staffMember'
import { getSkillTree } from '../../src/engine/skillTree'
import type { StaffRole } from '../../src/types/game'
import { burnoutsPerYear, returnPerYear, worstFall } from '../measures'
import { createGame, createTestPerson, pickTeam, withStaff } from '../setups'
import { isNumber, mean } from '../statistics'
import type { Check, Scenario, Variant } from '../types'

/** A team of its own for each situation, and the role whose branches are compared. */
interface Situation {
  role: StaffRole
  label: string
  cash: number
  skill: number
  /** Traders with this skill, or people from the job market for null. */
  traders: { skill: number; count: number } | null
  officeId: string
}

const [home, , middle, large] = OFFICE_TIERS.map(({ id }) => id)

const SITUATIONS: readonly Situation[] = [
  { role: 'riskOfficer', label: 'weak traders', cash: 30_000, skill: 60, traders: { skill: 15, count: 2 }, officeId: home ?? '' },
  { role: 'riskOfficer', label: 'strong traders', cash: 30_000, skill: 60, traders: { skill: 70, count: 2 }, officeId: home ?? '' },
  { role: 'officeManager', label: 'team of 6', cash: 200_000, skill: 60, traders: null, officeId: middle ?? '' },
  { role: 'officeManager', label: 'team of 12', cash: 1_000_000, skill: 60, traders: null, officeId: large ?? '' },
  { role: 'analyst', label: 'one trader', cash: 50_000, skill: 60, traders: { skill: 30, count: 1 }, officeId: home ?? '' },
  { role: 'analyst', label: 'team of 12', cash: 1_000_000, skill: 60, traders: null, officeId: large ?? '' },
]

const groups = SITUATIONS.map((situation, i) => ({
  situation,
  choices: [{ id: 'none', name: 'nothing learned', steps: [] }, ...getSkillTree(situation.role).branches].map(
    ({ id, name, steps }) => ({ name, variant: createVariant(situation, `${i}-${id}`, name, steps) }),
  ),
}))

function createVariant(
  { role, label, cash, skill, traders, officeId }: Situation,
  id: string,
  name: string,
  steps: readonly { id: string }[],
): Variant {
  return {
    id,
    label: `${ROLES[role].plural}, ${label}: ${name}`,
    create: (seed) => {
      const game = createGame(seed, cash)
      const seats = OFFICE_TIERS.find((tier) => tier.id === officeId)?.staffSlots ?? 1
      const team = traders
        ? Array.from({ length: traders.count }, (_, i) => {
            const trader = createTestPerson('trader', traders.skill)
            return { ...trader, id: `trader-${i}`, name: `Trader ${i}`, mandate: { budgetShare: 1 / traders.count } }
          })
        : pickTeam(game, seats - 1).map((person) => createStaffMember(person))
      const person = {
        ...createTestPerson(role, skill),
        level: MAX_STAFF_LEVEL,
        perks: steps.map((step) => step.id),
      }
      return withStaff({ ...game, office: { ...game.office, tierId: officeId } }, ...team, person)
    },
  }
}

/** Compares averages only. The table shows how close they are. */
const checks: Check[] = [...new Set(SITUATIONS.map(({ role }) => role))].map((role) => (results) => {
  const own = groups.filter(({ situation }) => situation.role === role)
  const winners = own.map(({ choices }) => {
    const averages = choices.map(({ variant }) =>
      mean(results(variant.id, returnPerYear.id).filter(isNumber)),
    )
    return choices[averages.indexOf(Math.max(...averages))]?.name ?? ''
  })
  const list = own.map(({ situation }, i) => `${winners[i]} (${situation.label})`).join(', ')
  return {
    verdict: new Set(winners).size === own.length ? 'ok' : 'problem',
    text: `${ROLES[role].plural}: each situation has another best branch: ${list}.`,
  }
})

export const officeTrees: Scenario = {
  id: 'office-trees',
  question: 'Is each branch of the analysts, risk officers and office managers the best one somewhere?',
  setup:
    'One person at the top level without a base wage, with one full branch each. The largest offices are full.',
  years: 2,
  games: 60,
  variants: groups.flatMap(({ choices }) => choices.map(({ variant }) => variant)),
  measures: [returnPerYear, worstFall, burnoutsPerYear],
  checks,
}
