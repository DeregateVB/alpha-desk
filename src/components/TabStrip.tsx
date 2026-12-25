import { useEffect, useRef } from 'react'
import { Waiting } from './Waiting'

export interface TabItem<Id extends string> {
  id: Id
  label: string
  /** How many things wait there. Nothing shows for 0. */
  waiting?: number
  /** What waits, for whoever points at the number. */
  note?: string
}

const LOOKS = {
  /** The tabs of a world. */
  main: {
    list: 'border-b border-line',
    tab: 'border-b-2 px-4 py-2.5 text-sm',
    on: 'border-amber text-text',
    off: 'border-transparent text-muted hover:text-text',
  },
  /** The subtabs of a tab. */
  page: {
    // These wrap, so that all stay in view. Nobody looks for what is beyond the edge of a phone.
    list: 'flex-wrap gap-2',
    tab: 'rounded border px-3 py-1.5 text-xs',
    on: 'border-amber text-amber',
    off: 'border-line hover:bg-raised',
  },
  /** The parts of one person or thing. */
  part: {
    list: 'flex-wrap border-b border-line',
    tab: 'border-b-2 px-2.5 py-2 text-xs',
    on: 'border-amber text-text',
    off: 'border-transparent text-muted hover:text-text',
  },
} as const

interface TabStripProps<Id extends string> {
  /** What the tabs are about, for screen readers. */
  label: string
  look: keyof typeof LOOKS
  tabs: readonly TabItem<Id>[]
  open: Id | undefined
  onOpen: (id: Id) => void
}

/** One row of tabs on any level. It scrolls sideways where it does not fit. */
export function TabStrip<Id extends string>({ label, look, tabs, open, onOpen }: TabStripProps<Id>) {
  const { list, tab, on, off } = LOOKS[look]
  const strip = useRef<HTMLElement>(null)

  // Something else can open a tab that is out of sight on a small screen.
  useEffect(() => {
    const row = strip.current
    const current = row?.querySelector<HTMLElement>('[aria-current]')
    if (!row || !current) return
    const start = current.offsetLeft - row.offsetLeft
    if (start < row.scrollLeft || start + current.offsetWidth > row.scrollLeft + row.clientWidth) {
      row.scrollLeft = start - (row.clientWidth - current.offsetWidth) / 2
    }
  }, [open])

  return (
    <nav ref={strip} aria-label={label} className={`flex overflow-x-auto [scrollbar-width:none] ${list}`}>
      {tabs.map(({ id, label: name, waiting = 0, note }) => (
        <button
          key={id}
          type="button"
          aria-current={id === open ? 'page' : undefined}
          onClick={() => onOpen(id)}
          className={`shrink-0 whitespace-nowrap -outline-offset-2 ${tab} ${id === open ? on : off}`}
        >
          {name}
          <Waiting count={waiting} note={note} />
        </button>
      ))}
    </nav>
  )
}
