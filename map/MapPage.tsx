import { useEffect, useMemo, useState } from 'react'
import { filterTree, hasFilter, NO_FILTER, type MapFilter } from './filter'
import { flatten, getParentNo, getTree, POINTS } from './map'
import { NextList } from './NextList'
import { PointRow } from './PointRow'
import { ReviewList } from './ReviewList'
import { STATE_IDS, STATES } from './states'

const TREE = getTree(POINTS)
const ALL = TREE.flatMap(flatten)
const NUMBERS = new Set(ALL.map(({ no }) => no))
const CHIP = 'rounded border px-3 py-2 text-sm'

const readHash = (): string => window.location.hash.slice(1)

/** A number with everything above it, so that it can be seen. */
const getPath = (no: string): string[] => {
  const parent = getParentNo(no)
  return parent === null ? [no] : [...getPath(parent), no]
}

/** The whole game at one glance. Shows what is in `points/`, and changes nothing. */
export function MapPage() {
  const [view, setView] = useState<'map' | 'next' | 'review'>('map')
  const [filter, setFilter] = useState<MapFilter>(NO_FILTER)
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(TREE.map(({ no }) => no)))
  const [target, setTarget] = useState(readHash)

  useEffect(() => {
    const follow = () => setTarget(readHash())
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [])

  // A link such as #2.3.1 opens the point, wherever it was clicked.
  useEffect(() => {
    if (!NUMBERS.has(target)) return
    setView('map')
    setFilter(NO_FILTER)
    setOpen((before) => new Set([...before, ...getPath(target)]))
    const frame = requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView({ block: 'center' }))
    return () => cancelAnimationFrame(frame)
  }, [target])

  const shown = useMemo(() => filterTree(TREE, filter), [filter])
  const toggle = (no: string) =>
    setOpen((before) => {
      const after = new Set(before)
      if (!after.delete(no)) after.add(no)
      return after
    })

  return (
    <main className="mx-auto max-w-7xl px-3 pt-5 pb-24 sm:px-6">
      <h1 className="text-xl font-semibold text-amber">Alpha Desk map</h1>
      <p className="mt-2 max-w-prose text-sm text-muted">
        Everything in the game and every wish for it. A number never changes, so “cross out 2.3.17” is all you have to say.
      </p>

      <div role="group" aria-label="View" className="mt-4 flex flex-wrap gap-2">
        {([['map', 'Map'], ['next', 'What comes next'], ['review', 'Review: chores and watching']] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => setView(id)}
            className={`${CHIP} ${view === id ? 'border-amber text-amber' : 'border-line text-muted hover:text-text'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {view === 'next' && <NextList nodes={ALL} />}
      {view === 'review' && <ReviewList nodes={ALL} />}
      {view === 'map' && (
        <>
          <div role="group" aria-label="Show only" className="mt-4 flex flex-wrap gap-2">
            {STATE_IDS.map((id) => {
              const { label, sign, text, box } = STATES[id]
              const isOn = filter.states.includes(id)
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isOn}
                  onClick={() =>
                    setFilter({
                      ...filter,
                      states: isOn ? filter.states.filter((state) => state !== id) : [...filter.states, id],
                    })
                  }
                  className={`${CHIP} ${text} ${isOn ? `${box} bg-raised` : 'border-line'}`}
                >
                  <span aria-hidden>{sign}</span> {label} {ALL.filter((node) => node.is === id).length}
                </button>
              )
            })}
            <button
              type="button"
              aria-pressed={filter.wishes}
              onClick={() => setFilter({ ...filter, wishes: !filter.wishes })}
              className={`${CHIP} ${filter.wishes ? 'border-text bg-raised' : 'border-line'}`}
            >
              <span aria-hidden>★</span> Peter asked for it {ALL.filter(({ wish }) => wish).length}
            </button>
          </div>
          <label className="mt-3 block text-xs text-muted">
            Search
            <input
              type="search"
              value={filter.search}
              onChange={(event) => setFilter({ ...filter, search: event.target.value })}
              placeholder="A word or a number"
              className="mt-1 block w-full max-w-md rounded border border-line bg-panel px-3 py-2 text-base text-text"
            />
          </label>
          <p className="mt-3 text-xs text-muted">
            Tap a name to open it. <span className="text-down">▲</span> means there is something in the review. Whatever has no star and is not in the game yet is a proposal by Claude.
          </p>

          {shown.length === 0 && <p className="mt-6 text-sm">Nothing found.</p>}
          <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
            {shown.map((part) => (
              <ul key={part.no} className="min-w-0 rounded border border-line bg-panel p-2 sm:p-3">
                <PointRow
                  node={part}
                  open={open}
                  showAll={hasFilter(filter)}
                  target={target}
                  numbers={NUMBERS}
                  onToggle={toggle}
                />
              </ul>
            ))}
          </div>
        </>
      )}
    </main>
  )
}
