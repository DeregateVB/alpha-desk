import type { RivalView } from '../engine/rivalsView'
import { formatAgo, formatWholeMoney } from './format'

const WIDTH = 600
const HEIGHT = 120
const PAD = 6

/** How both firms did. A step up is always as many times more, or a small firm would be a flat line. */
export function RivalCurve({ name, curve }: Pick<RivalView, 'name' | 'curve'>) {
  const days = Math.max(1, curve[0]?.daysAgo ?? 1)
  const toLog = (value: number) => Math.log10(Math.max(1, value))
  const all = curve.flatMap(({ worth, players }) => [toLog(worth), toLog(players)])
  const low = Math.min(...all)
  const high = Math.max(...all)
  const toPoints = (read: (point: RivalView['curve'][number]) => number) =>
    curve
      .map((point) => {
        const y = high > low ? HEIGHT - PAD - ((toLog(read(point)) - low) / (high - low)) * (HEIGHT - PAD * 2) : HEIGHT / 2
        return `${((1 - point.daysAgo / days) * WIDTH).toFixed(1)},${y.toFixed(1)}`
      })
      .join(' ')
  const lines = [
    { label: 'You', color: 'var(--color-amber)', read: ({ players }: RivalView['curve'][number]) => players },
    { label: name, color: 'var(--color-muted)', read: ({ worth }: RivalView['curve'][number]) => worth },
  ]
  const now = curve.at(-1)
  return (
    <figure className="text-xs text-muted tabular-nums">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="block h-28 w-full"
        role="img"
        aria-label={now ? `Now you have ${formatWholeMoney(now.players)}, and ${name} has ${formatWholeMoney(now.worth)}` : name}
      >
        {lines.map(({ label, color, read }) => (
          <polyline key={label} points={toPoints(read)} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <figcaption className="mt-1 flex flex-wrap justify-between gap-x-4 gap-y-1">
        <span>{formatAgo(Math.floor(days))}</span>
        <span className="flex gap-4">
          {lines.map(({ label, color }) => (
            <span key={label} className="flex items-center gap-1.5">
              <span aria-hidden className="h-0.5 w-4" style={{ background: color }} />
              {label}
            </span>
          ))}
        </span>
        <span>now</span>
      </figcaption>
    </figure>
  )
}
