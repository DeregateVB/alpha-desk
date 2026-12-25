import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from 'react'
import type { Destination, WorldId } from '../data/tabs'
import { findInGame, listPlaces, type Found, type PlaceView } from '../engine/finder'
import { getPageLabel, getTabLabels, getWorlds, isPlaceThere } from '../engine/worlds'
import { getOpenTopics, searchTopics, type TopicId, type WikiTopic } from '../help'
import type { GameState } from '../types/game'
import { Dialog } from './Dialog'
import { topicHint } from './hints'
import { Waiting } from './Waiting'

/** How many results of a kind show at once. */
const RESULTS_SHOWN = 6
const ROW = 'flex w-full flex-wrap items-baseline justify-between gap-x-6 px-3 py-2 text-left hover:bg-raised'

/** Next to the tabs, on every screen. */
export function FindButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex shrink-0 items-center gap-2 border-b border-l border-line pl-4 text-sm text-amber hover:text-text sm:pl-6"
      {...topicHint('find')}
    >
      <svg aria-hidden viewBox="0 0 16 16" className="size-4 fill-none stroke-current stroke-[1.5]">
        <circle cx="7" cy="7" r="4.5" />
        <path d="m10.5 10.5 4 4" />
      </svg>
      Find
      <kbd className="rounded border border-line px-1.5 text-xs text-muted max-lg:hidden">/</kbd>
    </button>
  )
}

/** Opens it with / or with Ctrl and K, but not while the player writes or another window is open. */
export function useFindKey(onFind: () => void) {
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const isAsked = event.key === '/' || (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey))
    const isWriting = event.target instanceof HTMLElement && event.target.matches('input, select, textarea')
    if (!isAsked || isWriting || document.querySelector('dialog[open]')) return
    event.preventDefault()
    onFind()
  })
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event)
    document.addEventListener('keydown', listen)
    return () => document.removeEventListener('keydown', listen)
  }, [])
}

interface FinderProps {
  state: GameState
  world: WorldId
  onClose: () => void
  onOpen: (found: Pick<Found, 'place' | 'picked' | 'companyId'>) => void
  onOpenTopic: (id: TopicId) => void
}

/** Every place in the game, and a search that leads straight to a person, a stock or an explanation. */
export function Finder({ state, world, onClose, onOpen, onOpenTopic }: FinderProps) {
  const [search, setSearch] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const id = useId()

  // On a touch screen the keyboard would cover the list of places.
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) field.current?.focus()
  }, [])

  const go = (action: () => void) => () => {
    onClose()
    action()
  }
  const isSearching = search.trim() !== ''
  return (
    <Dialog title="Find anything" onClose={onClose}>
      <form
        className="mb-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (isSearching) results.current?.querySelector('button')?.click()
        }}
      >
        <label htmlFor={id} className="mb-1 block text-xs text-muted">A person, a stock, a client or a word</label>
        <input
          ref={field}
          id={id}
          type="search"
          autoComplete="off"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          // At 16 pixels, because phones zoom in on anything smaller.
          className="w-full rounded border border-line bg-raised px-3 py-2 text-base"
        />
      </form>
      {/* Always as high as the window allows, so that it does not jump while the player types. */}
      <div ref={results} className="min-h-[70dvh]">
        {isSearching ? (
          <Results
            state={state}
            world={world}
            search={search}
            onOpen={(found) => go(() => onOpen(found))}
            onOpenTopic={(topicId) => go(() => onOpenTopic(topicId))}
          />
        ) : (
          <Places state={state} world={world} onOpen={(place) => go(() => onOpen({ place }))} />
        )}
      </div>
    </Dialog>
  )
}

interface PlacesProps {
  state: GameState
  world: WorldId
  onOpen: (place: Destination) => () => void
}

/** The whole game at a glance, the open world first. */
function Places({ state, world, onOpen }: PlacesProps) {
  const worlds = [...getWorlds()].sort((a, b) => Number(b.id === world) - Number(a.id === world))
  const seen = new Set<string>()
  return (
    <>
      {worlds.map(({ id, label }) => {
        // What both worlds share is only there once.
        const tabs = listPlaces(state, id).filter(({ tab }) => !seen.has(tab))
        for (const { tab } of tabs) seen.add(tab)
        return (
          <Group key={id} label={label}>
            {tabs.map((tab) => (
              <li key={tab.tab} className="px-3 py-2.5">
                <button type="button" onClick={onOpen(tab.place)} className="block w-full text-left hover:underline">
                  <span className="font-semibold text-amber">{tab.label}</span>
                  {tab.pages.length <= 1 && <Waiting count={tab.waiting} note={tab.note} />}
                  <span className="block text-xs text-muted">{tab.about}</span>
                </button>
                {tab.pages.length > 1 && <Pages pages={tab.pages} onOpen={onOpen} />}
              </li>
            ))}
          </Group>
        )
      })}
      <p className="text-xs text-muted">More appears here as you grow.</p>
    </>
  )
}

function Pages({ pages, onOpen }: { pages: readonly PlaceView[]; onOpen: PlacesProps['onOpen'] }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-2 text-xs">
      {pages.map(({ place, label, waiting, note }) => (
        <li key={label}>
          <button type="button" onClick={onOpen(place)} className="rounded border border-line px-3 py-1.5 hover:bg-raised">
            {label}
            <Waiting count={waiting} note={note} />
          </button>
        </li>
      ))}
    </ul>
  )
}

interface ResultsProps {
  state: GameState
  world: WorldId
  search: string
  onOpen: (found: Found) => () => void
  onOpenTopic: (id: TopicId) => () => void
}

function Results({ state, world, search, onOpen, onOpenTopic }: ResultsProps) {
  const groups = findInGame(state, world, search, RESULTS_SHOWN)
  const topics = searchTopics(getOpenTopics(getTabLabels()), search)
  if (groups.length + topics.length === 0) return <p className="text-muted">Nothing has that name.</p>
  return (
    <>
      {groups.map(({ id, label, found, more }) => (
        <Group key={id} label={label} more={more}>
          {found.map((entry) => (
            <li key={entry.key}>
              <button type="button" onClick={onOpen(entry)} className={ROW}>
                <span>{entry.title}</span>
                <span className="text-xs text-muted">{entry.note}</span>
              </button>
            </li>
          ))}
        </Group>
      ))}
      {topics.length > 0 && (
        <Group label="Explained in the wiki" more={topics.length - RESULTS_SHOWN}>
          {topics.slice(0, RESULTS_SHOWN).map((topic) => (
            <TopicRow key={topic.id} topic={topic} state={state} search={search} onOpen={onOpen} onOpenTopic={onOpenTopic} />
          ))}
        </Group>
      )}
    </>
  )
}

interface TopicRowProps extends Omit<ResultsProps, 'world'> {
  topic: WikiTopic
}

/** What it is, and the way to where it is used. */
function TopicRow({ topic: { id, title, short, list, tab, page }, state, search, onOpen, onOpenTopic }: TopicRowProps) {
  const word = search.trim().toLowerCase()
  // Such as one perk or one piece of gear, which has no page of its own.
  const entry = title.toLowerCase().includes(word)
    ? undefined
    : list?.entries().find(({ name }) => name.toLowerCase().includes(word))
  const place = tab ? ({ tab, page } as Destination) : null
  const isThere = place !== null && getWorlds().some((world) => isPlaceThere(state, world.id, place))
  return (
    <li className="flex items-center">
      <button type="button" onClick={onOpenTopic(id)} className="min-w-0 grow px-3 py-2 text-left hover:bg-raised">
        <span className="block">{entry ? `${entry.name}, see ${title}` : title}</span>
        <span className="block text-xs text-muted">{entry ? entry.text : short}</span>
      </button>
      {isThere && (
        <button
          type="button"
          onClick={onOpen({ key: id, title, note: short, place })}
          className="m-2 shrink-0 rounded border border-line px-3 py-1.5 text-xs text-amber hover:bg-raised"
        >
          Go to {getPageLabel(place)}
        </button>
      )}
    </li>
  )
}

function Group({ label, more = 0, children }: { label: string; more?: number; children: ReactNode }) {
  return (
    <section aria-label={label} className="mb-5">
      <h3 className="mb-1.5 text-xs text-muted">{label}</h3>
      <ul className="divide-y divide-line rounded border border-line">{children}</ul>
      {more > 0 && <p className="mt-1.5 text-xs text-muted">{more} more. Type another word to narrow it down.</p>}
    </section>
  )
}
