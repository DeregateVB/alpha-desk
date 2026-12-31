import type { FeatId, StaffRole } from '../types/game'
import type { SkillCurve } from './skillCurves'

/**
 * What a level is worth. A level says how much someone has been through. The skill says
 * how well they work, so no level may switch ordinary work on or off. What opens here is
 * always something extra on top.
 */

/** Something extra that can happen at work. `moments.ts` says how likely it is. */
export type MomentId = 'criticalTrade' | 'firstHand' | 'secondThought' | 'goodDay' | 'heartToHeart' | 'rightWords' | 'rightTone' | 'lastWord' | 'firstTry'

export interface LevelReward {
  level: number
  name: string
  description: string
  /** Missing = for everyone in the office. */
  roles?: readonly StaffRole[]
  /** Places for personal items that come on top. */
  itemSlots?: number
  /** Opens a special moment, or makes it this many times as likely. */
  moment?: { id: MomentId; chance: number }
  /** May teach a colleague, whose XP is multiplied by the best of these. */
  teaching?: number
}

/**
 * What opens at which level. Append to add something, and delete any entry at any time:
 * nothing of it is saved. Between these, skill points keep coming. See `getPointsAt`.
 */
export const LEVEL_REWARDS: readonly LevelReward[] = [
  {
    level: 1,
    name: 'A place on the desk',
    description: 'Room for one personal item.',
    itemSlots: 1,
  },
  {
    level: 4,
    name: 'Second item',
    description: 'Room for one more personal item.',
    itemSlots: 1,
  },
  {
    level: 10,
    name: 'Critical trades',
    description: 'Now and then sells at just the right moment, and gets more than anyone else would.',
    roles: ['trader'],
    moment: { id: 'criticalTrade', chance: 1 },
  },
  {
    level: 10,
    name: 'First-hand sources',
    description: 'Sometimes hears a story from someone who was there, and knows exactly how big it is.',
    roles: ['analyst'],
    moment: { id: 'firstHand', chance: 1 },
  },
  {
    level: 10,
    name: 'Second thoughts',
    description: 'Sometimes notices in time that closing a trade would be a mistake.',
    roles: ['riskOfficer'],
    moment: { id: 'secondThought', chance: 1 },
  },
  {
    level: 10,
    name: 'Good days',
    description: 'Now and then finds the right words for the most tired person in the office.',
    roles: ['officeManager'],
    moment: { id: 'goodDay', chance: 1 },
  },
  {
    level: 10,
    name: 'Heart to heart',
    description: 'Now and then somebody tells them everything in a single talk.',
    roles: ['hrManager'],
    moment: { id: 'heartToHeart', chance: 1 },
  },
  {
    level: 10,
    name: 'The right words',
    description: 'Now and then one talk gives a trader new strength.',
    roles: ['deskLeader'],
    moment: { id: 'rightWords', chance: 1 },
  },
  {
    level: 10,
    name: 'Works the first time',
    description: 'Now and then a program with a new number has no mistakes at all.',
    roles: ['systemsEngineer'],
    moment: { id: 'firstTry', chance: 1 },
  },
  {
    level: 30,
    name: 'Clean hands',
    description: 'Programs work the first time more often.',
    roles: ['systemsEngineer'],
    moment: { id: 'firstTry', chance: 1.5 },
  },
  {
    level: 60,
    name: 'Talks to machines',
    description: 'Programs work the first time twice as often as at the start.',
    roles: ['systemsEngineer'],
    moment: { id: 'firstTry', chance: 2 },
  },
  {
    level: 10,
    name: 'The last word',
    description: 'Now and then a seller gives in once more, right before they sign.',
    roles: ['dealmaker'],
    moment: { id: 'lastWord', chance: 1 },
  },
  {
    level: 30,
    name: 'A long silence',
    description: 'Has the last word more often.',
    roles: ['dealmaker'],
    moment: { id: 'lastWord', chance: 1.5 },
  },
  {
    level: 60,
    name: 'Known in the whole city',
    description: 'Has the last word twice as often as at the start.',
    roles: ['dealmaker'],
    moment: { id: 'lastWord', chance: 2 },
  },
  {
    level: 10,
    name: 'The right tone',
    description: 'Now and then a client likes them so much that they agree to pay far more.',
    roles: ['clientManager'],
    moment: { id: 'rightTone', chance: 1 },
  },
  {
    level: 15,
    name: 'Teacher',
    description: 'Can teach a colleague with a lower level, who then learns much faster.',
    teaching: 1.5,
  },
  {
    level: 20,
    name: 'Third item',
    description: 'Room for one more personal item.',
    itemSlots: 1,
  },
  {
    level: 30,
    name: 'Feel for the moment',
    description: 'Special moments happen more often.',
    moment: { id: 'criticalTrade', chance: 1.5 },
    roles: ['trader'],
  },
  {
    level: 30,
    name: 'Good friends everywhere',
    description: 'Hears stories first hand more often.',
    moment: { id: 'firstHand', chance: 1.5 },
    roles: ['analyst'],
  },
  {
    level: 30,
    name: 'Seen it all before',
    description: 'Has second thoughts more often, when they are needed.',
    moment: { id: 'secondThought', chance: 1.5 },
    roles: ['riskOfficer'],
  },
  {
    level: 30,
    name: "Everybody's friend",
    description: 'Good days happen more often.',
    moment: { id: 'goodDay', chance: 1.5 },
    roles: ['officeManager'],
  },
  {
    level: 30,
    name: 'Easy to talk to',
    description: 'Heart to heart talks happen more often.',
    roles: ['hrManager'],
    moment: { id: 'heartToHeart', chance: 1.5 },
  },
  {
    level: 30,
    name: 'Speaks from the heart',
    description: 'Finds the right words more often.',
    roles: ['deskLeader'],
    moment: { id: 'rightWords', chance: 1.5 },
  },
  {
    level: 30,
    name: 'Welcome everywhere',
    description: 'Finds the right tone more often.',
    roles: ['clientManager'],
    moment: { id: 'rightTone', chance: 1.5 },
  },
  {
    level: 45,
    name: 'Great teacher',
    description: 'Colleagues learn twice as fast as on their own.',
    teaching: 2,
  },
  {
    level: 60,
    name: 'Known for it',
    description: 'Critical trades happen twice as often as at the start.',
    moment: { id: 'criticalTrade', chance: 2 },
    roles: ['trader'],
  },
  {
    level: 60,
    name: 'Everyone calls here first',
    description: 'Hears stories first hand twice as often as at the start.',
    moment: { id: 'firstHand', chance: 2 },
    roles: ['analyst'],
  },
  {
    level: 60,
    name: 'Calm in any storm',
    description: 'Second thoughts come twice as often as at the start.',
    moment: { id: 'secondThought', chance: 2 },
    roles: ['riskOfficer'],
  },
  {
    level: 60,
    name: 'Good spirit of the house',
    description: 'Good days happen twice as often as at the start.',
    moment: { id: 'goodDay', chance: 2 },
    roles: ['officeManager'],
  },
  {
    level: 60,
    name: 'Keeper of all secrets',
    description: 'Heart to heart talks happen twice as often as at the start.',
    roles: ['hrManager'],
    moment: { id: 'heartToHeart', chance: 2 },
  },
  {
    level: 60,
    name: 'They would follow anywhere',
    description: 'Finds the right words twice as often as at the start.',
    roles: ['deskLeader'],
    moment: { id: 'rightWords', chance: 2 },
  },
  {
    level: 60,
    name: 'Friend of the family',
    description: 'Finds the right tone twice as often as at the start.',
    roles: ['clientManager'],
    moment: { id: 'rightTone', chance: 2 },
  },
  {
    level: 75,
    name: 'Fourth item',
    description: 'Room for one more personal item.',
    itemSlots: 1,
  },
  {
    level: 99,
    name: 'Legend of the street',
    description: 'A desk that people come to see, with room for one more personal item.',
    itemSlots: 1,
  },
  // After 99 no skill grows any more. What still comes is for the people around them, and it comes slowly.
  {
    level: 110,
    name: 'Old master',
    description: 'Colleagues learn even faster from them.',
    teaching: 2.2,
  },
  {
    level: 125,
    name: 'Founder of a school',
    description: 'People say with pride that they learned here.',
    teaching: 2.4,
  },
  {
    level: 150,
    name: 'Living history',
    description: 'Has seen every kind of market, with room for one more personal item.',
    itemSlots: 1,
  },
  {
    level: 200,
    name: 'Teacher of teachers',
    description: 'Colleagues learn almost three times as fast as on their own.',
    teaching: 2.7,
  },
  {
    level: 250,
    name: 'Name on the building',
    description: 'Room for one more personal item.',
    itemSlots: 1,
  },
  {
    level: 300,
    name: 'Beyond any title',
    description: 'Colleagues learn three times as fast as on their own.',
    teaching: 3,
  },
]

/** Chance of a special moment whenever there is an occasion for it, by the skill at work. */
export const MOMENT_CHANCE: SkillCurve = [
  [1, 0.01],
  [30, 0.05],
  [50, 0.1],
  [70, 0.15],
  [99, 0.25],
]

/**
 * XP for what people go through, on top of one per second at work. Hard days and
 * mistakes teach the most. A feat without an entry here teaches nothing extra.
 */
export const FEAT_XP: readonly { feat: FeatId; xp: number; roles?: readonly StaffRole[] }[] = [
  { feat: 'downturnDays', xp: 0.5 },
  { feat: 'closedTrades', xp: 20, roles: ['trader'] },
  { feat: 'bigWins', xp: 15, roles: ['trader'] },
  { feat: 'bigLosses', xp: 30, roles: ['trader'] },
  { feat: 'rightStories', xp: 30, roles: ['analyst'] },
  { feat: 'rightStops', xp: 30, roles: ['riskOfficer'] },
  { feat: 'cleanDays', xp: 0.25, roles: ['officeManager'] },
]

/** Somebody who reached the limit of what they can become teaches from this level on, at least this well. */
export const MENTOR = { level: 8, teaching: 1.8 } as const
