import { useState } from 'react'
import { changeSwitch } from '../engine/devMode'
import { getSwitchedOff, getSwitchKey } from '../engine/switches'
import { SWITCH_GROUPS } from '../engine/switchList'

/** Only in dev mode: turns features and single entries off, to feel what the game is like without them. */
export function DevSwitches() {
  const [off, setOff] = useState(getSwitchedOff)
  return (
    <details className="mt-10 rounded border border-line bg-panel p-4 text-sm">
      <summary className="cursor-pointer font-semibold">
        Switches for testing{off.length > 0 && ` (${off.length} off)`}
      </summary>
      <p className="mt-3 max-w-prose text-xs text-muted">
        Whatever is off does nothing and is not offered. What you have of it stays in your save. This
        counts only in dev mode.
      </p>
      <button
        type="button"
        disabled={off.length === 0}
        onClick={() => setOff(changeSwitch(null))}
        className="mt-3 rounded border border-line px-3 py-1.5 text-xs hover:bg-raised disabled:opacity-50"
      >
        Back to normal
      </button>
      {SWITCH_GROUPS.map(({ kind, label, entries }) => (
        <details key={label} open={kind === 'feature'} className="mt-4">
          <summary className="cursor-pointer">{label}</summary>
          <ul className="mt-2 grid gap-x-6 gap-y-2 md:grid-cols-2 lg:grid-cols-3">
            {entries.map(({ id, name, note }) => {
              const key = getSwitchKey(kind, id)
              return (
                <li key={key}>
                  <label className="flex gap-2">
                    <input
                      type="checkbox"
                      checked={!off.includes(key)}
                      onChange={() => setOff(changeSwitch(key))}
                    />
                    <span>
                      {name}
                      {note && <span className="block text-xs text-muted">Off: {note}</span>}
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        </details>
      ))}
    </details>
  )
}
