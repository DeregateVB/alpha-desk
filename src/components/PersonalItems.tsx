import type { ItemView, ItemsView } from '../engine/selectors'
import { BonusList } from './BonusList'
import { RARITY_COLORS } from './rarityColors'
import { hint, topicHint } from './hints'

interface PersonalItemsProps {
  /** Whose items they are. */
  name: string
  view: ItemsView
  onToggle: (itemId: string) => void
}

export function PersonalItems({ name, view, onToggle }: PersonalItemsProps) {
  if (view.items.length === 0) return null
  const isFull = view.inUse.length >= view.slots
  return (
    <details className="text-xs">
      <summary className="cursor-pointer rounded py-1 hover:bg-raised" {...topicHint('items')}>
        <span className="font-semibold">Personal items</span>{' '}
        <span className="text-muted">
          {view.inUse.length} of {view.slots} in use
          {view.nextSlotLevel !== null && `, one more at level ${view.nextSlotLevel}`}
        </span>
      </summary>
      <ul className="mt-2 divide-y divide-line rounded border border-line px-3">
        {view.items.map((item) => (
          <Item key={item.id} name={name} item={item} isFull={isFull} onToggle={onToggle} />
        ))}
      </ul>
    </details>
  )
}

interface ItemProps extends Pick<PersonalItemsProps, 'name' | 'onToggle'> {
  item: ItemView
  isFull: boolean
}

function Item({ name, item, isFull, onToggle }: ItemProps) {
  const inUse = item.status === 'inUse'
  return (
    <li className="flex items-start justify-between gap-3 py-2">
      <div className={`border-l-2 pl-3 ${RARITY_COLORS[item.rarity]} ${item.status === 'locked' ? 'opacity-70' : ''}`}>
        <div>
          <span className="font-semibold">{item.name}</span>{' '}
          <span className="text-muted">{item.rarityName}</span>
        </div>
        <p className="mb-1 text-muted">{item.description}</p>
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
