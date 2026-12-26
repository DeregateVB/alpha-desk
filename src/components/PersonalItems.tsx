import type { ItemView, ItemsView } from '../engine/selectors'
import { BonusList } from './BonusList'
import { RARITY_COLORS } from './rarityColors'
import { hint, topicHint } from './hints'
import { About } from './Box'

interface PersonalItemsProps {
  /** Whose items they are. */
  name: string
  view: ItemsView
  onToggle: (itemId: string) => void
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

function ItemList({ name, view, onToggle }: PersonalItemsProps) {
  const isFull = view.inUse.length >= view.slots
  return (
    <div className="@container">
      <ul className="grid gap-x-8 rounded border border-line px-3 @3xl:grid-cols-2">
        {view.items.map((item) => (
          <Item key={item.id} name={name} item={item} isFull={isFull} onToggle={onToggle} />
        ))}
      </ul>
    </div>
  )
}

interface ItemProps extends Pick<PersonalItemsProps, 'name' | 'onToggle'> {
  item: ItemView
  isFull: boolean
}

function Item({ name, item, isFull, onToggle }: ItemProps) {
  const inUse = item.status === 'inUse'
  return (
    <li className="flex items-start justify-between gap-3 border-b border-line py-2">
      <div className={`border-l-2 pl-3 ${RARITY_COLORS[item.rarity]} ${item.status === 'locked' ? 'opacity-70' : ''}`}>
        <About name={<><span className="font-semibold">{item.name}</span>{' '}<span className="text-muted">{item.rarityName}</span></>}>
          <p className="mb-1">{item.description}</p>
        </About>
        {item.ability && <p className="mb-1 text-text">{item.ability}</p>}
        <BonusList bonuses={item.bonuses} />
      </div>
      {item.status === 'locked' ? (
        <span className="w-28 shrink-0 text-right text-muted">
          {item.task}: <span className="tabular-nums">{item.count.toLocaleString('en-US')} of {item.goal.toLocaleString('en-US')}</span>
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
