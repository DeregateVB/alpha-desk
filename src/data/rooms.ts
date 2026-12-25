import type { RoomType, StaffMember } from '../types/game'

/**
 * Rooms for buildings with a floor plan. A new one is one entry here. Each needs a reason to be
 * beside something and a reason not to be: noise, few desks, or a bonus that only some people need.
 * Never rename or remove an id that has shipped.
 */
export const ROOMS: readonly RoomType[] = [
  {
    id: 'trading-floor',
    name: 'Trading floor',
    sign: 'TF',
    description: 'Long rows of screens and a lot of shouting. Traders handle more here, and get tired.',
    desks: 8,
    noise: 2,
    inside: { book: 1.25, tiring: 1.25 },
  },
  {
    id: 'quiet-offices',
    name: 'Quiet offices',
    sign: 'QO',
    description: 'Doors that close. Good for whoever thinks before they trade.',
    desks: 4,
    noise: 0,
    inside: { output: 1.05, book: 1.15, tiring: 0.9 },
  },
  {
    id: 'research-room',
    name: 'Research room',
    sign: 'RR',
    description: 'Analysts in it help the traders next door much more.',
    desks: 4,
    noise: 0,
    inside: { output: 1.04 },
    tips: 0.6,
  },
  {
    id: 'library',
    name: 'Library',
    sign: 'LI',
    description: 'Thick walls and thicker books. It keeps the noise away from the rooms beside it.',
    desks: 3,
    noise: -2,
    inside: { output: 1.08, book: 1.08, xp: 1.2 },
  },
  {
    id: 'lounge',
    name: 'Lounge',
    sign: 'LO',
    description: 'Coffee, sofas and gossip. People next door tire more slowly and have better ideas, but they hear it.',
    desks: 0,
    noise: 0.5,
    beside: { output: 1.04, tiring: 0.6 },
  },
  {
    id: 'training-room',
    name: 'Training room',
    sign: 'TR',
    description: 'People next door learn faster. Whoever knows everything has no use for it.',
    desks: 0,
    noise: 0,
    beside: { xp: 1.3 },
  },
  {
    id: 'screen-wall',
    name: 'Screen wall',
    sign: 'SW',
    description: 'All markets on one wall. Traders next door keep track of more money, and it never stops beeping.',
    desks: 0,
    noise: 1,
    beside: { book: 1.12 },
  },
]

export const ROOMS_BY_ID: ReadonlyMap<string, RoomType> = new Map(ROOMS.map((room) => [room.id, room]))

/** How much noise bothers people, from 0 to 1, by the type of person. Whoever thinks long needs quiet. */
const NEEDS_QUIET: Readonly<Record<string, number>> = {
  'day-trader': 0,
  intern: 0.3,
  'junior-trader': 0.4,
  'macro-trader': 1,
  'quant-trader': 1,
}
/** Analysts read all day. Everybody else is used to a phone that rings. */
const QUIET_BY_ROLE: Readonly<Partial<Record<StaffMember['role'], number>>> = { analyst: 1 }
const USUAL_QUIET = 0.4

export const getNeedForQuiet = ({ archetypeId, role }: Pick<StaffMember, 'archetypeId' | 'role'>): number =>
  NEEDS_QUIET[archetypeId] ?? QUIET_BY_ROLE[role] ?? USUAL_QUIET
