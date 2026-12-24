import type { WorldId } from '../data/tabs'
import { answerEvent } from '../engine/actions'
import { getAnswerView, getQuestionView, type EffectLine } from '../engine/eventChoiceView'
import { gameStore, type GameSnapshot } from '../engine/store'
import { formatDays, formatSigned, formatWholeMoney } from './format'
import { Term } from './Term'

const BUTTON =
  'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised disabled:opacity-40 disabled:hover:bg-transparent'

/** One line on the first tab while a large event asks for a decision. Opening it is up to the player. */
export function EventDecision({ snapshot, world }: { snapshot: GameSnapshot; world: WorldId }) {
  const question = getQuestionView(snapshot.state, world)
  if (!question) return <Answer snapshot={snapshot} world={world} />
  const { title, question: text, usual, daysLeft, options } = question
  const answer = (id: string | null) => gameStore.dispatch((s) => answerEvent(s, world, id))
  return (
    <details className="mb-3 rounded border border-amber bg-panel text-xs tabular-nums">
      <summary className="cursor-pointer px-4 py-2">
        <span className="font-semibold text-amber">Your call</span> {title}. {text}{' '}
        <span className="text-muted">{formatDays(daysLeft)} left</span>
      </summary>
      <div className="flex flex-col gap-3 border-t border-line p-4">
        <p className="text-muted">
          <Term id="eventChoices">You can also leave it.</Term> Without an answer, everything goes on as usual.
        </p>
        <ul className="grid gap-4 md:grid-cols-3">
          {options.map(({ id, name, description, suits, lasting, atOnce, cost, canPay }) => (
            <li key={id} className="flex flex-col items-start gap-2 rounded border border-line p-3">
              <h3 className="text-sm font-semibold">{name}</h3>
              <p>{description}</p>
              <Effects title="Until the event is over" lines={lasting} />
              <Effects title="At once" lines={atOnce} />
              <p className="text-muted">{suits}</p>
              <button type="button" disabled={!canPay} onClick={() => answer(id)} className={`${BUTTON} mt-auto`}>
                {cost > 0 ? `${name} for ${formatWholeMoney(cost)}` : name}
              </button>
            </li>
          ))}
          <li className="flex flex-col items-start gap-2 rounded border border-line p-3">
            <h3 className="text-sm font-semibold">{usual}</h3>
            <p>Nothing changes, and nothing is lost.</p>
            <button type="button" onClick={() => answer(null)} className={`${BUTTON} mt-auto`}>
              {usual}
            </button>
          </li>
        </ul>
        <p role="alert" className="min-h-4 text-down">{snapshot.error}</p>
      </div>
    </details>
  )
}

function Effects({ title, lines }: { title: string; lines: readonly EffectLine[] }) {
  if (lines.length === 0) return null
  return (
    <div>
      <h4 className="text-muted">{title}</h4>
      <ul>
        {lines.map(({ text, isGood }) => (
          <li key={text} className={isGood ? 'text-up' : 'text-down'}>{text}</li>
        ))}
      </ul>
    </div>
  )
}

/** What was decided, and what it has brought so far. */
function Answer({ snapshot, world }: { snapshot: GameSnapshot; world: WorldId }) {
  const view = getAnswerView(snapshot.state, world)
  if (!view) return null
  const { title, name, note, lasting, daysLeft, brought } = view
  const result = formatSigned(brought, formatWholeMoney)
  return (
    <p className="flex flex-wrap gap-x-3 pb-2 text-xs tabular-nums text-muted">
      <span className="font-semibold text-amber">Your call</span>
      <span className="text-text">{title}: {name}</span>
      {note && <span>{note}</span>}
      {daysLeft === 0 && <span>The event is over</span>}
      {daysLeft > 0 && lasting.length > 0 && (
        <span>{[...lasting.map(({ text }) => text), `${formatDays(daysLeft)} left`].join(', ')}</span>
      )}
      {brought !== 0 && <span>Profit <span className={result.className}>{result.text}</span></span>}
    </p>
  )
}
