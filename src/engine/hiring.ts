import { FAME_TEMPTATION, HIRING_SCALE, KNOWN_NAME } from '../data/config'
import { decide, type Leanings, type Option, type Reason } from './decision'

/**
 * How anybody in charge fills a job, whatever the job is: they compare who is there with who
 * else could do it. It knows nothing about companies, so a board, a CEO or the chief of a
 * trading team can all use it. The caller finds the applicants and carries out the choice.
 *
 * Everything counts in points of skill for this job. Bad judges misread people, fall for big
 * names, and keep or hire whom they like.
 */
export interface Applicant<T> {
  person: T
  /** How good they would be at it, from 1 to 99. */
  skill: number
  /** How much larger their last employer was, as a factor. */
  fame?: number
  /** Whoever chooses has worked with them before. */
  isFriend?: boolean
  /** What else speaks for them with somebody who likes that, such as youth. */
  leans?: Leanings
  /** They work here already, so nobody can overlook them. */
  isKnown?: boolean
}

export interface Vacancy {
  /** How well the job is done now, by whoever does it. */
  skill: number
  /** Points that somebody else must be better by to be worth the change. Below 0: it is time for a change anyway. */
  hurdle: number
  /** Whether somebody would have to go. */
  isTaken: boolean
}

export function chooseForJob<T>(
  rngState: number,
  { skill: now, hurdle, isTaken }: Vacancy,
  applicants: readonly Applicant<T>[],
  /** Of whoever chooses. */
  skill: number,
  nature: Leanings = {},
): { rngState: number; picked: T | null; reason: Reason | 'friend' } {
  const options = applicants.map(({ person, skill: theirs, fame = 0, isFriend, leans, isKnown }): Option<T> => ({
    choice: person,
    value: theirs - now - hurdle,
    scale: HIRING_SCALE,
    temptation: fame > KNOWN_NAME ? FAME_TEMPTATION : 0,
    isKnown,
    // Loyal people stand by those who are here, and by those they know.
    leans: { ...leans, loyal: (isFriend ? 1 : 0) - (isTaken ? 1 : 0), ...(isTaken && { bold: (leans?.bold ?? 0) + 0.5 }) },
  }))
  const decision = decide(rngState, options, skill, nature)
  return {
    rngState: decision.rngState,
    picked: decision.picked?.choice ?? null,
    // A leaning towards loyalty speaks for a friend, or against whoever is there now.
    reason: decision.picked?.reason === 'loyal' && applicants.some(({ person, isFriend }) => isFriend && person === decision.picked?.choice) ? 'friend' : (decision.picked?.reason ?? 'worth'),
  }
}
