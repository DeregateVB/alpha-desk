import type { StaffRole, TeamEvent, TeamEventKind, TeamPlace } from '../types/game'
import { goalPrice } from './money'

/**
 * Where extra teams can work, one team in each place. The player opens them in this order. A
 * place in another building or city is one more entry. Never rename a shipped id.
 */
export const TEAM_PLACES: readonly TeamPlace[] = [
  {
    id: 'floor-below',
    name: 'The floor below',
    description: 'Same building, same coffee, another door sign. You hear them cheer through the ceiling.',
    city: 'Your city',
    building: 'Your building',
    seats: 6,
    cost: goalPrice('large', 'long'),
    rentPerMinute: 300,
    fromOffice: 'institutional-trading-floor',
  },
]

export const TEAM_PLACES_BY_ID: ReadonlyMap<string, TeamPlace> = new Map(TEAM_PLACES.map((place) => [place.id, place]))

/**
 * Whom a chief looks for, and how many of them for each other. The next empty seat goes to the
 * job that has the fewest people for its number. One can be added or deleted at any time.
 */
export const TEAM_JOBS: readonly { role: StaffRole; parts: number }[] = [
  { role: 'trader', parts: 4 },
  { role: 'analyst', parts: 1 },
]

/** Who can become a chief later on, and what they are then. */
export const VETERAN_ROLES: readonly StaffRole[] = ['trader', 'analyst']
export const CHIEF_ARCHETYPE = 'desk-leader'

export const MAIN_TEAM_NAME = 'Main team'

/** The story of a team, in words. */
export const TEAM_EVENTS: Readonly<Record<TeamEventKind, { text: (event: TeamEvent) => string; tone: 'up' | 'down' | 'mixed'; /** What several of them within a while are called together. */ many?: (count: number) => string }>> = {
  opened: { text: ({ name }) => `${name} opens its doors`, tone: 'up' },
  chief: { text: ({ name, other }) => (other ? `${name} takes over from ${other}` : `${name} leads the team`), tone: 'mixed' },
  joined: { text: ({ name }) => `${name} joins the team`, tone: 'up', many: (count) => `${count} people join the team` },
  replaced: { text: ({ name, other }) => `${name} takes the seat of ${other ?? 'somebody'}, who has to go`, tone: 'mixed', many: (count) => `${count} seats go to somebody else` },
  course: { text: ({ name, other }) => `${name} is sent on a course: ${other ?? 'something new'}`, tone: 'up', many: (count) => `${count} people are sent on courses` },
  offer: { text: ({ name }) => `${name} thinks about a job elsewhere`, tone: 'down', many: (count) => `${count} people think about jobs elsewhere` },
  stayed: { text: ({ name }) => `${name} stays`, tone: 'up', many: (count) => `${count} people stay` },
  left: { text: ({ name }) => `${name} leaves for a better offer`, tone: 'down', many: (count) => `${count} people leave for better offers` },
  star: { text: ({ name }) => `${name} has become a star`, tone: 'up', many: (count) => `${count} people have become stars` },
  toMain: { text: ({ name }) => `You took ${name} into your main team`, tone: 'mixed' },
  awayToLead: { text: ({ name }) => `${name} leaves to lead another team`, tone: 'mixed' },
  steppedBack: { text: ({ name }) => `${name} goes back to the old job here`, tone: 'mixed' },
  fromMain: { text: ({ name }) => `${name} comes from your main team`, tone: 'up' },
  hired: { text: ({ name }) => `You hired ${name} for the team`, tone: 'up', many: (count) => `You hired ${count} people for the team` },
  chiefGone: { text: ({ name }) => `${name} no longer leads the team`, tone: 'mixed' },
}
