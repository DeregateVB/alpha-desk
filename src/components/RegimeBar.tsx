import type { RegimeView } from '../engine/selectors'
import { formatDays } from './format'

const TONE = { up: { arrow: '▲', className: 'text-up' }, down: { arrow: '▼', className: 'text-down' } }

/** The market's mood now, and the next one once the desk can see it coming. */
export function RegimeBar({ regime }: { regime: RegimeView }) {
  const now = TONE[regime.tone]
  const { forecast, leadDays } = regime
  return (
    <div className="mb-4 flex flex-wrap items-baseline gap-x-6 gap-y-1 rounded border border-line bg-panel px-4 py-3 text-sm">
      <div>
        <span className="text-muted">Market: </span>
        <span className={`font-semibold ${now.className}`}>
          {now.arrow} {regime.name}
        </span>
      </div>
      <p className="grow text-xs text-muted">{regime.description}</p>
      <p className="text-xs tabular-nums">
        {forecast ? (
          <span className={TONE[forecast.tone].className}>
            {TONE[forecast.tone].arrow} {forecast.name} expected in {formatDays(forecast.days)}
          </span>
        ) : (
          <span className="text-muted">
            {leadDays > 0
              ? `Your desk sees a shift ${formatDays(leadDays)} ahead`
              : 'Macro staff and gear warn you before a shift'}
          </span>
        )}
      </p>
    </div>
  )
}
