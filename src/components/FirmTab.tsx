import { useId, useState, type ReactNode } from 'react'
import { acceptClient, endClientJob } from '../engine/actions'
import {
  getClientsView,
  type ClientJobView,
  type ClientOfferView,
  type ClientsView,
} from '../engine/clientsView'
import { getFirmPathView, type FirmPathView, type GoalView } from '../engine/firmPath'
import { getJobProgress, type JobProgress } from '../engine/jobProgress'
import type { TradeView } from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import { getPages } from '../engine/worlds'
import type { GameState } from '../types/game'
import { ConfirmButton } from './ConfirmButton'
import { DeskTrades } from './DeskTrades'
import { Explain } from './Explain'
import { Fact } from './Fact'
import {
  formatAgo,
  formatDays,
  formatPercent,
  formatSigned,
  formatWholeMoney,
} from './format'
import { ListDetail } from './ListDetail'
import { Meter } from './Meter'
import { OpenTrades } from './OpenTrades'
import type { Navigation } from './screens'
import { Section } from './Section'
import { TabStrip } from './TabStrip'
import { Term } from './Term'

const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised'
const MAIN_BUTTON =
  'rounded border border-amber px-3 py-1.5 text-xs text-amber tabular-nums hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'
const PANEL = 'rounded border border-line bg-panel p-4 text-sm'

interface FirmTabProps {
  snapshot: GameSnapshot
  navigation: Navigation
}

/** How far the trading firm has come, what comes next, and its clients. */
export function FirmTab({ snapshot, navigation: { pageId, openTab, pickedId, pick } }: FirmTabProps) {
  const path = getFirmPathView(snapshot.state)
  const clients = getClientsView(snapshot.state)
  const isClients = pageId === 'clients'
  return (
    <>
      <div className="mb-4">
        <TabStrip
          label="My firm"
          look="page"
          tabs={getPages('firm').map((page) =>
            page.id === 'clients' && clients?.hasTrader
              ? { ...page, waiting: clients.offers.length, note: 'clients wait for an answer' }
              : page,
          )}
          open={isClients ? 'clients' : 'goals'}
          onOpen={(page) => openTab('firm', { page })}
        />
      </div>
      {!isClients && (
        <div className="flex flex-col gap-6">
          <Stage path={path} />
          <Milestones path={path} />
        </div>
      )}
      {isClients &&
        (clients ? (
          <Clients view={clients} snapshot={snapshot} pickedId={pickedId} onPick={pick} />
        ) : (
          <p className="text-sm text-muted">Nobody knows your firm yet. Clients come from the second stage on.</p>
        ))}
    </>
  )
}

function Signed({ value }: { value: number }) {
  const { text, className } = formatSigned(value, (abs) => formatPercent(abs, 1))
  return <span className={className}>{text}</span>
}

// The path ------------------------------------------------------------------------------

function formatGoal(value: number, kind: GoalView['kind']): string {
  if (kind === 'money') return formatWholeMoney(value)
  return kind === 'share' ? formatPercent(value, 0) : String(Math.floor(value))
}

function Goal({ goal }: { goal: GoalView }) {
  return (
    <div className="text-xs">
      <div className="mb-1 flex justify-between gap-4 tabular-nums">
        <span className="text-muted">{goal.label}</span>
        <span className={goal.isMet ? 'text-up' : ''}>
          {goal.isMet && '✓ '}
          {formatGoal(goal.value, goal.kind)} of {formatGoal(goal.amount, goal.kind)}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded bg-raised" aria-hidden="true">
        <div
          className={`h-full ${goal.isMet ? 'bg-up' : 'bg-amber'}`}
          style={{ width: `${goal.share * 100}%` }}
        />
      </div>
    </div>
  )
}

function Stage({ path: { stage, number, next, reputation } }: { path: FirmPathView }) {
  return (
    <Section title="Your firm" help="stages">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={PANEL}>
          <div className="text-xs text-muted">Stage {number}</div>
          <h3 className="text-lg font-semibold">{stage.name}</h3>
          <p className="mt-1 text-xs text-muted">{stage.description}</p>
          <dl className="mt-4 flex flex-col gap-3">
            <Fact label="Your job">{stage.job}</Fact>
            <Fact label="Reputation" help="reputation">
              {reputation}
              <span className="ml-2 text-xs font-normal text-muted">
                Milestones bring it, and it never goes away. Better known firms get richer clients.
              </span>
            </Fact>
          </dl>
        </div>
        {next && (
          <div className={PANEL}>
            <div className="text-xs text-muted">Next stage</div>
            <h3 className="text-lg font-semibold">{next.stage.name}</h3>
            <p className="mt-1 text-xs text-muted">{next.stage.job}</p>
            <ul className="mt-3 text-xs">
              {next.stage.opens.map((line) => (
                <li key={line} className="text-amber">New: {line}</li>
              ))}
            </ul>
            <div className="mt-4 flex flex-col gap-3">
              {next.goals.map((goal) => <Goal key={goal.label} goal={goal} />)}
            </div>
          </div>
        )}
      </div>
    </Section>
  )
}

function Milestones({ path: { upcoming, reached } }: { path: FirmPathView }) {
  return (
    <Section title="Milestones" help="reputation">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {upcoming.map(({ id, name, reputation, goal }) => (
          <li key={id} className={PANEL}>
            <div className="mb-2 flex justify-between gap-3">
              <span className="font-semibold">{name}</span>
              <span className="text-xs text-amber tabular-nums">+{reputation} reputation</span>
            </div>
            <Goal goal={goal} />
          </li>
        ))}
      </ul>
      {reached.length > 0 && (
        <p className="mt-3 text-xs text-muted">
          Reached: {reached.map(({ name }) => name).join(', ')}
        </p>
      )}
    </Section>
  )
}

// Clients -------------------------------------------------------------------------------

type ClientEntry = { id: string } & ({ job: ClientJobView } | { offer: ClientOfferView })

interface ClientsProps {
  view: ClientsView
  snapshot: GameSnapshot
  pickedId: string | null
  onPick: (id: string | null) => void
}

function Clients({ view, snapshot, pickedId, onPick }: ClientsProps) {
  const entries: ClientEntry[] = [
    ...view.jobs.map((job) => ({ id: `client-${job.id}`, job })),
    ...view.offers.map((offer) => ({ id: `client-${offer.id}`, offer })),
  ]
  return (
    <>
      <Explain id="clients">
        A client gives you money for a while. The trader you send works alone, without your
        analysts, and leaves their own trades waiting. If the client gets what they asked for, they
        pay. If not, you get nothing and the next client takes longer to come.
      </Explain>
      <p role="alert" className="min-h-4 text-xs text-down">{snapshot.error}</p>
      {entries.length > 0 ? (
        <ListDetail
          label="Clients"
          back="Clients"
          items={entries}
          openId={pickedId}
          onOpen={onPick}
          row={(entry) => ('job' in entry ? <JobRow job={entry.job} /> : <OfferRow offer={entry.offer} />)}
          detail={(entry) =>
            'job' in entry ? (
              <Job job={entry.job} state={snapshot.state} />
            ) : (
              <Offer key={entry.id} offer={entry.offer} hasTrader={view.hasTrader} />
            )
          }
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

interface RowProps {
  title: string
  value: ReactNode
  note: string
  end: ReactNode
}

function Row({ title, value, note, end }: RowProps) {
  return (
    <span className="tabular-nums">
      <span className="flex justify-between gap-2">
        <span className="truncate font-semibold">{title}</span>
        <span className="shrink-0">{value}</span>
      </span>
      <span className="flex justify-between gap-2 text-muted">
        <span className="truncate">{note}</span>
        <span className="shrink-0">{end}</span>
      </span>
    </span>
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

const OfferRow = ({ offer }: { offer: ClientOfferView }) => (
  <Row
    title={offer.name}
    value={formatWholeMoney(offer.money)}
    note={offer.kind}
    end={<span className="text-amber">Waits for you</span>}
  />
)

function getPayText({ fee, gainShare }: Pick<ClientOfferView, 'fee' | 'gainShare'>): string {
  const parts = [
    ...(fee > 0 ? [`${formatPercent(fee, 1)} of the money`] : []),
    ...(gainShare > 0 ? [`${formatPercent(gainShare, 0)} of the gain`] : []),
  ]
  return parts.join(' and ')
}

function Offer({ offer, hasTrader }: { offer: ClientOfferView; hasTrader: boolean }) {
  const id = useId()
  const [picked, setPicked] = useState('')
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
      <p className="text-xs text-muted">{offer.description}</p>
      <ul className="flex flex-col gap-1 text-xs">
        {offer.sector && <li>Buy only {offer.sector}</li>}
        {offer.terms.map((term) => <li key={term.id}>{term.text}</li>)}
      </ul>
      <dl className="flex flex-wrap gap-x-6 gap-y-2 text-xs tabular-nums">
        <Fact label="Pays">{getPayText(offer)}</Fact>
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
                onClick={() => gameStore.dispatch((s) => acceptClient(s, offer.id, trader.id))}
                className={MAIN_BUTTON}
              >
                Send
              </button>
            </div>
            <p className="mt-2 text-muted">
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
            {job.kind}{job.sector && `, only ${job.sector}`}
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
            <span className="grow">
              {result.staffName} for {result.name}
              <span className="text-muted">, {formatAgo(result.daysAgo)}</span>
            </span>
            <Signed value={result.gain} />
            <span className="w-28 text-right">
              {result.pay > 0 ? `paid ${formatWholeMoney(result.pay)}` : 'paid nothing'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
