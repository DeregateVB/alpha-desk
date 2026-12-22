import { formatMoney } from './format'

const WIDTH = 120
const HEIGHT = 32
const PAD = 3

export function Sparkline({ points, label }: { points: readonly number[]; label: string }) {
  const min = Math.min(...points)
  const max = Math.max(...points)
  const range = max - min
  const coords = points.map((value, i) => {
    const x = PAD + (i / Math.max(1, points.length - 1)) * (WIDTH - PAD * 2)
    const y = range > 0 ? HEIGHT - PAD - ((value - min) / range) * (HEIGHT - PAD * 2) : HEIGHT / 2
    return [x, y] as const
  })
  const last = coords[coords.length - 1]
  const summary = `${label}: low ${formatMoney(min)}, high ${formatMoney(max)}`

  return (
    <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={summary}>
      <title>{summary}</title>
      <rect width={WIDTH} height={HEIGHT} fill="transparent" />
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
