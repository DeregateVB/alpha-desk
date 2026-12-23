import type { OfficeTabView } from '../engine/selectors'
import { hint } from './hints'

/** One cell per slot. An item that needs two slots spans two cells. */
export function SlotBar({ slots, installed }: Pick<OfficeTabView, 'slots' | 'installed'>) {
  const free = Math.max(0, slots.total - slots.used)
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs">
        <span className="text-muted">Gear slots</span>
        <span className="tabular-nums">
          {slots.used} of {slots.total} used
        </span>
      </div>
      <ul
        aria-label="Gear slots"
        className="grid gap-1 text-xs"
        style={{ gridTemplateColumns: `repeat(${slots.total}, minmax(0, 1fr))` }}
      >
        {installed.map((item) => (
          <li
            key={item.id}
            {...hint(item.name)}
            style={{ gridColumn: `span ${item.slots}` }}
            className="truncate rounded border border-amber bg-raised px-2 py-2 text-center"
          >
            {item.name}
          </li>
        ))}
        {Array.from({ length: free }, (_, i) => (
          <li
            key={i}
            className="truncate rounded border border-dashed border-line px-2 py-2 text-center text-muted"
          >
            Free
          </li>
        ))}
      </ul>
    </div>
  )
}
