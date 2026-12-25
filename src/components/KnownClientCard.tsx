import { useId } from 'react'
import { partWithClient, setClientPlan } from '../engine/actions'
import type { KnownView } from '../engine/regularsView'
import { gameStore } from '../engine/store'
import type { ClientPlan } from '../types/game'
import { ConfirmButton } from './ConfirmButton'
import { Fact } from './Fact'
import { formatAgo, formatDays, formatPercent, formatSigned, formatWholeMoney } from './format'
import { Meter } from './Meter'
import { ClientTerms, Prospect, PromisePicker } from './PromisePicker'

/** From here on, the money that nobody can handle is worth a line. */
const MUCH_MORE = 1.1

/** Somebody who remembers the firm: what they are like, what they think, and what happens when they are back. */
export function KnownClientCard({ known }: { known: KnownView }) {
  const { id, name, kind, sector, nature, rank, trust, friendOf, money, wanted, jobs, earned, isHere, backInDays, elsewhere } = known
  return (
    <article aria-label={`What ${name} thinks of you`} className="flex flex-col gap-4 rounded border border-line bg-panel p-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{name}</h3>
          <div className="text-xs text-muted">
            {kind}
            {sector && `, only ${sector}`}
            {friendOf && `, sent by ${friendOf}`}
          </div>
        </div>
        <ConfirmButton
          label={`Say goodbye to ${name} for good`}
          onConfirm={() => gameStore.dispatch((s) => partWithClient(s, id))}
          className="rounded border border-line px-3 py-1.5 text-xs hover:bg-raised"
        >
          Say goodbye
        </ConfirmButton>
      </div>
      {nature && (
        <p className="text-xs">
          {nature.name}. <span className="text-muted">{nature.description}</span>
        </p>
      )}
      <Meter label="Trust" share={trust} help="regulars" tone="amber" />
      <dl className="flex flex-wrap gap-x-6 gap-y-2 tabular-nums">
        <Fact label="To you, they are">{rank}</Fact>
        {!isHere && <Fact label={elsewhere ? 'Thinks again in' : 'Back in'}>{formatDays(backInDays)}</Fact>}
        <Fact label="Brings next time">{formatWholeMoney(money)}</Fact>
        <Fact label={jobs === 1 ? 'Paid you, 1 time here' : `Paid you, ${jobs} times here`}>{formatWholeMoney(earned)}</Fact>
      </dl>
      {elsewhere && !isHere && <p className="text-xs text-down">{elsewhere}</p>}
      {wanted > money * MUCH_MORE && (
        <p className="text-xs text-muted">Would bring {formatWholeMoney(wanted)} if your trader could handle that much.</p>
      )}
      <Plan known={known} />
      <ul className="divide-y divide-line border-t border-line text-xs tabular-nums">
        {known.history.map((entry) => (
          <li key={entry.key} className="flex flex-wrap items-baseline gap-x-4 py-1.5">
            <span className="grow max-sm:basis-full">
              {entry.staffName}
              <span className="text-muted">, {formatAgo(entry.daysAgo)}</span>
            </span>
            <Signed value={entry.gain} />
            <span className="w-28 text-right">
              {entry.pay > 0 ? `paid ${formatWholeMoney(entry.pay)}` : entry.isThanked ? 'said thanks' : 'paid nothing'}
            </span>
          </li>
        ))}
      </ul>
    </article>
  )
}

/** What happens by itself the next time. */
function Plan({ known: { id, name, plan, promises, traders, sector } }: { known: KnownView }) {
  const selectId = useId()
  const change = (next: Partial<ClientPlan>) => gameStore.dispatch((s) => setClientPlan(s, id, next))
  const promise = promises.find((entry) => entry.id === plan.promise) ?? promises[0]
  const trader = traders.find((entry) => entry.id === plan.staffId)
  return (
    <section aria-label={`Next time for ${name}`} className="flex flex-col gap-3 border-t border-line pt-4 text-xs">
      <h4 className="font-semibold">Next time</h4>
      <div>
        <label htmlFor={selectId} className="mb-1 block text-muted">Who goes by themselves?</label>
        <select
          id={selectId}
          value={plan.isOn && trader ? trader.id : ''}
          onChange={(event) => {
            const staffId = event.target.value
            change(staffId === '' ? { isOn: false } : { staffId, isOn: true })
          }}
          className="w-full max-w-sm rounded border border-line bg-raised px-2 py-1.5"
        >
          <option value="">Nobody, {name} waits for me</option>
          {traders.map((entry) => (
            <option key={entry.id} value={entry.id}>{entry.name}, {entry.style}</option>
          ))}
        </select>
        {plan.isOn && trader && <Prospect trader={trader} />}
      </div>
      <PromisePicker promises={promises} pickedId={promise?.id ?? ''} onPick={(picked) => change({ promise: picked })} />
      {promise && <ClientTerms promise={promise} sector={sector} />}
    </section>
  )
}

function Signed({ value }: { value: number }) {
  const { text, className } = formatSigned(value, (abs) => formatPercent(abs, 1))
  return <span className={className}>{text}</span>
}
