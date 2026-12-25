import { TICKS_PER_YEAR } from '../../src/data/config'
import { SKILL_TREES } from '../../src/data/skillTrees'
import { getTraderBudget } from '../../src/engine/desk'
import { getXpToNextLevel } from '../../src/engine/experience'
import { getEffectiveness } from '../../src/engine/staffMember'
import type { GameState, StaffMember } from '../../src/types/game'
import { beats } from '../checks'
import { gainPerYear, worstFall } from '../measures'
import { BRANCH_LEVEL, createGame, createTestPerson, withStaff } from '../setups'
import type { Measure, Scenario, Variant } from '../types'

/** Traders who are not all the same, so that there is something to choose. */
const FIRMS = [
  { id: 'small', name: 'Small firm', cash: 40_000, level: 5, skills: [25, 35, 50, 70] },
  { id: 'rich', name: 'Rich firm', cash: 1_500_000, level: 20, skills: [25, 30, 35, 40, 50, 55, 65, 75] },
]
const LEADER_SKILL = 60

/** A leader who has learned a whole branch, with one way through its fork. */
const learnBranch = (branchId: string, way: string): string[] =>
  (SKILL_TREES.deskLeader?.branches ?? [])
    .filter(({ id }) => id === branchId)
    .flatMap(({ steps }) => steps.filter(({ id, choice }) => !choice || id === way).map(({ id }) => id))

const createLeader = (setting: number, perks: string[] = [], items: string[] = []): StaffMember => ({
  ...createTestPerson('deskLeader', LEADER_SKILL),
  level: BRANCH_LEVEL,
  perks: [...perks, ...items],
  items,
  mandate: { budgetShare: 0.5, setting },
})

const SEATS: readonly { id: string; name: string; create: () => StaffMember | null }[] = [
  { id: 'none', name: 'nobody', create: () => null },
  { id: 'trader', name: 'one more trader', create: () => ({ ...createTestPerson('trader', 45), level: BRANCH_LEVEL }) },
  { id: 'usual', name: 'leader', create: () => createLeader(0) },
  { id: 'stars', name: 'leader backs the stars', create: () => createLeader(1) },
  { id: 'even', name: 'leader shares evenly', create: () => createLeader(-1) },
  {
    id: 'star-maker',
    name: 'star maker',
    create: () => createLeader(1, learnBranch('desk-backs-winners', 'desk-big-stage'), ['golden-phone']),
  },
  {
    id: 'captain',
    name: 'team captain',
    create: () => createLeader(-1, learnBranch('desk-one-team', 'desk-school'), ['old-team-photo']),
  },
  {
    id: 'firefighter',
    name: 'firefighter',
    create: () => createLeader(0, learnBranch('desk-always-there', 'desk-every-minute'), ['red-telephone']),
  },
]

/** The people who were there from the start. */
const getTeam = ({ staff }: GameState): StaffMember[] => staff.filter(({ id }) => id.startsWith('desk-'))

/** Everything somebody ever learned, in XP. */
const getAllXp = ({ level, xp }: StaffMember): number =>
  Array.from({ length: level - 1 }, (_, i) => getXpToNextLevel(i + 1)).reduce((sum, needed) => sum + needed, xp)

const lessons: Measure = {
  id: 'lessons',
  label: 'XP per trader and year',
  format: (value) => Math.round(value).toString(),
  start: (start) => {
    const read = (state: GameState) =>
      getTeam(state).reduce((sum, member) => sum + getAllXp(member), 0) / getTeam(state).length
    const before = read(start)
    return { read: (state) => ((read(state) - before) * TICKS_PER_YEAR) / (state.tick - start.tick) }
  },
}

/** Luck hardly changes this one, so it shows small differences with few games. */
const moneyAtWork: Measure = {
  id: 'moneyAtWork',
  label: 'Money at work × skill',
  format: (value) => `$${Math.round(value).toLocaleString('en-US')}`,
  start: () => {
    let [sum, days] = [0, 0]
    return {
      watch: (state) => {
        days++
        for (const member of state.staff) {
          if (member.role === 'trader') sum += getTraderBudget(state, member).invested * getEffectiveness(member)
        }
      },
      read: () => (days > 0 ? sum / days : null),
    }
  },
}

const createFirm = ({ id, name, cash, level, skills }: (typeof FIRMS)[number]) =>
  SEATS.map((seat): Variant => ({
    id: `${id}-${seat.id}`,
    label: `${name}, ${seat.name}`,
    create: (seed) => {
      const traders = skills.map((skill, i) => ({
        ...createTestPerson('trader', skill),
        id: `desk-${i}`,
        name: `desk-${i}`,
        level,
      }))
      const extra = seat.create()
      return withStaff(createGame(seed, cash), ...traders, ...(extra ? [{ ...extra, id: 'extra' }] : []))
    },
  }))

const variants = FIRMS.flatMap(createFirm)
const find = (id: string): Variant => {
  const variant = variants.find((v) => v.id === id)
  if (!variant) throw new Error(`No variant ${id}`)
  return variant
}

export const deskLeader: Scenario = {
  id: 'desk-leader',
  question: 'Is a desk leader worth the seat, and does every way to lead have its firm?',
  setup: `Traders from weak to strong, in a firm with little money and in one with plenty. One more seat has nobody, a trader, or a leader of skill ${LEADER_SKILL} at level ${BRANCH_LEVEL}. Nobody draws a wage.`,
  years: 4,
  games: 8,
  variants,
  measures: [gainPerYear, moneyAtWork, lessons, worstFall],
  checks: [
    beats(find('small-usual'), find('small-none'), moneyAtWork, 0, 'In a small firm a leader brings something'),
    beats(find('small-usual'), find('small-trader'), moneyAtWork, 0, 'And more than one more trader, who has no money there'),
    beats(find('rich-usual'), find('rich-none'), moneyAtWork, 0, 'In a rich firm a leader brings something too'),
    beats(find('rich-star-maker'), find('rich-usual'), moneyAtWork, 0, 'A star maker brings more than a usual leader'),
    beats(find('rich-captain'), find('rich-star-maker'), lessons, 0, 'With a team captain the traders learn more'),
    beats(find('rich-firefighter'), find('rich-usual'), moneyAtWork, 0, 'A firefighter brings more than a usual leader'),
  ],
}
