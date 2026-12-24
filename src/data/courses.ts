import { goalPrice } from './money'
import { lasts } from './pace'

/**
 * Courses that the firm pays for. Each makes one skill better, which the player picks, and
 * nobody takes the same one twice. So a few dollars more never replace years of work. The
 * cheapest first. One can be deleted at any time.
 */
export interface Course {
  id: string
  name: string
  description: string
  cost: number
  /** In market days. */
  days: number
  /** Skill points for somebody who knows nothing yet. Whoever is good already learns less. */
  gain: number
  /** How much faster people tire while they study. */
  tiring: number
}

export const COURSES: readonly Course[] = [
  {
    id: 'evening-class',
    name: 'Evening class',
    description: 'A plastic chair, a tired teacher and a good book list.',
    cost: goalPrice('first', 'short', 2),
    days: lasts('medium', 0.5),
    gain: 5,
    tiring: 1.3,
  },
  {
    id: 'seminar',
    name: 'Seminar',
    description: 'Three speakers who really did it, and one who only talks.',
    cost: goalPrice('first', 'medium'),
    days: lasts('medium'),
    gain: 9,
    tiring: 1.5,
  },
  {
    id: 'exam',
    name: 'Professional exam',
    description: 'A thousand pages. Half of all people fail the first time, so they learn at night.',
    cost: goalPrice('small', 'medium'),
    days: lasts('medium', 2),
    gain: 14,
    tiring: 1.8,
  },
  {
    id: 'university',
    name: 'University degree',
    description: 'Professors, long papers and friends for life.',
    cost: goalPrice('small', 'long'),
    days: lasts('long', 0.5),
    gain: 20,
    tiring: 1.5,
  },
  {
    id: 'mentor',
    name: 'Student of a legend',
    description: 'Somebody who has seen every crash takes you along, if the price is right.',
    cost: goalPrice('large', 'long'),
    days: lasts('long'),
    gain: 28,
    tiring: 1.3,
  },
]

export const COURSES_BY_ID: ReadonlyMap<string, Course> = new Map(COURSES.map((course) => [course.id, course]))
