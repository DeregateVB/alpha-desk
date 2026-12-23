import { STAFF_CANDIDATES } from '../../src/data/staff'
import { createStaffMember } from '../../src/engine/staffMember'
import type { StaffCandidate } from '../../src/types/game'
import { beats } from '../checks'
import { dollars, percent } from '../format'
import { burnoutsPerYear, gainPerYear, wagesPerYear } from '../measures'
import { createGame, createTestPerson, withStaff } from '../setups'
import { isNumber, mean } from '../statistics'
import type { Check, Scenario, Variant } from '../types'

const CASH = 100_000
/** The colleague an analyst helps. */
const TRADER_SKILL = 40
/** Someone must earn back their signing fee in this time. */
const PAYBACK_YEARS = 2
/** A wage below this share of what someone brings in is not a real cost. */
const MIN_WAGE_SHARE = 0.05

/** What the firm does without the new person. */
const nobody: Variant = {
  id: 'nobody',
  label: 'Nobody',
  create: (seed) => createGame(seed, CASH),
}
const traderAlone: Variant = {
  id: 'trader-alone',
  label: `Free trader, skill ${TRADER_SKILL}`,
  create: (seed) => withStaff(createGame(seed, CASH), createTestPerson('trader', TRADER_SKILL)),
}

const people = STAFF_CANDIDATES.map((candidate) => {
  // A trader works alone. Everyone else only helps a trader.
  const base = candidate.role === 'trader' ? nobody : traderAlone
  const variant: Variant = {
    id: candidate.id,
    label: base === nobody ? candidate.name : `${candidate.name}, with that trader`,
    create: (seed) => withStaff(base.create(seed), createStaffMember(candidate)),
  }
  return { candidate, base, variant }
})

/** Compares averages only, because a share of a single unlucky game means little. */
const wageMatters =
  ({ name }: StaffCandidate, variant: Variant, base: Variant): Check =>
  (results) => {
    const average = (from: Variant, id: string) => mean(results(from.id, id).filter(isNumber))
    const wages = average(variant, wagesPerYear.id)
    const broughtIn = average(variant, gainPerYear.id) - average(base, gainPerYear.id) + wages
    const share = wages / broughtIn
    const text = `The wage of ${name} is a real cost: ${dollars(wages)} of ${dollars(broughtIn)} brought in per year`
    if (!(broughtIn > 0)) return { verdict: 'unclear', text: `${text}.` }
    return {
      verdict: share >= MIN_WAGE_SHARE ? 'ok' : 'problem',
      text: `${text} (${percent(share)}), should be at least ${percent(MIN_WAGE_SHARE)}.`,
    }
  }

export const wages: Scenario = {
  id: 'wages',
  question: 'Is each person worth their wage, and does the wage matter?',
  setup:
    'Each person for hire, with $100,000 in cash and the first office. Gains are after wages but before the signing fee.',
  years: 3,
  games: 60,
  variants: [nobody, traderAlone, ...people.map(({ variant }) => variant)],
  measures: [gainPerYear, wagesPerYear, burnoutsPerYear],
  checks: people.flatMap(({ candidate, base, variant }) => [
    beats(
      variant,
      base,
      gainPerYear,
      candidate.hireCost / PAYBACK_YEARS,
      `${candidate.name} earns back the signing fee in ${PAYBACK_YEARS} years`,
    ),
    wageMatters(candidate, variant, base),
  ]),
}
