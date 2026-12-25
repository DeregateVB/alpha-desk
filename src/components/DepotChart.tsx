import { useState, type PointerEvent } from 'react'
import type { CurveView } from '../engine/selectors'
import { formatAgo, formatSigned, formatWholeMoney } from './format'

export type CurveKind = 'worth' | 'gain'

const WIDTH = 600
const HEIGHT = 120
const PAD = 6

interface DepotChartProps {
  curve: CurveView
  kind: CurveKind
}

/** How the depot did over time. Pointing at it tells what it was at that moment. */
export function DepotChart({ curve: { points, days }, kind }: DepotChartProps) {
  const [picked, setPicked] = useState<number | null>(null)
  const values = points.map((point) => point[kind])
  const low = Math.min(...values)
  const high = Math.max(...values)
  const toX = (daysAgo: number) => (1 - daysAgo / Math.max(days, 1)) * WIDTH
  const toY = (value: number) => (high > low ? HEIGHT - PAD - ((value - low) / (high - low)) * (HEIGHT - PAD * 2) : HEIGHT / 2)
  const start = values[0] ?? 0
  const shown = picked === null ? undefined : points[picked]
  const tell = (value: number) => (kind === 'gain' ? formatSigned(value - start, formatWholeMoney).text : formatWholeMoney(value))

  const pick = ({ clientX, currentTarget }: PointerEvent<HTMLDivElement>) => {
    const { left, width } = currentTarget.getBoundingClientRect()
    const x = ((clientX - left) / width) * WIDTH
    let best = 0
    points.forEach((point, i) => {
      if (Math.abs(toX(point.daysAgo) - x) < Math.abs(toX(points[best]?.daysAgo ?? 0) - x)) best = i
    })
    setPicked(best)
  }

  return (
    <div className="text-xs text-muted tabular-nums">
      <div className="relative" onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setPicked(null)}>
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          className="block h-28 w-full"
          role="img"
          aria-label={`${kind === 'gain' ? 'Gain' : 'Worth'}: lowest ${tell(low)}, highest ${tell(high)}, now ${tell(values.at(-1) ?? 0)}`}
        >
          <line x1={0} x2={WIDTH} y1={toY(start)} y2={toY(start)} stroke="var(--color-line)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
          <polyline
            points={points.map((point) => `${toX(point.daysAgo).toFixed(1)},${toY(point[kind]).toFixed(1)}`).join(' ')}
            fill="none"
            stroke="var(--color-amber)"
            strokeWidth={2}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {shown && (
            <line x1={toX(shown.daysAgo)} x2={toX(shown.daysAgo)} y1={0} y2={HEIGHT} stroke="var(--color-muted)" vectorEffect="non-scaling-stroke" />
          )}
        </svg>
      </div>
      <p className="mt-1 flex justify-between gap-3">
        {shown ? (
          <>
            <span className="text-text">{tell(shown[kind])}</span>
            <span>{formatAgo(Math.floor(shown.daysAgo))}</span>
          </>
        ) : (
          <>
            <span>{formatAgo(Math.floor(days))}</span>
            <span>Lowest {tell(low)}, highest {tell(high)}</span>
            <span>now</span>
          </>
        )}
      </p>
    </div>
  )
}
