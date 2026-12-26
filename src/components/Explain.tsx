import type { ReactNode } from 'react'
import { useKept } from '../hooks/useKept'

interface ExplainProps {
  /** Its own name, to remember that the player has closed it. */
  id: string
  children: ReactNode
}

/** How a part of the game works. Closed until the player opens it, and it stays as the player left it. */
export function Explain({ id, children }: ExplainProps) {
  const [isOpen, setOpen] = useKept<boolean>(`explain:${id}`, false)
  return (
    <div className="mb-3 text-xs text-muted">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setOpen(!isOpen)}
        className="py-1 hover:text-text"
      >
        <span aria-hidden className={`mr-1.5 inline-block ${isOpen ? 'rotate-90' : ''}`}>›</span>
        How this works
      </button>
      {isOpen && <p className="max-w-[110ch]">{children}</p>}
    </div>
  )
}
