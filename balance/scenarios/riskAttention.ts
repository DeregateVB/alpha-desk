import { SKILL_TREES } from '../../src/data/skillTrees'
import type { StaffMember } from '../../src/types/game'
import { beats } from '../checks'
import { gainPerYear, worstFall } from '../measures'
import { BRANCH_LEVEL, createGame, createTestPerson, withStaff } from '../setups'
import type { GameState } from '../../src/types/game'
import type { Measure, Scenario, Variant } from '../types'

/** Beginners who need somebody to stop them, and a team where most know what they do. */
const FIRMS = [
  { id: 'weak', name: 'Beginners', skills: [10, 15, 20, 25] },
  { id: 'mixed', name: 'Mixed team', skills: [15, 35, 65, 85] },
]
const CASH = 300_000
const OFFICER_SKILL = 60

const learnBranch = (branchId: string, way: string): string[] =>
  (SKILL_TREES.riskOfficer?.branches ?? [])
    .filter(({ id }) => id === branchId)
    .flatMap(({ steps }) => steps.filter(({ id, choice }) => !choice || id === way).map(({ id }) => id))

const createOfficer = (setting: number, perks: string[] = [], items: string[] = []): StaffMember => ({
  ...createTestPerson('riskOfficer', OFFICER_SKILL),
  level: BRANCH_LEVEL,
  perks: [...perks, ...items],
  items,
  mandate: { budgetShare: 0.5, setting },
})

const SEATS: readonly { id: string; name: string; create: () => StaffMember | null }[] = [
  { id: 'none', name: 'nobody', create: () => null },
  { id: 'usual', name: 'officer', create: () => createOfficer(0) },
  { id: 'strict', name: 'strict', create: () => createOfficer(1) },
  { id: 'loose', name: 'loose', create: () => createOfficer(-1) },
  { id: 'guard-dog', name: 'guard dog', create: () => createOfficer(1, learnBranch('risk-safety-net', 'risk-no-exceptions'), ['red-stamp']) },
  { id: 'bodyguard', name: 'bodyguard', create: () => createOfficer(0, learnBranch('risk-coach', 'risk-case-studies'), ['whistle']) },
  { id: 'crisis', name: 'crisis pro', create: () => createOfficer(0, learnBranch('risk-fire-brigade', 'risk-steady-hand'), ['fire-axe']) },
]

/** What refused and closed trades would have lost, by what the prices did afterwards. */
const saved: Measure = {
  id: 'saved',
  label: 'Saved by the officer',
  format: (value) => `$${Math.round(value).toLocaleString('en-US')}`,
  start: () => ({ read: (state: GameState) => state.staffReports.people.extra?.saved ?? 0 }),
}

const createFirm = ({ id, name, skills }: (typeof FIRMS)[number]) =>
  SEATS.map((seat): Variant => ({
    id: `${id}-${seat.id}`,
    label: `${name}, ${seat.name}`,
    create: (seed) => {
      const traders = skills.map((skill, i) => ({
        ...createTestPerson('trader', skill),
        id: `desk-${i}`,
        name: `desk-${i}`,
        // Never learn, so that weak stays weak.
        potential: { limit: skill, guessAt: 0 },
      }))
      const extra = seat.create()
      return withStaff(createGame(seed, CASH), ...traders, ...(extra ? [{ ...extra, id: 'extra' }] : []))
    },
  }))

const variants = FIRMS.flatMap(createFirm)
const find = (id: string): Variant => {
  const variant = variants.find((v) => v.id === id)
  if (!variant) throw new Error(`No variant ${id}`)
  return variant
}

export const riskAttention: Scenario = {
  id: 'risk-attention',
  question: 'Does a risk officer who picks whom to watch pay off, and is strict or loose better somewhere?',
  setup: `Four traders with $${CASH.toLocaleString('en-US')}, and an officer of skill ${OFFICER_SKILL} at level ${BRANCH_LEVEL}. Nobody draws a wage.`,
  years: 2,
  games: 10,
  variants,
  measures: [gainPerYear, worstFall, saved],
  checks: [
    beats(find('weak-usual'), find('weak-none'), gainPerYear, 0, 'Beginners earn more with an officer'),
    beats(find('mixed-usual'), find('mixed-strict'), gainPerYear, 0, 'In a mixed team it is better not to check the masters'),
  ],
}
