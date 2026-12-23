import { useId, type ReactNode } from 'react'
import type { TopicId } from '../help'
import { Term } from './Term'

interface SectionProps {
  title: string
  /** What the wiki calls it. */
  help?: TopicId
  children: ReactNode
}

/** A part of a tab with its own heading. */
export function Section({ title, help, children }: SectionProps) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-2 text-sm font-semibold">
        <Term id={help}>{title}</Term>
      </h2>
      {children}
    </section>
  )
}
