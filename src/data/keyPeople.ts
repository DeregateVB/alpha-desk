import type { KeyPost, PersonGrade } from '../types/game'

/**
 * Jobs beside the factory manager, one entry each. Whoever has the job does its
 * `duties` with their own skill. Until then the manager does them on the side, and
 * worse. To add a job, append it here and give it a duty that nobody else has. To
 * remove one, delete it: the manager takes over, and saves drop whoever had it.
 * `scope` says whether each plant can have one, or the company needs only one.
 *
 * Wages rise far slower than what a good person brings to a large factory, but are too
 * much for a small one. People who are gone from a list keep their job in a save.
 */
export const KEY_POSTS: readonly KeyPost[] = [
  {
    id: 'floor',
    name: 'Floor manager',
    scope: 'plant',
    description: 'Leads the workers of a plant, so they get more done, and sets the pace of the lines. Only they can run an extra shift when a big order would be late.',
    duties: ['leadership', 'production'],
  },
  {
    id: 'hiring',
    name: 'Hiring manager',
    scope: 'plant',
    description: 'Hires and fires workers of a plant as orders change. A good one finds people who are trained already. Takes care of the cleaners too.',
    duties: ['hiring', 'cleaning'],
  },
  {
    id: 'training',
    name: 'Training officer',
    scope: 'company',
    description: 'Picks the courses for workers. A good one trains more people for the same budget. Now and then finds a talent among the workers who can do a job in your team. Has nothing to do without a training budget.',
    duties: ['training'],
  },
  {
    id: 'logistics',
    name: 'Logistics officer',
    scope: 'company',
    description: 'Books trucks with a shipping partner. A good one needs fewer trucks for the same goods, and signs the right contracts at the right time.',
    duties: ['logistics'],
  },
  {
    id: 'technology',
    name: 'Chief technology officer',
    scope: 'company',
    description: 'Leads the research. A good one reaches the next quality level with less money.',
    duties: ['research'],
  },
]

/**
 * How good the people for each job are. `candidates.ts` makes up someone for each grade, anew
 * in each game, and another one once they have a job. So there are enough for any number of plants.
 */
export const KEY_GRADES: Readonly<Record<string, readonly PersonGrade[]>> = {
  floor: [
    { id: 'floor-bruno', skill: 22, salaryAnnual: 30_000 },
    { id: 'floor-nadia', skill: 42, salaryAnnual: 60_000 },
    { id: 'floor-jonas', skill: 66, salaryAnnual: 170_000 },
    { id: 'floor-mei', skill: 90, salaryAnnual: 550_000 },
  ],
  hiring: [
    { id: 'hiring-pia', skill: 24, salaryAnnual: 20_000 },
    { id: 'hiring-samuel', skill: 45, salaryAnnual: 35_000 },
    { id: 'hiring-clara', skill: 68, salaryAnnual: 75_000 },
    { id: 'hiring-idris', skill: 91, salaryAnnual: 180_000 },
  ],
  training: [
    { id: 'training-tom', skill: 26, salaryAnnual: 20_000 },
    { id: 'training-elena', skill: 48, salaryAnnual: 35_000 },
    { id: 'training-hugo', skill: 70, salaryAnnual: 65_000 },
    { id: 'training-asha', skill: 93, salaryAnnual: 120_000 },
  ],
  logistics: [
    { id: 'logistics-ed', skill: 23, salaryAnnual: 20_000 },
    { id: 'logistics-yuna', skill: 44, salaryAnnual: 40_000 },
    { id: 'logistics-carlos', skill: 67, salaryAnnual: 90_000 },
    { id: 'logistics-freya', skill: 92, salaryAnnual: 220_000 },
  ],
  technology: [
    { id: 'technology-lena', skill: 28, salaryAnnual: 30_000 },
    { id: 'technology-kofi', skill: 50, salaryAnnual: 60_000 },
    { id: 'technology-yara', skill: 71, salaryAnnual: 90_000 },
    { id: 'technology-rafe', skill: 94, salaryAnnual: 200_000 },
  ],
}

export const KEY_POSTS_BY_ID: ReadonlyMap<string, KeyPost> = new Map(
  KEY_POSTS.map((post) => [post.id, post]),
)
