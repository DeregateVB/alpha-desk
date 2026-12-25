import { getSwitches } from './switches'

/**
 * Work that is done once, however many people ask for it. Both ways only suit questions whose
 * answer never changes, and nothing here changes what the answer is.
 */

/** For a reader that looks at one state, and lives no longer than that. */
export function rememberEach<Subject, Answer>(read: (subject: Subject) => Answer): (subject: Subject) => Answer {
  const known = new Map<Subject, Answer>()
  return (subject) => {
    let answer = known.get(subject)
    if (answer === undefined) known.set(subject, (answer = read(subject)))
    return answer
  }
}

/**
 * For what follows from an object alone, such as a person or the whole state. The game replaces
 * them when they change and never edits them. A switch may change any answer, so all are asked anew.
 */
export function rememberWhile<Subject extends object, Answer>(read: (subject: Subject) => Answer): (subject: Subject) => Answer {
  // Filled at the first question, because files that need each other are still loading now.
  let switches: ReturnType<typeof getSwitches> | undefined
  let known = new WeakMap<Subject, Answer>()
  return (subject) => {
    if (switches !== getSwitches()) {
      switches = getSwitches()
      known = new WeakMap()
    }
    let answer = known.get(subject)
    if (answer === undefined) known.set(subject, (answer = read(subject)))
    return answer
  }
}
