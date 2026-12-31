import { BOOKS_BY_ID, getBookBranch } from '../data/honours'
import { LINE_LEVELS, SKILL_LINES } from '../data/skillLines'
import { TRAIT_RARITIES } from '../data/traits'
import type { Learner, SkillBranch, SkillLine } from '../types/game'
import { hashText, nextUniform } from './rng'
import { isFeatureOn } from './switches'
import { pickBy } from './traits'

/**
 * Skill lines: one more branch that a person finds in themselves at work. Which one, and
 * when, follows from their id, so nothing has to be saved before, and nobody can read it
 * from a save. Once found it is written down in `line`, so new lines change nobody.
 *
 * Only `findOutLine` may use the hidden part. Someone who sees it earlier, such as
 * personnel staff, would get a guess from `drawLine` here.
 */

type Person = Pick<Learner, 'id' | 'role'>

const LINES_BY_ID: ReadonlyMap<string, SkillLine> = new Map(SKILL_LINES.map((line) => [line.id, line]))

/** The line that a person has found. In a job that it does not fit, it counts for nothing. */
export function findLine({ role, line }: Pick<Learner, 'role' | 'line'>): SkillLine | undefined {
  const found = line ? LINES_BY_ID.get(line) : undefined
  return found?.roles.includes(role) ? found : undefined
}

const drawLine = ({ id, role }: Person): SkillLine | undefined =>
  pickBy(
    nextUniform(hashText(`line:${role}:${id}`)).value,
    SKILL_LINES.filter(({ roles }) => roles.includes(role)),
    ({ rarity }) => TRAIT_RARITIES[rarity].weight,
  )

const getLineLevel = ({ id }: Person): number =>
  LINE_LEVELS.min + (hashText(`level:${id}`) % (LINE_LEVELS.max - LINE_LEVELS.min + 1))

/** There is a line that this person has not found yet. */
export const canFindLine = (person: Learner): boolean =>
  isFeatureOn('skillLines') && !findLine(person) && SKILL_LINES.some(({ roles }) => roles.includes(person.role))

/** Shows the line of whoever has worked for long enough. A plan learns it after everything else. */
export function findOutLine<T extends Learner>(person: T): T {
  if (!isFeatureOn('skillLines') || person.level < LINE_LEVELS.min) return person
  if (findLine(person) || person.level < getLineLevel(person)) return person
  const line = drawLine(person)
  if (!line) return person
  const { skillPlan } = person
  return { ...person, line: line.id, skillPlan: skillPlan.length > 0 ? [...skillPlan, line.id] : skillPlan }
}

/** For saves: a line that is gone is forgotten, so the person finds another one. */
export const readLine = (raw: unknown): string | null => (typeof raw === 'string' && LINES_BY_ID.has(raw) ? raw : null)

/** What the books of a person open: small lines of their own, and second skill lines. */
export function getBookBranches({ id, role, line, perks = [] }: Pick<Learner, 'role' | 'line'> & Partial<Pick<Learner, 'id' | 'perks'>>): SkillBranch[] {
  const branches: SkillBranch[] = []
  const add = (branch: SkillBranch | undefined): void => {
    if (branch && branch.id !== line && !branches.some((known) => known.id === branch.id)) branches.push(branch)
  }
  for (const perk of perks) {
    const book = BOOKS_BY_ID.get(perk)
    if (!book?.roles.includes(role)) continue
    if (book.steps.length > 0) add(getBookBranch(book))
    if (book.unlocksLine) add(findLine({ role, line: book.unlocksLine }))
    if (book.extraLine && id !== undefined) {
      const open = SKILL_LINES.filter((other) => other.roles.includes(role) && other.id !== line)
      add(pickBy(nextUniform(hashText(`line2:${role}:${id}`)).value, open, ({ rarity }) => TRAIT_RARITIES[rarity].weight))
    }
  }
  return branches
}
