import type { Perk, SkillBook, SkillBranch, TitlePerk } from '../types/game'
import { SKILL_BOOKS } from './batchE/books'
import { TITLES } from './batchE/titles'

/** Title perks and skill books: what people earn or come across at work. */
export { SKILL_BOOKS, TITLES }

export const BOOKS_BY_ID: ReadonlyMap<string, SkillBook> = new Map(SKILL_BOOKS.map((book) => [book.id, book]))

export const HONOURS_BY_ID: ReadonlyMap<string, TitlePerk | SkillBook> = new Map(
  [...TITLES, ...SKILL_BOOKS].map((entry) => [entry.id, entry]),
)

/** The branch of a book that has steps of its own. */
export const getBookBranch = ({ id, name, description, steps }: SkillBook): SkillBranch => ({
  id: `${id}-line`,
  name,
  description,
  steps,
})

export const HONOUR_PERKS: readonly Perk[] = [
  ...TITLES,
  ...SKILL_BOOKS,
  ...SKILL_BOOKS.flatMap(({ steps }) => steps.map((step): Perk => ({ ...step, kind: 'line' }))),
]
