import type { NewsTone as Tone } from '../engine/news'

const TONES = {
  up: { arrow: '▲', label: 'Good for', story: 'Good news:', className: 'text-up' },
  down: { arrow: '▼', label: 'Bad for', story: 'Bad news:', className: 'text-down' },
  mixed: { arrow: '◆', label: 'Unclear for', story: '', className: 'text-muted' },
} satisfies Record<Tone, { arrow: string; label: string; story: string; className: string }>

/** An arrow in front of who is hit, or of a whole story. Screen readers get it in words. */
export function NewsTone({ tone, isStory = false, children }: { tone: Tone; isStory?: boolean; children: string }) {
  const { arrow, label, story, className } = TONES[tone]
  return (
    <span className={className}>
      <span aria-hidden="true">{arrow} </span>
      <span className="sr-only">{isStory ? story : label} </span>
      {children}
    </span>
  )
}
