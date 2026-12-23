import { formatMoney } from './format'

const PAD = 3

interface SparklineProps {
  points: readonly number[]
  label: string
  width?: number
  height?: number
}

export function Sparkline({ points, label, width = 120, height = 32 }: SparklineProps) {
  const min = Math.min(...points)
  const max = Math.max(...points)
  const range = max - min
  const coords = points.map((value, i) => {
    const x = PAD + (i / Math.max(1, points.length - 1)) * (width - PAD * 2)
    const y = range > 0 ? height - PAD - ((value - min) / range) * (height - PAD * 2) : height / 2
    return [x, y] as const
  })
  const last = coords[coords.length - 1]
  const summary = `${label}: low ${formatMoney(min)}, high ${formatMoney(max)}`

  return (
    <svg width={width} height={height} className="max-w-full" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={summary}>
      <title>{summary}</title>
      <rect width={width} height={height} fill="transparent" />
      <polyline
        points={coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}
        fill="none"
        stroke="var(--color-muted)"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {last && <circle cx={last[0]} cy={last[1]} r={3} fill="var(--color-amber)" />}
    </svg>
  )
}
