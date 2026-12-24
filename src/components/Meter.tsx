import type { TopicId } from '../help'
import { formatPercent } from './format'
import { hint } from './hints'
import { Term } from './Term'

interface MeterProps {
  label: string
  /** 0 to 1. */
  share: number
  /** Shown at the end of the bar. Defaults to the share in percent. */
  text?: string
  /** What the wiki calls it. */
  help?: TopicId
  /** For what has no page of its own there. */
  note?: string
  tone?: 'muted' | 'amber' | 'up' | 'down'
}

const TONES = { muted: 'bg-muted', amber: 'bg-amber', up: 'bg-up', down: 'bg-down' }

/** A labelled horizontal bar. */
export function Meter({ label, share, text = formatPercent(share, 0), help, note, tone = 'muted' }: MeterProps) {
  const percent = Math.min(100, Math.max(0, share * 100))
  return (
    <div className="flex items-center gap-3 text-xs">
      <span className="w-28 shrink-0 text-muted" {...hint(note)}>
        <Term id={help}>{label}</Term>
      </span>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        aria-valuetext={text}
        className="h-1.5 grow overflow-hidden rounded-full bg-line"
      >
        <div className={`h-full rounded-full ${TONES[tone]}`} style={{ width: `${percent}%` }} />
      </div>
      <span className="min-w-10 shrink-0 text-right whitespace-nowrap tabular-nums">{text}</span>
    </div>
  )
}
