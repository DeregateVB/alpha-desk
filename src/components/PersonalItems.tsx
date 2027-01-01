import { useState } from 'react'
import type { ItemView, ItemsView } from '../engine/selectors'
import { BonusList } from './BonusList'
import { Deltas } from './Deltas'
import type { StatChange } from '../engine/stats'
import { RARITY_COLORS } from './rarityColors'
import { hint, topicHint } from './hints'

interface PersonalItemsProps {
  /** Whose items they are. */
  name: string
  view: ItemsView
  onToggle: (itemId: string) => void
  /** What using an item, or putting it away, would change. Missing where nobody can say. */
  preview?: (itemId: string) => StatChange[]
}

/** The items in a box that folds, for a card with much else on it. */
export function PersonalItems(props: PersonalItemsProps) {
  const { view } = props
  if (view.items.length === 0) return null
  return (
    <details className="text-xs">
      <summary className="cursor-pointer rounded py-1 hover:bg-raised" {...topicHint('items')}>
        <span className="font-semibold">Personal items</span>{' '}
        <Slots view={view} />
      </summary>
      <div className="mt-2"><ItemList {...props} /></div>
    </details>
  )
}

/** All items at once, for a page of its own. */
export function OpenPersonalItems(props: PersonalItemsProps) {
  return (
    <div className="flex flex-col gap-3 text-xs">
      <p><Slots view={props.view} /></p>
      <ItemList {...props} />
    </div>
  )
}

function Slots({ view: { inUse, slots, nextSlotLevel } }: { view: ItemsView }) {
  return (
    <span className="text-muted">
      {inUse.length} of {slots} in use
      {nextSlotLevel !== null && `, one more at level ${nextSlotLevel}`}
    </span>
  )
}

const FILTERS = [
  { id: 'earned', label: 'Earned', has: (item: ItemView) => item.status !== 'locked' },
  { id: 'next', label: 'Closest', has: (item: ItemView) => item.status === 'locked' },
  { id: 'all', label: 'All', has: () => true },
] as const

/** How many of the closest ones are worth a look. */
const CLOSEST = 8

const share = ({ count, goal }: ItemView): number => count / goal

function ItemList({ name, view, onToggle, preview }: PersonalItemsProps) {
  const isFull = view.inUse.length >= view.slots
  const [picked, setPicked] = useState<(typeof FILTERS)[number]['id']>()
  const [rarity, setRarity] = useState('')
  const filter = picked ?? (view.items.some((item) => item.status !== 'locked') ? 'earned' : 'next')
  const rarities = [...new Set(view.items.map((item) => item.rarity))]
  const wanted = FILTERS.find(({ id }) => id === filter) ?? FILTERS[0]
  let items = view.items.filter((item) => wanted.has(item) && (rarity === '' || item.rarity === rarity))
  if (filter === 'next') items = items.sort((a, b) => share(b) - share(a)).slice(0, CLOSEST)
  const inUse = view.items.filter((item) => item.status === 'inUse')
  return (
    <div className="flex flex-col gap-2">
      <ul aria-label={`Items that ${name} uses`} className="flex flex-wrap gap-2">
        {Array.from({ length: view.slots }, (_, i) => inUse[i]).map((item, i) => (
          <li key={item?.id ?? i}>
            {item ? (
              <button
                type="button"
                {...hint('Put it away')}
                aria-label={`Put away ${item.name} of ${name}`}
                onClick={() => onToggle(item.id)}
                className={`rounded border px-2 py-1 hover:bg-raised ${RARITY_COLORS[item.rarity]}`}
              >
                {item.name} ×
              </button>
            ) : (
              <span className="inline-block rounded border border-dashed border-line px-2 py-1 text-muted">Empty place</span>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map(({ id, label, has }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === filter}
            onClick={() => setPicked(id)}
            className={`rounded border px-2 py-1 hover:bg-raised ${id === filter ? 'border-amber text-amber' : 'border-line'}`}
          >
            {label} ({id === 'next' ? Math.min(CLOSEST, view.items.filter(has).length) : view.items.filter(has).length})
          </button>
        ))}
        <select aria-label="Rarity" value={rarity} onChange={(event) => setRarity(event.target.value)} className="rounded border border-line bg-raised px-2 py-1">
          <option value="">Every rarity</option>
          {rarities.map((id) => (
            <option key={id} value={id}>{id[0]?.toUpperCase()}{id.slice(1)}</option>
          ))}
        </select>
      </div>
      <ul className="rounded border border-line px-3">
        {items.map((item) => (
          <Item key={item.id} name={name} item={item} isFull={isFull} onToggle={onToggle} preview={preview} />
        ))}
        {items.length === 0 && <li className="py-2 text-muted">Nothing here yet.</li>}
      </ul>
    </div>
  )
}

interface ItemProps extends Pick<PersonalItemsProps, 'name' | 'onToggle' | 'preview'> {
  item: ItemView
  isFull: boolean
}

/** One line each. Opening it moves only what is below it. */
function Item({ name, item, isFull, onToggle, preview }: ItemProps) {
  const inUse = item.status === 'inUse'
  // Read only once somebody looks, by pointing at it or opening it.
  const [isLooked, setLooked] = useState(false)
  const canShow = preview && item.status !== 'locked' && (inUse || !isFull)
  return (
    <li onPointerEnter={() => setLooked(true)} className="group flex flex-wrap items-start justify-between gap-x-3 sm:flex-nowrap border-b border-line py-1 last:border-b-0">
      <details onToggle={() => setLooked(true)} className={`min-w-0 flex-1 basis-40 border-l-2 pl-3 ${RARITY_COLORS[item.rarity]} ${item.status === 'locked' ? 'opacity-70' : ''}`}>
        <summary className="cursor-pointer py-1 hover:bg-raised">
          <span className="font-semibold">{item.name}</span>{' '}
          <span className="text-muted">{item.rarityName}</span>
        </summary>
        <div className="pb-1 text-text">
          <p className="mb-1 text-muted">{item.description}</p>
          {item.status === 'locked' && <p className="mb-1">{item.task}: {item.goal.toLocaleString('en-US')}</p>}
          {item.ability && <p className="mb-1">{item.ability}</p>}
          <BonusList bonuses={item.bonuses} />
          {preview && isFull && item.status === 'stored' && <p className="mt-1 text-muted">Put another item away to see what this one would change.</p>}
        </div>
      </details>
      {canShow && isLooked && (
        <div className="order-last hidden w-full pb-1 sm:order-none sm:w-auto sm:max-w-xs group-hover:block group-has-[details[open]]:block">
          <span className="text-muted">{inUse ? 'Putting it away' : 'Using it'}</span>
          <Deltas id={`${item.id}:${inUse}`} read={() => preview(item.id)} words={['now', 'then']} />
        </div>
      )}
      {item.status === 'locked' ? (
        <span className="shrink-0 py-1 tabular-nums text-muted">
          {item.count.toLocaleString('en-US')} of {item.goal.toLocaleString('en-US')}
        </span>
      ) : (
        <button
          type="button"
          aria-pressed={inUse}
          aria-label={`${item.name} of ${name}`}
          disabled={!inUse && isFull}
          {...hint(!inUse && isFull ? 'Put another item away first' : undefined)}
          onClick={() => onToggle(item.id)}
          className={`shrink-0 rounded border px-2 py-1 hover:bg-raised disabled:opacity-50 ${inUse ? 'border-amber text-amber' : 'border-line'}`}
        >
          {inUse ? 'In use' : 'Use'}
        </button>
      )}
    </li>
  )
}
