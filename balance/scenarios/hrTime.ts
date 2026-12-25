import { SKILL_TREES } from '../../src/data/skillTrees'
import { getXpToNextLevel } from '../../src/engine/experience'
import { getSkillLimit } from '../../src/engine/potential'
import type { GameState, StaffMember } from '../../src/types/game'
import { beats } from '../checks'
import { BRANCH_LEVEL, createGame, createTestPerson, withStaff } from '../setups'
import type { Measure, Scenario, Variant } from '../types'

const HR_SKILL = 60
/** Whoever applies here waits for the player, who hires nobody. So this only shows who comes and who grows. */
const TEAM = [45, 55, 65, 75, 85, 95]

const learnBranch = (branchId: string, way = ''): string[] =>
  (SKILL_TREES.hrManager?.branches ?? [])
    .filter(({ id }) => id === branchId)
    .flatMap(({ steps }) => steps.filter(({ id, choice }) => !choice || id === way).map(({ id }) => id))

const createManager = (setting: number, perks: string[] = [], items: string[] = []): StaffMember => ({
  ...createTestPerson('hrManager', HR_SKILL),
  id: 'hr',
  level: BRANCH_LEVEL,
  perks: [...perks, ...items],
  items,
  mandate: { budgetShare: 0.5, setting },
})

const createVariant = (id: string, label: string, create: () => StaffMember | null): Variant => ({
  id,
  label,
  create: (seed) => {
    const manager = create()
    const team = TEAM.map((limit, i) => ({ ...createTestPerson('trader', 30), id: `t${i}`, name: `t${i}`, potential: { limit, guessAt: 0.5 } }))
    return withStaff(createGame(seed, 300_000), ...team, ...(manager ? [manager] : []))
  },
})

const none = createVariant('none', 'Nobody', () => null)
const usual = createVariant('usual', 'HR manager', () => createManager(0))
const own = createVariant('own', 'Own people', () => createManager(-1))
const talents = createVariant('talents', 'New talents', () => createManager(1))
const coach = createVariant('coach', 'Talent coach', () => createManager(-1, learnBranch('hr-open-door'), ['school-report']))
const hunter = createVariant('hunter', 'Headhunter', () => createManager(1, learnBranch('hr-headhunter', 'hr-poacher'), ['address-book']))
const reader = createVariant('reader', 'Mind reader', () => createManager(0, learnBranch('hr-sharp-questions'), ['worn-armchair']))

const average = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length)

/** Everything somebody ever learned, in XP. */
const getAllXp = ({ level, xp }: StaffMember): number =>
  Array.from({ length: level - 1 }, (_, i) => getXpToNextLevel(i + 1)).reduce((sum, needed) => sum + needed, xp)

const teamXp: Measure = {
  id: 'team-xp',
  label: 'XP per trader',
  format: (value) => Math.round(value).toLocaleString('en-US'),
  start: () => ({ read: (state: GameState) => average(state.staff.filter(({ role }) => role === 'trader').map(getAllXp)) }),
}

/** All who came by, and not only who waits at the end, or chance decides. */
const applicants: Measure = {
  id: 'applicants',
  label: 'How far applicants can grow',
  format: (value) => value.toFixed(1),
  start: (first) => {
    const before = new Set(first.recruits.pool.map(({ person }) => person.id))
    const met = new Map<string, number>()
    return {
      watch: ({ recruits }) => {
        for (const { person } of recruits.pool) {
          if (!before.has(person.id)) met.set(person.id, getSkillLimit({ potential: person.potential ?? null }))
        }
      },
      read: () => average([...met.values()]),
    }
  },
}

export const hrTime: Scenario = {
  id: 'hr-time',
  question: 'Do the ways to use an HR manager differ, each with something it does best?',
  setup: `Six traders of skill 30 who can grow to 45 up to 95, and an HR manager of skill ${HR_SKILL} at level ${BRANCH_LEVEL}. Nobody is hired.`,
  years: 2,
  games: 8,
  variants: [none, usual, own, talents, coach, hunter, reader],
  measures: [teamXp, applicants],
  checks: [
    beats(own, none, teamXp, 50, 'Time for the team makes it better'),
    beats(coach, own, teamXp, 50, 'A talent coach does it better still'),
    beats(usual, none, applicants, 3, 'An HR manager brings better people'),
    beats(hunter, usual, applicants, 3, 'And a headhunter the best ones'),
  ],
}
