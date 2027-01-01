import { gameStore } from '../engine/store'
import { getClientsView } from '../engine/clientsView'
import { getMandatesView, type MandatesView } from '../engine/mandates'
import { setMandate } from '../engine/actions/firm'
import { getFirmPathView, type FirmPathView, type GoalView } from '../engine/firmPath'
import type { GameSnapshot } from '../engine/store'
import { ClientsPage } from './ClientsPage'
import { DealsPage } from './DealsPage'
import { Fact } from './Fact'
import { formatPercent, formatWholeMoney } from './format'
import { FundPage } from './FundPage'
import { RivalsPage } from './RivalsPage'
import type { Navigation } from './screens'
import { Section } from './Section'
import { TabPages } from './TabPages'
import { About } from './Box'

const PANEL = 'rounded border border-line bg-panel p-4 text-sm'

interface FirmTabProps {
  snapshot: GameSnapshot
  navigation: Navigation
}

/** How far the trading firm has come and what comes next, its clients and its fund. */
export function FirmTab({ snapshot, navigation }: FirmTabProps) {
  const { pickedId, pick } = navigation
  const { state } = snapshot
  return (
    <TabPages
      tabId="firm"
      snapshot={snapshot}
      navigation={navigation}
      pages={{
        goals: () => (
          <div className="flex flex-col gap-6">
            <Goals path={getFirmPathView(state)} />
            <Charters view={getMandatesView(state)} />
          </div>
        ),
        clients: () => {
          const view = getClientsView(state)
          return view ? (
            <ClientsPage view={view} state={state} pickedId={pickedId} onPick={pick} />
          ) : (
            <p className="text-sm text-muted">Nobody knows your firm yet. Clients come from the second stage on.</p>
          )
        },
        deals: () => <DealsPage state={state} />,
        fund: () => <FundPage state={state} />,
        rivals: () => <RivalsPage state={state} />,
      }}
    />
  )
}

const Goals = ({ path }: { path: FirmPathView }) => (
  <div className="flex flex-col gap-6">
    <Stage path={path} />
    <Milestones path={path} />
  </div>
)

/** The charter of the desk, and the place in line for new stocks. */
function Charters({ view }: { view: MandatesView | null }) {
  if (!view) return null
  return (
    <Section title="Charters of the desk" help="mandates">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {view.offered.map(({ id, name, text, isChosen }) => (
          <li key={id} className={PANEL}>
            <div className="font-semibold">{name}</div>
            <p className="mt-1 text-xs text-muted">{text}</p>
            {view.results[id] && (
              <p className="mt-1 text-xs tabular-nums">
                Trades bought under it and closed: {view.results[id].trades}, together {formatWholeMoney(view.results[id].net)}.
              </p>
            )}
            <button
              type="button"
              aria-pressed={isChosen}
              onClick={() => gameStore.dispatch((s) => setMandate(s, isChosen ? null : id))}
              className={`mt-2 rounded border px-2 py-1 text-xs hover:bg-raised ${isChosen ? 'border-amber text-amber' : 'border-line'}`}
            >
              {isChosen ? 'Chosen, click to drop' : 'Choose'}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted">
        {view.next && `Next charter: ${view.next.name}, with a trader of level ${view.next.level} and ${view.next.reputation} reputation. `}
        Place in line for new stocks: {view.queue}, {formatPercent(view.priority, 0)}.
        {view.borrowDragTotal > 0 && ` Borrowed shares for puts have cost ${formatWholeMoney(view.borrowDragTotal)} so far.`}
      </p>
    </Section>
  )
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
          <About name={<h3 className="text-lg font-semibold">{stage.name}</h3>}>{stage.description}</About>
          <dl className="mt-4 flex flex-col gap-3">
            <Fact label="Your job">{stage.job}</Fact>
            <Fact label="Reputation" help="reputation">
              {reputation}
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
        <details className="mt-3 text-xs text-muted">
          <summary className="w-fit cursor-pointer underline underline-offset-2 hover:text-text">
            Reached: {reached.length}
          </summary>
          <p className="mt-1">{reached.map(({ name }) => name).join(', ')}</p>
        </details>
      )}
    </Section>
  )
}
