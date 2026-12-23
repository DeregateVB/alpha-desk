import type { ReactNode } from 'react'
import type { TopicId } from '../help'

interface TermProps {
  id: TopicId | undefined
  children: ReactNode
}

/**
 * A word that the wiki explains. Pointing at it shows the short text, and a click opens the
 * page. Never put it inside a button or a link. Without an id it is plain text.
 */
export function Term({ id, children }: TermProps) {
  if (!id) return children
  return (
    <button type="button" data-topic={id} className="text-left [font:inherit]">
      {children}
    </button>
  )
}
