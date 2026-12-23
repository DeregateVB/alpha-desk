import type { ReactNode } from 'react'
import type { TopicId } from '../help'
import { Term } from './Term'

interface FactProps {
  label: string
  /** What the wiki calls it. */
  help?: TopicId
  children: ReactNode
}

/** One labelled value. Goes inside a `<dl>`. */
export function Fact({ label, help, children }: FactProps) {
  return (
    <div>
      <dt className="text-xs text-muted">
        <Term id={help}>{label}</Term>
      </dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  )
}
