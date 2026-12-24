import type { ManagementPost, PersonGrade } from '../types/game'

/**
 * The people who run subsidiaries. The player picks the CEO, and the CEO picks
 * everyone else. To add a job, append it here with a duty that nobody else has, and
 * give it a tree in `SKILL_TREES`. Both can be deleted at any time: the CEO takes over.
 */
export const MANAGEMENT_POSTS: readonly ManagementPost[] = [
  {
    id: 'group-operations',
    name: 'Head of production',
    description: 'Keeps costs down. Shows other companies of your group how to save, too.',
    duty: 'costs',
  },
  {
    id: 'group-staff',
    name: 'Head of staff',
    description: 'Lets the company grow without trouble. Lends a team to others of your group that grow.',
    duty: 'growth',
  },
  {
    id: 'group-research',
    name: 'Head of research',
    description: 'Reaches the next quality level with less money. Shares know-how with your other companies.',
    duty: 'research',
  },
]

/** How good the CEOs are who can be hired. `candidates.ts` makes up one of each grade per game. */
export const CEO_GRADES: readonly PersonGrade[] = [
  { id: 'ceo-lotte', skill: 24, salaryAnnual: 45_000 },
  { id: 'ceo-marek', skill: 36, salaryAnnual: 70_000 },
  { id: 'ceo-amina', skill: 47, salaryAnnual: 105_000 },
  { id: 'ceo-henrik', skill: 58, salaryAnnual: 160_000 },
  { id: 'ceo-carla', skill: 66, salaryAnnual: 220_000 },
  { id: 'ceo-daniel', skill: 75, salaryAnnual: 320_000 },
  { id: 'ceo-irina', skill: 84, salaryAnnual: 460_000 },
  { id: 'ceo-takeshi', skill: 93, salaryAnnual: 650_000 },
]
