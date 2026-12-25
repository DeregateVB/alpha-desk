import { useId, useState, type ReactNode } from 'react'
import { acceptClient, endClientJob } from '../engine/actions'
import type { ClientJobView, ClientOfferView, ClientsView } from '../engine/clientsView'
import { getJobProgress, type JobProgress } from '../engine/jobProgress'
import type { KnownView } from '../engine/regularsView'
import type { TradeView } from '../engine/selectors'
import { gameStore } from '../engine/store'
import type { GameState } from '../types/game'
import { ClientSenders } from './ClientSenders'
import { ConfirmButton } from './ConfirmButton'
import { DeskTrades } from './DeskTrades'
import { Explain } from './Explain'
import { Fact } from './Fact'
import { formatAgo, formatDays, formatPercent, formatSigned, formatWholeMoney } from './format'
import { KnownClientCard } from './KnownClientCard'
import { ListDetail } from './ListDetail'
import { Meter } from './Meter'
import { OpenTrades } from './OpenTrades'
import { ClientTerms, Prospect, PromisePicker } from './PromisePicker'
import { Row } from './Row'
import { Term } from './Term'

const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised'
const MAIN_BUTTON =
  'rounded border border-amber px-3 py-1.5 text-xs text-amber tabular-nums hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'
const PANEL = 'rounded border border-line bg-panel p-4 text-sm'

function Signed({ value }: { value: number }) {
  const { text, className } = formatSigned(value, (abs) => formatPercent(abs, 1))
  return <span className={className}>{text}</span>
}

type ClientEntry = { id: string } & ({ job: ClientJobView } | { offer: ClientOfferView } | { known: KnownView })

interface ClientsProps {
  view: ClientsView
  state: GameState
  pickedId: string | null
  onPick: (id: string | null) => void
}

/** Clients who have a trader now, who wait for one, and who come back later. */
export function ClientsPage({ view, state, pickedId, onPick }: ClientsProps) {
  const entries: ClientEntry[] = [
    ...view.jobs.map((job) => ({ id: `client-${job.id}`, job })),
    ...view.offers.map((offer) => ({ id: `client-${offer.id}`, offer })),
    ...(view.circle?.clients ?? []).filter(({ isHere }) => !isHere).map((known) => ({ id: `known-${known.id}`, known })),
  ]
  const findKnown = (id: number | null) => view.circle?.clients.find((known) => known.id === id)
  // With a tick, the client manager looks for somebody to send.
  const isHandled = view.servers?.traders.some(({ serves }) => serves) === true
  return (
    <>
      <Explain id="clients">
        A client gives you money for a while. The trader you send works alone, without your
        analysts, and leaves their own trades waiting. If the client gets what they asked for, they
        pay. If not, you get nothing and the next client takes longer to come. A happy client comes
        back, with more money and higher hopes, and your trader goes to them by themselves.
      </Explain>
      {view.servers && <ClientSenders servers={view.servers} />}
      {view.circle && (
        <p className="mb-3 text-xs text-muted">
          <Term id="regulars">Clients who come back</Term>:{' '}
          <span className="text-text tabular-nums">{view.circle.clients.length} of {view.circle.room}</span>
          {view.circle.clients.length >= view.circle.room && '. Somebody new only gets in if they trust you more than one of these'}
        </p>
      )}
      {entries.length > 0 ? (
        <ListDetail
          label="Clients"
          back="Clients"
          items={entries}
          openId={pickedId}
          onOpen={onPick}
          row={(entry) => {
            if ('job' in entry) return <JobRow job={entry.job} />
            return 'offer' in entry ? <OfferRow offer={entry.offer} isHandled={isHandled} /> : <KnownRow known={entry.known} />
          }}
          detail={(entry) => {
            if ('known' in entry) return <KnownClientCard key={entry.id} known={entry.known} />
            const known = findKnown('job' in entry ? entry.job.knownId : entry.offer.knownId)
            return (
              <div className="flex flex-col gap-4">
                {'job' in entry ? (
                  <Job job={entry.job} state={state} />
                ) : (
                  <Offer key={entry.id} offer={entry.offer} hasTrader={view.hasTrader} />
                )}
                {known && <KnownClientCard key={known.id} known={known} />}
              </div>
            )
          }}
        />
      ) : (
        <p className="text-sm text-muted">
          Nobody waits for an answer. The next client should come in {formatDays(view.nextInDays)}.
        </p>
      )}
      <Results view={view} />
    </>
  )
}

const JobRow = ({ job }: { job: ClientJobView }) => (
  <Row
    title={job.name}
    value={<Signed value={job.gain} />}
    note={job.traderName}
    end={`${formatDays(job.daysLeft)} left`}
  />
)

const KnownRow = ({ known }: { known: KnownView }) => (
  <Row
    title={known.name}
    value={formatWholeMoney(known.money)}
    note={known.rank}
    end={known.elsewhere ? 'Went elsewhere' : `Back in ${formatDays(known.backInDays)}`}
  />
)

const OfferRow = ({ offer, isHandled }: { offer: ClientOfferView; isHandled: boolean }) => (
  <Row
    title={offer.name}
    value={formatWholeMoney(offer.money)}
    note={offer.kind}
    end={offer.planned ? `Waits for ${offer.planned}` : isHandled ? 'Waits for a trader' : <span className="text-amber">Waits for you</span>}
  />
)

function Offer({ offer, hasTrader }: { offer: ClientOfferView; hasTrader: boolean }) {
  const id = useId()
  const [picked, setPicked] = useState('')
  const [promiseId, setPromise] = useState('usual')
  const promise = offer.promises.find((p) => p.id === promiseId) ?? offer.promises[0]
  const trader = offer.traders.find((t) => t.id === picked) ?? offer.traders[0]
  return (
    <article aria-label={offer.name} className={`${PANEL} flex flex-col gap-3`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{offer.name}</h3>
          <div className="text-xs text-muted">{offer.kind}</div>
        </div>
        <div className="text-right font-semibold tabular-nums">{formatWholeMoney(offer.money)}</div>
      </div>
      <p className="text-xs text-muted">
        {offer.friendOf && `Sent by ${offer.friendOf}. `}
        {offer.description}
      </p>
      <PromisePicker promises={offer.promises} pickedId={promise?.id ?? ''} onPick={setPromise} />
      {promise && <ClientTerms promise={promise} sector={offer.sector} />}
      <dl className="flex flex-wrap gap-x-6 gap-y-2 text-xs tabular-nums">
        <Fact label="Takes">{formatDays(offer.days)}</Fact>
        <Fact label="Waits for">{formatDays(offer.leavesInDays)}</Fact>
      </dl>
      <div className="mt-auto border-t border-line pt-3 text-xs">
        {trader ? (
          <>
            <label htmlFor={id} className="mb-1 block text-muted">Who goes?</label>
            <div className="flex gap-2">
              <select
                id={id}
                value={trader.id}
                onChange={(event) => setPicked(event.target.value)}
                className="min-w-0 grow rounded border border-line bg-raised px-2 py-1.5"
              >
                {offer.traders.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}, {t.style}</option>
                ))}
              </select>
              <button
                type="button"
                aria-label={`Send ${trader.name} to ${offer.name}`}
                onClick={() => gameStore.dispatch((s) => acceptClient(s, offer.id, trader.id, promise?.id))}
                className={MAIN_BUTTON}
              >
                Send
              </button>
            </div>
            <Prospect trader={trader} />
            <p className="mt-1 text-muted">
              {trader.handles < 1
                ? `Can handle only ${formatPercent(trader.handles, 0)} of this money. `
                : 'Can handle all of this money. '}
              {trader.waiting > 0 &&
                `${trader.waiting} of their own trades would wait. `}
              {!trader.isWorking && 'Is resting now and would not trade.'}
            </p>
          </>
        ) : (
          <p className="text-muted">
            {hasTrader ? 'All your traders are busy.' : 'You need a free trader for this.'}
          </p>
        )}
      </div>
    </article>
  )
}

function Job({ job, state }: { job: ClientJobView; state: GameState }) {
  const running = state.clients.jobs.find(({ id }) => id === job.id)
  const progress = running && getJobProgress(state, running)
  return (
    <article aria-label={`${job.traderName} for ${job.name}`} className={`${PANEL} flex flex-col gap-4`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{job.traderName} for {job.name}</h3>
          <div className="text-xs text-muted">
            {job.kind}{job.sector && `, only ${job.sector}`}{job.promise && `. You said: ${job.promise.toLowerCase()}`}
          </div>
        </div>
        <ConfirmButton
          label={`Call ${job.traderName} back without pay`}
          onConfirm={() => gameStore.dispatch((s) => endClientJob(s, job.id))}
          className={BUTTON}
        >
          Call back
        </ConfirmButton>
      </div>
      <dl className="flex flex-wrap gap-x-6 gap-y-2 tabular-nums">
        <Fact label="Client's money">{formatWholeMoney(job.worth)}</Fact>
        <Fact label="So far"><Signed value={job.gain} /></Fact>
        <Fact label="Index fund"><Signed value={job.marketGain} /></Fact>
        <Fact label="Time left">{formatDays(job.daysLeft)}</Fact>
        <Fact label="Would pay now">{formatWholeMoney(job.pay)}</Fact>
      </dl>
      <ul className="flex flex-col gap-1 text-xs">
        {job.terms.map((term) => (
          <li key={term.id} className={term.isMet ? 'text-up' : 'text-muted'}>
            {term.isMet ? '✓' : '○'} {term.text}
          </li>
        ))}
      </ul>
      {progress && <Progress progress={progress} />}
    </article>
  )
}

/** Where the result comes from, and what helps or hinders the trader. */
function Progress({ progress }: { progress: JobProgress }) {
  const { time, result, openResult, closedResult, indexResult, paceGain, missing, lossLeft, notes, style } = progress
  return (
    <div className="@container border-t border-line pt-4 text-xs">
      <Meter label="Time" share={time} />
      <div className="mt-4 grid items-start gap-x-8 gap-y-5 @2xl:grid-cols-2">
        <div>
          <h4 className="mb-1 font-semibold">Where the result comes from</h4>
          <dl className="tabular-nums">
            <Line label="Closed trades, dividends and costs"><SignedMoney value={closedResult} /></Line>
            <Line label="Open trades, if sold now"><SignedMoney value={openResult} /></Line>
            <Line label="Together" isTotal><SignedMoney value={result} /></Line>
            <Line label="The index fund would have made"><SignedMoney value={indexResult} /></Line>
            {paceGain !== null && <Line label="If it goes on like this, at the end"><Signed value={paceGain} /></Line>}
            {missing !== null && missing > 0 && <Line label="Still missing for the client">{formatWholeMoney(missing)}</Line>}
            {lossLeft !== null && <Line label="May still lose before the client leaves">{formatWholeMoney(lossLeft)}</Line>}
          </dl>
        </div>
        <div>
          <h4 className="mb-1 font-semibold">Why it goes this way</h4>
          <p className="py-1">
            <Term id="style">{style.name}</Term>. <span className="text-muted">{style.description}</span>
          </p>
          <ul>
            {notes.map(({ id, text, isGood }) => (
              <li key={id} className="py-1">
                <span aria-hidden className={isGood ? 'text-up' : 'text-down'}>{isGood ? '▲' : '▼'}</span> {text}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mt-5 grid items-start gap-x-8 gap-y-5 @2xl:grid-cols-2">
        {progress.best && <Highlight title="Best trade" trade={progress.best} />}
        {progress.worst && <Highlight title="Worst trade" trade={progress.worst} />}
      </div>
      <h4 className="mt-5 mb-2 font-semibold">Open trades</h4>
      <OpenTrades positions={progress.positions} />
      <h4 className="mt-5 mb-2 font-semibold">Latest trades for this client</h4>
      <DeskTrades trades={progress.trades} />
    </div>
  )
}

function Line({ label, isTotal = false, children }: { label: string; isTotal?: boolean; children: ReactNode }) {
  return (
    <div className={`flex justify-between gap-4 border-t border-line py-1 ${isTotal ? 'font-semibold' : ''}`}>
      <dt>{label}</dt>
      <dd className="shrink-0">{children}</dd>
    </div>
  )
}

function SignedMoney({ value }: { value: number }) {
  const { text, className } = formatSigned(value, formatWholeMoney)
  return <span className={className}>{text}</span>
}

function Highlight({ title, trade }: { title: string; trade: TradeView }) {
  return (
    <div>
      <h4 className="mb-1 font-semibold">{title}</h4>
      <p className="tabular-nums">
        {trade.ticker} <SignedMoney value={trade.profit ?? 0} />
        <span className="text-muted">, {formatAgo(trade.daysAgo)}. {trade.story?.verdict ?? trade.reason}</span>
      </p>
    </div>
  )
}

function Results({ view }: { view: ClientsView }) {
  if (view.results.length === 0) return null
  return (
    <div className={`${PANEL} mt-4`}>
      <dl className="flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
        <Fact label="Happy clients">{view.served}</Fact>
        <Fact label="Disappointed">{view.disappointed}</Fact>
        <Fact label="Earned with clients">{formatWholeMoney(view.earned)}</Fact>
      </dl>
      <ul className="mt-3 divide-y divide-line border-t border-line text-xs tabular-nums">
        {view.results.map((result) => (
          <li key={result.key} className="flex flex-wrap items-baseline gap-x-4 py-1.5">
            <span className="grow max-sm:basis-full">
              {result.staffName} for {result.name}
              <span className="text-muted">, {formatAgo(result.daysAgo)}</span>
            </span>
            <Signed value={result.gain} />
            <span className="w-28 text-right">
              {result.pay > 0 ? `paid ${formatWholeMoney(result.pay)}` : result.isThanked ? 'said thanks' : 'paid nothing'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
