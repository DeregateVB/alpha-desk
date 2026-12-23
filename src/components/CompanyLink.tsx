import type { CompanyEntry } from '../engine/companyPage'
import { formatMoney } from './format'
import { Sprite } from './Sprite'

interface CompanyLinkProps {
  entry: CompanyEntry
  /** The company whose page is open now. */
  current?: boolean
  onOpen: (id: string) => void
}

/** One company in a list, with its size. Opens its page. */
export function CompanyLink({ entry, current = false, onOpen }: CompanyLinkProps) {
  return (
    <button
      type="button"
      aria-current={current ? 'page' : undefined}
      onClick={() => onOpen(entry.id)}
      className="flex w-full items-center gap-3 py-2 text-left text-sm hover:bg-raised"
    >
      <Sprite id={entry.spriteId} size={24} />
      <span className="w-12 font-semibold">{entry.ticker}</span>
      <span className={`grow truncate ${current ? 'text-amber' : 'text-muted'}`}>{entry.name}</span>
      <span className="tabular-nums">{formatMoney(entry.marketCap)}</span>
    </button>
  )
}
