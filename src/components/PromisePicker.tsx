import type { ClientTraderView, PromiseView } from '../engine/clientsView'
import { formatPercent, formatSigned } from './format'
import { hint } from './hints'
import { Term } from './Term'

interface PromisePickerProps {
  promises: readonly PromiseView[]
  pickedId: string
  onPick: (id: string) => void
}

/** What the firm tells a client to expect. Nothing to pick, nothing to see. */
export function PromisePicker({ promises, pickedId, onPick }: PromisePickerProps) {
  if (promises.length < 2) return null
  return (
    <fieldset className="text-xs">
      <legend className="mb-1 text-muted">
        <Term id="promise">What you promise</Term>
      </legend>
      <div className="flex flex-wrap gap-2">
        {promises.map(({ id, name, description }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === pickedId}
            onClick={() => onPick(id)}
            className="rounded border border-line px-3 py-1.5 hover:bg-raised aria-pressed:border-amber aria-pressed:text-amber"
            {...hint(description)}
          >
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function getPayText({ fee, gainShare, deal }: PromiseView): string {
  const parts = [
    ...(fee > 0 ? [`${formatPercent(fee * deal, 1)} of the money`] : []),
    ...(gainShare > 0 ? [`${formatPercent(gainShare * deal, 0)} of the gain`] : []),
  ]
  return parts.join(' and ')
}

/** What the client wants and pays with this promise. */
export function ClientTerms({ promise, sector }: { promise: PromiseView; sector: string | null }) {
  return (
    <ul className="flex flex-col gap-1 text-xs tabular-nums">
      {sector && <li>Buy only {sector}</li>}
      {promise.terms.map((term) => <li key={term.id}>{term.text}</li>)}
      <li>
        <span className="text-muted">Pays</span> {getPayText(promise)}
      </li>
    </ul>
  )
}

const signed = (value: number): string => formatSigned(value, (abs) => formatPercent(abs, 0)).text

/** What this trader should make of the client's money. */
export function Prospect({ trader: { name, low, high } }: { trader: ClientTraderView }) {
  return (
    <p className="mt-2 tabular-nums">
      {name} should make {signed(low)} to {signed(high)} of this money.
    </p>
  )
}
