import type { NewsTone as Tone } from '../engine/news'

const TONES = {
  up: { arrow: '▲', label: 'Good for', className: 'text-up' },
  down: { arrow: '▼', label: 'Bad for', className: 'text-down' },
  mixed: { arrow: '◆', label: 'Unclear for', className: 'text-muted' },
} satisfies Record<Tone, { arrow: string; label: string; className: string }>

/** An arrow in front of who is hit. Screen readers get it in words. */
export function NewsTone({ tone, children }: { tone: Tone; children: string }) {
  const { arrow, label, className } = TONES[tone]
  return (
    <span className={className}>
      <span aria-hidden="true">{arrow} </span>
      <span className="sr-only">{label} </span>
      {children}
    </span>
  )
}
