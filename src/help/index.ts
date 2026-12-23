import { getSwitchedOff } from '../engine/switches'
import type { TabId } from '../types/game'
import { BASICS } from './basics'
import { COMPANY } from './company'
import { FIRM } from './firm'
import { PEOPLE } from './people'
import { TRADING } from './trading'
import type { Topic } from './types'

/**
 * Everything that the game explains, in the order of the wiki. Hints on hover and the wiki
 * both read this list. To explain something new, add a topic to the file of its group and
 * put `<Term id="...">` around its label. To remove one, delete it: the type check then
 * names every place that still asks for it.
 */
const GROUPS = {
  Basics: BASICS,
  Trading: TRADING,
  People: PEOPLE,
  'Your trading firm': FIRM,
  'Your company': COMPANY,
}

type KeysOf<T> = T extends unknown ? keyof T : never
export type TopicId = KeysOf<(typeof GROUPS)[keyof typeof GROUPS]>

export interface WikiTopic extends Topic {
  id: TopicId
  group: string
}

export const TOPICS: readonly WikiTopic[] = Object.entries(GROUPS).flatMap(([group, topics]) =>
  Object.entries<Topic>(topics).map(([id, topic]) => ({ ...topic, id: id as TopicId, group })),
)

const TOPICS_BY_ID: ReadonlyMap<string, WikiTopic> = new Map(TOPICS.map((topic) => [topic.id, topic]))

export const getTopic = (id: string): WikiTopic | undefined => TOPICS_BY_ID.get(id)

/** Topics about parts of the game that are there now. `tabs` has the names of all open tabs. */
export function getOpenTopics(tabs: Readonly<Partial<Record<TabId, string>>>): WikiTopic[] {
  const off = getSwitchedOff()
  return TOPICS.filter(({ tab, needs }) => (!tab || tab in tabs) && (!needs || !off.includes(needs)))
}

/** Topics with every word of the search. Those with it in the title come first. */
export function searchTopics(topics: readonly WikiTopic[], search: string): readonly WikiTopic[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return topics
  const hasAll = (text: string) => words.every((word) => text.toLowerCase().includes(word))
  const getText = ({ title, short, more = [], sums = [], list }: WikiTopic) =>
    [
      title,
      short,
      ...more,
      ...sums,
      ...(list?.entries().flatMap(({ name, text }) => [name, text]) ?? []),
    ].join(' ')
  const found = topics.filter((topic) => hasAll(getText(topic)))
  return [...found.filter(({ title }) => hasAll(title)), ...found.filter(({ title }) => !hasAll(title))]
}
