import { setServes } from '../engine/actions'
import type { ServersView } from '../engine/clientTimeView'
import { gameStore } from '../engine/store'
import { Term } from './Term'

/** Whom the client manager may send without asking: one tick for each trader. */
export function ClientSenders({ servers: { manager, traders } }: { servers: ServersView }) {
  const isAnyone = traders.some(({ serves }) => serves)
  return (
    <fieldset className="mb-5 text-xs">
      <legend className="mb-2 text-muted">
        <Term id="clientManager">{manager}</Term> may send{!isAnyone && ' nobody yet. Tick who may work for clients'}
      </legend>
      <div className="flex flex-wrap gap-2">
        {traders.map(({ id, name, serves, isOnJob }) => (
          <label
            key={id}
            className={`flex cursor-pointer items-center gap-2 rounded border px-2.5 py-1.5 hover:bg-raised ${serves ? 'border-amber' : 'border-line'}`}
          >
            <input
              type="checkbox"
              checked={serves}
              onChange={(event) => {
                const next = event.target.checked
                gameStore.dispatch((s) => setServes(s, id, next))
              }}
              className="accent-amber"
            />
            <span>{name}</span>
            {isOnJob && <span className="text-muted">busy</span>}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
