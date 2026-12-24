import type { WorldId } from '../data/tabs'
import { buyGoal, moveGoal, removeGoal, setGoalAutomatic, setReserve } from '../engine/actions'
import { getSavingsView, type SavingsView } from '../engine/savingsView'
import { gameStore, type GameSnapshot } from '../engine/store'
import { formatWholeMoney } from './format'
import { topicHint } from './hints'
import { NumberField } from './NumberField'
import { Term } from './Term'

const BUTTON =
  'rounded border border-line px-2 py-1 text-xs hover:bg-raised disabled:opacity-40 disabled:hover:bg-transparent'

/** What the player saves for, for the overview of a world that has such a list. */
export function SavingsList({ snapshot, world }: { snapshot: GameSnapshot; world: WorldId }) {
  const view = getSavingsView(snapshot.state, world)
  if (!view) return null
  const { accountId, goals, cushion, target, kept, free, spenders } = view
  return (
    <details className="mb-3 rounded border border-line bg-panel text-xs tabular-nums">
      <summary className="cursor-pointer px-4 py-2">
        <span className="font-semibold text-amber">Savings list</span>{' '}
        {goals.length === 0 ? 'Empty' : `${goals.length} ${goals.length === 1 ? 'thing' : 'things'}`}
        {target > 0 && `, ${formatWholeMoney(kept)} of ${formatWholeMoney(target)} saved`}
        , staff may use {formatWholeMoney(free)}
      </summary>
      <div className="flex flex-col gap-3 border-t border-line p-4">
        <p className="max-w-prose text-muted">
          <Term id="savings">Staff and rules never spend</Term> what this list and the amount below need. The
          money goes to the top of the list first. Wages and other running costs still come first.
        </p>
        {goals.length === 0 ? (
          <p>Press "Save for this" next to anything you want to buy.</p>
        ) : (
          <ol className="flex flex-col">
            {goals.map((entry) => (
              <Goal key={entry.goal.id} accountId={accountId} entry={entry} />
            ))}
          </ol>
        )}
        <NumberField
          field={cushion}
          onCommit={(size) => gameStore.dispatch((s) => setReserve(s, accountId, { unit: 'money', size }))}
        />
        {spenders.length > 0 && (
          <div>
            <h3 className="mb-1 font-semibold">May spend now without asking</h3>
            <ul className="flex flex-col gap-1">
              {spenders.map(({ key, name, purpose, atMost }) => (
                <li key={key}>
                  {name}: at most {formatWholeMoney(atMost)} for {purpose}
                </li>
              ))}
            </ul>
            <p className="mt-1 max-w-prose text-muted">
              These are limits and not plans. Everyone buys only what they think is worth it, and
              whoever comes later only gets a share of what is left.
            </p>
          </div>
        )}
        <p role="alert" className="min-h-4 text-down">{snapshot.error}</p>
      </div>
    </details>
  )
}

function Goal({ accountId, entry }: { accountId: string; entry: SavingsView['goals'][number] }) {
  const { goal, label, cost, saved, isFirst, isLast, canBuy, problem, isHeld } = entry
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line py-2 first:border-t-0">
      <span className="flex gap-1">
        <button
          type="button"
          aria-label={`Move ${label} up`}
          disabled={isFirst}
          onClick={() => gameStore.dispatch((s) => moveGoal(s, accountId, goal.id, 'up'))}
          className={BUTTON}
        >
          ▲
        </button>
        <button
          type="button"
          aria-label={`Move ${label} down`}
          disabled={isLast}
          onClick={() => gameStore.dispatch((s) => moveGoal(s, accountId, goal.id, 'down'))}
          className={BUTTON}
        >
          ▼
        </button>
      </span>
      <span className="min-w-48 grow">
        {label}
        <span className="block text-muted">
          {formatWholeMoney(saved)} of {formatWholeMoney(cost)}
          {problem && `. ${problem}`}
          {!isHeld && '. Traders use the money until your firm can pay for it'}
        </span>
      </span>
      <label className="flex items-center gap-1.5" {...topicHint('savings')}>
        <input
          type="checkbox"
          checked={goal.isAutomatic}
          onChange={(event) => {
            const { checked } = event.target
            gameStore.dispatch((s) => setGoalAutomatic(s, accountId, goal.id, checked))
          }}
        />
        Buy by itself
      </label>
      <button
        type="button"
        aria-label={`Buy ${label} now`}
        disabled={!canBuy}
        onClick={() => gameStore.dispatch((s) => buyGoal(s, accountId, goal.id))}
        className={BUTTON}
      >
        Buy now
      </button>
      <button
        type="button"
        aria-label={`Take ${label} off the list`}
        onClick={() => gameStore.dispatch((s) => removeGoal(s, accountId, goal.id))}
        className={BUTTON}
      >
        Delete
      </button>
    </li>
  )
}
