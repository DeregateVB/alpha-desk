import { getTopic, type TopicId } from '../help'

/**
 * A hint for anything that has no page in the wiki, such as why a button is off:
 * `<button {...hint('Not enough cash')}>`. Use it instead of `title`, which never shows on
 * touch screens. For words that the wiki explains, use `<Term>`.
 */
export const hint = (text: string | undefined) =>
  text ? { 'data-hint': text, 'aria-description': text } : {}

/** For what the wiki explains but `<Term>` cannot go around, such as a button. */
export const topicHint = (id: TopicId) => hint(getTopic(id)?.short)
