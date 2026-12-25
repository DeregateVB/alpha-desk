import type { ReactNode } from 'react'

interface ListDetailProps<Item extends { id: string }> {
  /** What is in the list, for screen readers. */
  label: string
  /** What the way back is called on a phone, such as "Team". */
  back: string
  items: readonly Item[]
  /** Null: nothing was picked yet. A wide screen then shows the first one. */
  openId: string | null
  onOpen: (id: string | null) => void
  row: (item: Item) => ReactNode
  detail: (item: Item) => ReactNode
  /** Below the last entry, such as a button for more of them. */
  more?: ReactNode
}

/**
 * A short list, and everything about the one that is picked. Wide screens show both next to
 * each other. A phone shows the list first, then the one that was tapped, with a way back.
 */
export function ListDetail<Item extends { id: string }>(props: ListDetailProps<Item>) {
  const { label, back, items, openId, onOpen, row, detail, more } = props
  const picked = items.find(({ id }) => id === openId)
  const shown = picked ?? items[0]
  if (!shown) return null
  // A list of one would only be another click.
  if (items.length === 1) return detail(shown)
  return (
    <div className="grid items-start gap-4 md:grid-cols-[16rem_minmax(0,1fr)] lg:grid-cols-[20rem_minmax(0,1fr)] huge:grid-cols-[26rem_minmax(0,1fr)]">
      <ul
        aria-label={label}
        className={`divide-y divide-line rounded border border-line bg-panel md:sticky md:top-[calc(var(--header-height)+1rem)] md:max-h-[calc(100dvh-var(--header-height)-2rem)] md:overflow-y-auto ${picked ? 'max-md:hidden' : ''}`}
      >
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              aria-current={item.id === shown.id ? 'true' : undefined}
              onClick={() => onOpen(item.id)}
              className={`w-full border-l-2 px-3 py-2 text-left text-xs -outline-offset-2 hover:bg-raised ${
                item.id === shown.id ? 'md:border-amber md:bg-raised' : ''
              } border-transparent`}
            >
              {row(item)}
            </button>
          </li>
        ))}
        {more && <li className="p-2">{more}</li>}
      </ul>
      <div className={`min-w-0 ${picked ? '' : 'max-md:hidden'}`}>
        <button
          type="button"
          onClick={() => onOpen(null)}
          className="mb-3 rounded border border-line px-3 py-1.5 text-xs hover:bg-raised md:hidden"
        >
          ‹ {back}
        </button>
        {detail(shown)}
      </div>
    </div>
  )
}

/** The first entries of a long list. The one that is picked is always there. */
export function cutList<Item extends { id: string }>(items: readonly Item[], limit: number, pickedId: string | null): Item[] {
  const shown = items.slice(0, limit)
  const picked = items.slice(limit).find(({ id }) => id === pickedId)
  return picked ? [...shown, picked] : shown
}

export function ShowMore({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="w-full rounded border border-line px-3 py-1.5 text-xs hover:bg-raised">
      Show {count} more
    </button>
  )
}
