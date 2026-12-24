import type { CeoCandidate, ManagementPost } from '../types/game'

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

/** Nobody runs two companies at once. People can be added and deleted at any time. */
export const CEO_CANDIDATES: readonly CeoCandidate[] = [
  { id: 'ceo-lotte', name: 'Lotte Brehm', skill: 24, salaryAnnual: 45_000, boldness: 0.2 },
  { id: 'ceo-marek', name: 'Marek Dvorak', skill: 36, salaryAnnual: 70_000, boldness: 0.8 },
  { id: 'ceo-amina', name: 'Amina Diallo', skill: 47, salaryAnnual: 105_000, boldness: 0.5 },
  { id: 'ceo-henrik', name: 'Henrik Solberg', skill: 58, salaryAnnual: 160_000, boldness: 0.1 },
  { id: 'ceo-carla', name: 'Carla Fontes', skill: 66, salaryAnnual: 220_000, boldness: 0.7 },
  { id: 'ceo-daniel', name: 'Daniel Osei', skill: 75, salaryAnnual: 320_000, boldness: 0.4 },
  { id: 'ceo-irina', name: 'Irina Volkova', skill: 84, salaryAnnual: 460_000, boldness: 0.9 },
  { id: 'ceo-takeshi', name: 'Takeshi Mori', skill: 93, salaryAnnual: 650_000, boldness: 0.3 },
]
