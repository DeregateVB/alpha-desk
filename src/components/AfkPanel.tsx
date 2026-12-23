import { useEffect } from 'react'
import { AFK_IDLE_MINUTES } from '../data/config'
import { endAfk } from '../engine/actions'
import type { AfkView } from '../engine/afk'
import { gameStore } from '../engine/store'
import { formatMinuteRate, formatPercent, formatWholeMoney, PER } from './format'
import { Term } from './Term'

/** Takes the place of the whole game while the player is away, so that nobody can miss it. */
export function AfkPanel({ view }: { view: AfkView }) {
  useEffect(() => {
    const title = document.title
    document.title = `AFK: ${title}`
    return () => {
      document.title = title
    }
  }, [])

  return (
    <main className="mx-auto mt-10 max-w-2xl rounded border-2 border-amber bg-panel p-8">
      <h2 className="text-3xl font-bold text-amber"><Term id="afk">AFK mode</Term></h2>
      <p className="mt-2 text-muted tabular-nums">
        {view.startedBy === 'idle' && `Started by itself after ${AFK_IDLE_MINUTES} minutes without a click. `}
        On for {view.duration}.
      </p>

      <table className="mt-6 w-full tabular-nums">
        <thead>
          <tr className="text-left text-xs text-muted">
            <th className="pb-2 font-normal">Account</th>
            <th className="pb-2 text-right font-normal">Income {PER}</th>
            <th className="pb-2 text-right font-normal">Earned so far</th>
          </tr>
        </thead>
        <tbody>
          {view.accounts.map(({ id, name, earned, perMinute }) => (
            <tr key={id} className="border-t border-line">
              <td className="py-2">{name}</td>
              <td className="py-2 text-right">{formatMinuteRate(perMinute)}</td>
              <td className="py-2 text-right text-lg font-semibold">{formatWholeMoney(earned)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {view.accounts.some(({ perMinute }) => perMinute === 0) && (
        <p className="mt-2 text-sm text-muted">
          An account at $0 has higher costs than income right now. It does not lose money here.
        </p>
      )}

      <p className="mt-6 text-sm">
        You earn {formatPercent(view.earningShare, 0)} of what your firm and company earned on average lately, and your people learn at{' '}
        {formatPercent(view.learningShare, 0)} speed. Buildings and permits go on. Prices,
        contracts and other companies stand still, and nobody gets tired or leaves.
      </p>
      <button
        type="button"
        autoFocus
        onClick={() => gameStore.dispatch(endAfk)}
        className="mt-6 w-full rounded bg-amber px-4 py-3 font-semibold text-ink hover:opacity-90"
      >
        I'm back
      </button>
    </main>
  )
}
