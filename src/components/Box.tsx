import type { ReactNode } from 'react'

/** A block of a page that belongs together, so that the eye finds where it starts. */
export function Box({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3 rounded border border-line p-3">
      {title && <h4 className="text-sm font-semibold text-amber">{title}</h4>}
      {children}
    </section>
  )
}

/** Explanations, closed until asked for. Facts stay outside. */
export function Why({ children }: { children: ReactNode }) {
  return (
    <details className="text-xs text-muted">
      <summary className="w-fit cursor-pointer underline underline-offset-2 hover:text-text">Why?</summary>
      <div className="mt-2 flex flex-col gap-2">{children}</div>
    </details>
  )
}
