import { OFFICE_TIERS } from '../data/offices'
import type { GameState } from '../types/game'
import { GOALS, getGoalView, getNextStage, hasStage } from './firmPath'
import type { RoadStep } from './road'
import { getOwnBranches, getPointsIn } from './skillTree'

/** From an empty desk to a small team in a first office. After that the player is free. */

const FIRST_OFFICE = OFFICE_TIERS[1]

/** Milestones stay, also if the people leave or the firm moves back. */
const hasMilestone = (id: string) => (state: GameState): boolean => state.firmPath.milestones.includes(id)

export const FIRM_ROAD: readonly RoadStep[] = [
  {
    id: 'first-hire',
    title: 'Give somebody the desk',
    why: 'You never trade yourself. The people who work for you decide alone what to buy and sell, and they learn from it.',
    place: { tab: 'overview' },
    isDone: ({ staff }) => staff.length > 0,
  },
  {
    id: 'first-trade',
    title: 'See the first trade through',
    why: 'A trader studies a stock first, then buys it and sells it some minutes later. Every trade tells you why it was made.',
    place: { tab: 'staff', page: 'trades' },
    isDone: ({ staff }) => staff.some(({ record }) => record.closedTrades > 0),
  },
  {
    id: 'first-skill',
    title: 'Teach somebody a first skill',
    why: 'New levels bring skill points. What you pick decides how a person works, and nobody can learn everything. If you would rather not choose, let them learn alone.',
    place: { tab: 'staff', page: 'team' },
    isDone: ({ staff }) =>
      staff.some((member) => getOwnBranches(member).some((branch) => getPointsIn(member, branch) > 0)),
  },
  {
    id: 'second-person',
    title: 'Hire a second person',
    why: 'Another trader finds other trades, and an analyst helps a trader to judge better. Hiring takes money that is then missing for trades, so compare first.',
    place: { tab: 'staff', page: 'hire' },
    isDone: ({ staff }) => staff.length > 1,
  },
  {
    id: 'small-firm',
    title: 'Become a small firm',
    why: 'Once your team has enough trades that made money, people in town hear of you. A course for one of your people may help, but it costs money that is then missing for trades.',
    place: { tab: 'firm', page: 'goals' },
    isDone: (state) => hasStage(state, 'small-firm'),
    progressLabel: 'How far you are',
    getProgress: (state) => {
      const goals = getNextStage(state)?.goals.map((goal) => getGoalView(state, goal).share) ?? []
      return goals.length > 0 ? goals.reduce((sum, share) => sum + share, 0) / goals.length : null
    },
  },
  {
    id: 'first-client',
    title: 'Send a trader to a client',
    why: 'A client brings money of their own and pays you for a good result. Your trader is away meanwhile, so pick who fits what the client wants.',
    place: { tab: 'firm', page: 'clients' },
    feature: 'clients',
    isDone: ({ clients }) => clients.jobs.length + clients.served + clients.disappointed > 0,
  },
  {
    id: 'first-office',
    title: `Move to the ${FIRST_OFFICE?.name}`,
    why: 'There is room for more people and gear. Keep some money for trades when you move, because the rent is due from the first day.',
    place: { tab: 'office', page: 'office' },
    isDone: hasMilestone('office-2'),
    progressLabel: 'What your firm is worth, of the price',
    getProgress: (state) => {
      const price = FIRST_OFFICE?.cost ?? 0
      return price > 0 ? Math.min(1, Math.max(0, GOALS.worth.read(state) / price)) : null
    },
  },
  {
    id: 'small-team',
    title: 'Fill the new office',
    why: 'Four people are a team: traders who like different things, and someone who helps them. From here on the way is yours.',
    place: { tab: 'staff', page: 'hire' },
    isDone: hasMilestone('team-4'),
    progressLabel: 'Seats taken',
    getProgress: ({ staff }) => Math.min(1, staff.length / 4),
  },
]
