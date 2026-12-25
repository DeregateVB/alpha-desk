import { useState } from 'react'
import { buildRoom, swapRooms } from '../engine/actions'
import { getRoomsView, type PlaceView, type RoomPersonView, type RoomsView } from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import { ConfirmButton } from './ConfirmButton'
import { Explain } from './Explain'
import { formatMoney, formatPercent } from './format'
import { Section } from './Section'
import { Term } from './Term'

const BUTTON =
  'rounded border border-line px-3 py-1.5 text-xs tabular-nums hover:bg-raised disabled:opacity-50 disabled:hover:bg-transparent'

/** Tailwind has to see whole class names. */
const COLUMNS: Readonly<Record<number, string>> = { 3: 'grid-cols-3', 4: 'grid-cols-4' }

/** The floor plan of a large building. The player decides what is where, and people pick a room alone. */
export function RoomsPage({ snapshot }: { snapshot: GameSnapshot }) {
  const [picked, setPicked] = useState(0)
  /** The next click on the plan swaps the two. */
  const [isSwapping, setSwapping] = useState(false)
  const view = getRoomsView(snapshot.state)
  if (!view) return null
  const place = view.places.find((entry) => entry.place === picked) ?? view.places[0]

  const onPick = (next: number) => {
    if (isSwapping && place && next !== place.place) gameStore.dispatch((s) => swapRooms(s, place.place, next))
    setSwapping(false)
    setPicked(next)
  }

  return (
    <div>
      <Explain id="rooms">
        You plan the <Term id="rooms">rooms</Term>, and your people choose where they sit. What stands side by side matters.
      </Explain>
      <Totals view={view} />
      <div className="mt-4 grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <div>
          <ul aria-label="Floor plan" className={`grid gap-px overflow-hidden rounded border border-line bg-line ${COLUMNS[view.columns] ?? 'grid-cols-3'}`}>
            {view.places.map((entry) => (
              <li key={entry.place} className="min-w-0">
                <Tile entry={entry} isPicked={entry.place === place?.place} isTarget={isSwapping} onPick={() => onPick(entry.place)} />
              </li>
            ))}
          </ul>
          {view.hallway.length > 0 && (
            <p className="mt-2 text-xs text-muted">
              Without a desk in a room: {view.hallway.join(', ')}. They work as usual, but no room helps them.
            </p>
          )}
        </div>
        {place && <PlaceDetails key={place.place} place={place} view={view} isSwapping={isSwapping} onSwap={() => setSwapping(!isSwapping)} />}
      </div>
    </div>
  )
}

function Totals({ view: { totals } }: { view: RoomsView }) {
  return (
    <dl className="mt-2 flex flex-wrap gap-x-8 gap-y-2 text-sm tabular-nums">
      {totals.map(({ label, change, isGood }) => {
        const share = change === null ? '–' : `${change < 0 ? '−' : '+'}${formatPercent(Math.abs(change), 1)}`
        const isNothing = !change || !/[1-9]/.test(share)
        return (
          <div key={label}>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className={isNothing ? 'text-muted' : change > 0 === isGood ? 'text-up' : 'text-down'}>{share}</dd>
          </div>
        )
      })}
    </dl>
  )
}

function Tile({ entry, isPicked, isTarget, onPick }: { entry: PlaceView; isPicked: boolean; isTarget: boolean; onPick: () => void }) {
  const { name, desks, people, noise, noiseWord } = entry
  return (
    <button
      type="button"
      aria-pressed={isPicked}
      onClick={onPick}
      className={`flex h-full min-h-28 w-full flex-col items-start gap-2 p-2 text-left text-xs -outline-offset-2 sm:min-h-36 sm:p-3 ${
        isPicked ? 'bg-raised shadow-[inset_0_0_0_2px_var(--color-amber)]' : isTarget ? 'bg-panel hover:bg-raised hover:shadow-[inset_0_0_0_2px_var(--color-up)]' : 'bg-panel hover:bg-raised'
      }`}
    >
      <span className="font-semibold break-words hyphens-auto sm:text-sm">{name}</span>
      {desks > 0 && (
        <span className="flex flex-wrap gap-1" aria-label={`${people.length} of ${desks} desks taken`}>
          {Array.from({ length: desks }, (_, i) => (
            <span key={i} className={`size-2 rounded-xs sm:size-3 ${i < people.length ? 'bg-amber' : 'border border-line'}`} />
          ))}
        </span>
      )}
      <span className={`mt-auto ${desks > 0 && noise > 1.25 ? 'text-down' : 'text-muted'}`}>{noiseWord}</span>
    </button>
  )
}

function PlaceDetails({ place, view, isSwapping, onSwap }: { place: PlaceView; view: RoomsView; isSwapping: boolean; onSwap: () => void }) {
  return (
    <div className="flex flex-col gap-4 rounded border border-line bg-panel p-4 text-sm">
      <div>
        <h3 className="text-base font-semibold">{place.name}</h3>
        <p className="mt-1 text-xs text-muted">{place.description}</p>
        <Facts facts={place.facts} />
        <p className="mt-2 text-xs text-muted">
          {place.noiseWord} here. Beside it: {place.beside.join(', ')}.
        </p>
      </div>
      {place.people.length > 0 && (
        <ul className="flex flex-col gap-2 border-t border-line pt-3 text-xs">
          {place.people.map((person) => (
            <Person key={person.id} person={person} />
          ))}
        </ul>
      )}
      <button type="button" aria-pressed={isSwapping} onClick={onSwap} className={`self-start ${BUTTON} ${isSwapping ? 'border-up text-up' : ''}`}>
        {isSwapping ? 'Now click the other room, or here to stop' : 'Swap with another room, free'}
      </button>
      <Section title={`Build something else here for ${formatMoney(view.roomCost)}`}>
        <ul className="flex flex-col divide-y divide-line">
          {view.options
            .filter(({ id }) => id !== place.roomId)
            .map((option) => (
              <li key={option.id} className="flex items-start justify-between gap-3 py-2">
                <div>
                  <div>{option.name}</div>
                  <Facts facts={option.facts} />
                </div>
                {view.canBuild ? (
                  <ConfirmButton
                    label={`Build a ${option.name.toLowerCase()} here`}
                    onConfirm={() => gameStore.dispatch((s) => buildRoom(s, place.place, option.id))}
                    className={BUTTON}
                  >
                    Build
                  </ConfirmButton>
                ) : (
                  <button type="button" disabled className={BUTTON}>
                    Build
                  </button>
                )}
              </li>
            ))}
        </ul>
        {!view.canBuild && <p className="mt-2 text-xs text-muted">Not enough cash for another room.</p>}
      </Section>
    </div>
  )
}

const Facts = ({ facts }: { facts: readonly string[] }) => (
  <ul className="mt-1 text-xs text-muted">
    {facts.map((fact) => (
      <li key={fact}>{fact}</li>
    ))}
  </ul>
)

function Person({ person: { name, role, settled, changes } }: { person: RoomPersonView }) {
  return (
    <li>
      <span>{name}</span>
      {role && <span className="text-muted">, {role}</span>}
      <span className="text-muted">, settled in {formatPercent(settled, 0)}</span>
      <span className="block">
        {changes.length === 0 && <span className="text-muted">No difference yet</span>}
        {changes.map(({ text, isGood }, i) => (
          <span key={text} className={isGood ? 'text-up' : 'text-down'}>
            {i > 0 && ', '}
            {text}
          </span>
        ))}
      </span>
    </li>
  )
}
