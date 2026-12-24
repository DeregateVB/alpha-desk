import { useEffect, useId, useRef, useState } from 'react'
import type { GameSnapshot } from '../engine/store'
import { getOpenTopics, searchTopics, type TopicId, type WikiTopic } from '../help'
import type { TabId } from '../data/tabs'
import type { Place } from './screens'

const HEADING = 'mt-6 mb-2 text-sm font-semibold'
const LINK = 'text-amber underline underline-offset-2 hover:no-underline'

interface WikiTabProps {
  snapshot: GameSnapshot
  /** Null: the first topic. */
  topicId: TopicId | null
  tabLabels: Readonly<Partial<Record<TabId, string>>>
  onOpen: (id: TopicId) => void
  onOpenTab: (id: TabId, place: Place) => void
}

/** Explains everything in the game. The texts are in `src/help/`. */
export function WikiTab({ snapshot, topicId, tabLabels, onOpen, onOpenTab }: WikiTabProps) {
  const [search, setSearch] = useState('')
  const searchId = useId()
  const top = useRef<HTMLDivElement>(null)
  // Banners above the tabs can fill the screen, and the page before may have been scrolled down.
  // The braces matter: browsers return a promise here, which React would take for a clean-up.
  useEffect(() => {
    top.current?.scrollIntoView()
  }, [topicId])
  const topics = getOpenTopics(tabLabels)
  const found = searchTopics(topics, search)
  const topic = topics.find(({ id }) => id === topicId) ?? topics[0]

  return (
    <div ref={top} className="grid scroll-mt-80 gap-6 sm:scroll-mt-36 md:grid-cols-[15rem_1fr]">
      <nav aria-label="Topics" className="md:max-h-[calc(100vh-12rem)] md:overflow-y-auto">
        <label htmlFor={searchId} className="mb-1 block text-xs text-muted">Search</label>
        <input
          id={searchId}
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="w-full rounded border border-line bg-panel px-3 py-1.5 text-sm"
        />
        <TopicPicker topics={found} openId={topic?.id} onOpen={onOpen} />
      </nav>
      {topic && (
        <TopicPage
          topic={topic}
          topics={topics}
          snapshot={snapshot}
          tabLabels={tabLabels}
          onOpen={onOpen}
          onOpenTab={onOpenTab}
        />
      )}
    </div>
  )
}

interface TopicPickerProps {
  topics: readonly WikiTopic[]
  openId: TopicId | undefined
  onOpen: (id: TopicId) => void
}

/** A list on wide screens, and one menu on narrow ones, where the list would hide the page. */
function TopicPicker({ topics, openId, onOpen }: TopicPickerProps) {
  if (topics.length === 0) return <p className="mt-3 text-sm text-muted">Nothing found.</p>
  const groups = [...new Set(topics.map(({ group }) => group))].map((name) => ({
    name,
    topics: topics.filter(({ group }) => group === name),
  }))
  return (
    <>
      <select
        aria-label="Topic"
        value={topics.some(({ id }) => id === openId) ? openId : ''}
        onChange={(event) => onOpen(event.target.value as TopicId)}
        className="mt-3 w-full rounded border border-line bg-panel px-3 py-2 text-sm md:hidden"
      >
        <option value="" disabled>{topics.length} topics found</option>
        {groups.map((group) => (
          <optgroup key={group.name} label={group.name}>
            {group.topics.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
          </optgroup>
        ))}
      </select>
      <div className="hidden md:block">
        {groups.map((group) => (
          <section key={group.name} aria-label={group.name}>
            <h2 className="mt-4 mb-1 text-xs text-muted">{group.name}</h2>
            <ul>
              {group.topics.map(({ id, title }) => (
                <li key={id}>
                  <button
                    type="button"
                    aria-current={id === openId ? 'page' : undefined}
                    onClick={() => onOpen(id)}
                    className={`w-full border-l-2 px-3 py-1 text-left text-sm -outline-offset-2 ${
                      id === openId
                        ? 'border-amber text-text'
                        : 'border-line text-muted hover:text-text'
                    }`}
                  >
                    {title}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}

interface TopicPageProps extends Omit<WikiTabProps, 'topicId'> {
  topic: WikiTopic
  /** All that can be linked to. */
  topics: readonly WikiTopic[]
}

function TopicPage({ topic, topics, snapshot, tabLabels, onOpen, onOpenTab }: TopicPageProps) {
  const { title, short, more = [], sums = [], list, now, tab, page, related = [] } = topic
  const values = now?.(snapshot.state) ?? []
  const entries = list?.entries() ?? []
  const links = topics.filter(({ id }) => related.includes(id))
  return (
    <article aria-labelledby="topic-title" className="max-w-2xl text-sm leading-relaxed">
      <h2 id="topic-title" className="text-lg font-semibold text-amber">{title}</h2>
      <p className="mt-2 text-base">{short}</p>
      {more.map((text) => <p key={text} className="mt-3">{text}</p>)}

      {sums.length > 0 && (
        <>
          <h3 className={HEADING}>The idea behind the numbers</h3>
          <ul className="list-disc space-y-1.5 pl-5 marker:text-muted">
            {sums.map((text) => <li key={text}>{text}</li>)}
          </ul>
        </>
      )}

      {values.length > 0 && (
        <>
          <h3 className={HEADING}>In your game right now</h3>
          <dl className="grid w-fit grid-cols-[auto_auto] gap-x-8 gap-y-1 tabular-nums">
            {values.map(({ label, value }) => (
              <div key={label} className="contents">
                <dt className="text-muted">{label}</dt>
                <dd className="text-right font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {list && entries.length > 0 && (
        <>
          <h3 className={HEADING}>{list.title}</h3>
          <dl className="divide-y divide-line border-y border-line">
            {entries.map(({ name, text }) => (
              <div key={name} className="py-2 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-4">
                <dt className="font-semibold">{name}</dt>
                <dd className="text-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {(links.length > 0 || tab) && (
        <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
          {links.map(({ id, title: name }) => (
            <button key={id} type="button" className={LINK} onClick={() => onOpen(id)}>{name}</button>
          ))}
          {tab && (
            <button type="button" className={LINK} onClick={() => onOpenTab(tab, { page })}>
              Go to {tabLabels[tab]}
            </button>
          )}
        </p>
      )}
    </article>
  )
}
