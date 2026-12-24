import type { ReactNode } from 'react'
import {
  addStartupHelper,
  buyStartupTool,
  closeStartup,
  moveStartup,
  openFirstHall,
  setStartupCustomer,
} from '../engine/actions'
import type { StartupPersonView, StartupView } from '../engine/startupView'
import { gameStore } from '../engine/store'
import { useKept } from '../hooks/useKept'
import { ConfirmButton } from './ConfirmButton'
import { Fact } from './Fact'
import { formatAgo, formatDays, formatMinuteRate, formatPercent, formatSigned, formatWholeMoney, PER } from './format'
import { HelperFacts } from './Founding'
import { Potential } from './Potential'
import { Meter } from './Meter'
import { Section } from './Section'
import { TabStrip } from './TabStrip'

const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised'
const MAIN_BUTTON =
  'rounded border border-amber px-3 py-1.5 text-xs text-amber tabular-nums hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'
const CARD = 'rounded border border-line bg-panel p-4 text-sm'

/** What there is to do below the overview, one at a time. */
const PARTS = [
  {
    id: 'people',
    label: 'At work',
    show: (view) => <Section title="At work" help="startupPeople"><People view={view} /></Section>,
  },
  {
    id: 'customers',
    label: 'Customers',
    show: (view) => <Section title="Who you work for" help="startupCustomers"><Customers view={view} /></Section>,
  },
  {
    id: 'tools',
    label: 'Tools',
    show: (view) => <Section title="For the workbench" help="startupTools"><Tools view={view} /></Section>,
  },
] as const satisfies readonly { id: string; label: string; show: (view: StartupView) => ReactNode }[]

/** The player's company while it is still a garage or a rented workshop. */
export function Startup({ view, error }: { view: StartupView; error: string | null }) {
  const [partId, setPartId] = useKept<string>('startup', PARTS[0].id)
  const part = PARTS.find(({ id }) => id === partId) ?? PARTS[0]
  return (
    <>
      <Section title={`${view.name}, ${view.place.name.toLowerCase()}`} help="startup">
        <Overview view={view} />
        <p role="alert" className="mt-2 min-h-5 text-sm text-down">{error}</p>
      </Section>
      <div>
        <TabStrip
          label={`Inside ${view.name}`}
          look="page"
          tabs={PARTS}
          open={part.id}
          onOpen={setPartId}
        />
        <div className="mt-4">{part.show(view)}</div>
      </div>
      <div>
        <ConfirmButton
          label={`Give up ${view.name}`}
          onConfirm={() => gameStore.dispatch(closeStartup)}
          className={BUTTON}
        >
          Give up and start again
        </ConfirmButton>
        <p className="mt-2 text-xs text-muted">Everything in it is gone then. You can start another one, also with another product.</p>
      </div>
    </>
  )
}

function Overview({ view }: { view: StartupView }) {
  const { flow, next, cash } = view
  const profit = formatSigned(flow.profit, formatMinuteRate)
  const missing = Math.max(0, next.cost - cash)
  return (
    <div className="grid rounded border border-line bg-panel text-sm lg:grid-cols-[3fr_2fr]">
      <div className="flex flex-col gap-4 p-4">
        <p className="text-xs text-muted">{view.start}</p>
        <p className="text-amber">{view.advice}</p>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 tabular-nums sm:grid-cols-3">
          <Fact label="Cash">{formatWholeMoney(cash)}</Fact>
          <Fact label={`You can make ${PER}`} help="startup">{formatMinuteRate(flow.canMake)}</Fact>
          <Fact label={`Customers want ${PER}`} help="startupCustomers">{formatMinuteRate(flow.wanted)}</Fact>
          <Fact label={`Left over ${PER}, on average`} help="startup">
            <span className={profit.className}>{profit.text}</span>
          </Fact>
          {view.place.rentPerMinute > 0 && <Fact label={`Rent ${PER}`}>{formatMinuteRate(view.place.rentPerMinute)}</Fact>}
        </dl>
        <div className="flex flex-col gap-1.5">
          <Meter label="Busy" share={flow.busy} tone={flow.busy < 0.85 ? 'amber' : 'up'} />
          <Meter label="Good work" share={flow.good} tone={flow.good < 0.5 ? 'amber' : 'up'} />
          <Meter label="Known around here" share={view.known} />
        </div>
      </div>
      <div className="flex flex-col items-start gap-3 border-t border-line p-4 lg:border-t-0 lg:border-l">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs" aria-label="The way to your own factory">
          {view.path.map(({ id, name, state }, index) => (
            <li
              key={id}
              aria-current={state === 'here' ? 'step' : undefined}
              className={state === 'here' ? 'text-amber' : 'text-muted'}
            >
              {index > 0 && <span aria-hidden className="mr-2 text-muted">→</span>}
              {name}
              {state === 'done' && ' ✓'}
            </li>
          ))}
        </ol>
        <h3 className="font-semibold">Next: {next.name}</h3>
        <p className="text-xs text-muted">{next.description}</p>
        <div className="w-full">
          <Meter label={next.loan === null ? 'Saved for it' : 'Your savings'} share={cash / next.cost} tone="amber" />
        </div>
        <p className="text-xs tabular-nums">
          {next.loan === null
            ? `Moving costs ${formatWholeMoney(next.cost)}.`
            : `With ${formatWholeMoney(next.cost)} saved, the bank lends you ${formatWholeMoney(next.loan)}. You keep your savings.`}
          {missing > 0 && flow.profit > 0 && ` At this pace you have it in ${formatDays((missing / flow.profit) * 60)}, and sooner with better tools.`}
        </p>
        <button
          type="button"
          disabled={missing > 0}
          onClick={() => gameStore.dispatch(next.loan === null ? moveStartup : openFirstHall)}
          className={MAIN_BUTTON}
        >
          {next.loan === null ? `Move for ${formatWholeMoney(next.cost)}` : 'Go to the bank'}
        </button>
      </div>
    </div>
  )
}

function People({ view }: { view: StartupView }) {
  const { people, handCost, helpers, results, cash } = view
  return (
    <div className="flex flex-col gap-4">
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {people.map((person) => <Person key={person.id} person={person} />)}
      </ul>
      {handCost !== null && helpers.length > 0 && (
        <details className={CARD}>
          <summary className="cursor-pointer">
            Make room for one more person <span className="text-muted tabular-nums">for {formatWholeMoney(handCost)}</span>
          </summary>
          <ul className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {helpers.map((helper) => (
              <li key={helper.id} className="flex flex-col items-start gap-2 rounded border border-line bg-raised p-4">
                <h3 className="font-semibold">{helper.name}</h3>
                <p className="text-xs text-muted">{helper.story}</p>
                <HelperFacts helper={helper} />
                <button
                  type="button"
                  disabled={cash < handCost}
                  onClick={() => gameStore.dispatch((s) => addStartupHelper(s, helper.id))}
                  className={`${MAIN_BUTTON} mt-auto`}
                >
                  Ask {helper.name.split(' ')[0]} to join
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {results.length > 0 && (
        <div className={CARD}>
          <h3 className="mb-1 text-xs text-muted">Finished lately</h3>
          <ul className="text-xs tabular-nums">
            {results.map(({ tick, personName, item, customer, isGood, profit, daysAgo }) => (
              <li key={`${tick}-${personName}`} className="flex flex-wrap justify-between gap-x-4 border-t border-line py-1.5">
                <span>
                  {personName}: {item} for {customer}
                  {!isGood && <span className="text-down"> · not good enough, so they paid less</span>}
                </span>
                <span>
                  <span className="text-up">+{formatWholeMoney(profit)}</span>{' '}
                  <span className="text-muted">{formatAgo(daysAgo)}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function Person({ person }: { person: StartupPersonView }) {
  const { name, skill, share, done, work, potential } = person
  return (
    <li className={`flex flex-col gap-2 ${CARD}`}>
      <div>
        <h3 className="font-semibold">{name}</h3>
        <p className="text-xs text-muted tabular-nums">
          Skill {skill.toFixed(1)}, keeps {formatPercent(share, 0)}, {done} {done === 1 ? 'order' : 'orders'} finished
        </p>
        <Potential guess={potential} />
      </div>
      <div className="min-h-14 text-xs tabular-nums">
        {work && work.progress !== null ? (
          <>
            <p className="mb-2">
              Works on {work.item} for {work.customer}, {formatWholeMoney(work.price)}
            </p>
            <Meter label={`Ready in ${formatDays(work.daysLeft)}`} share={work.progress} tone="up" />
          </>
        ) : (
          <p className="text-muted">
            Waits for the next customer{work ? `, who comes in ${formatDays(work.daysLeft)}` : ''}.
          </p>
        )}
      </div>
    </li>
  )
}

function Customers({ view }: { view: StartupView }) {
  return (
    <div role="group" aria-label="Who you work for" className="grid gap-4 md:grid-cols-3">
      {view.customers.map(({ id, name, description, price, flow, isPicked }) => (
        <button
          key={id}
          type="button"
          aria-pressed={isPicked}
          onClick={() => gameStore.dispatch((s) => setStartupCustomer(s, id))}
          className={`flex flex-col gap-3 rounded border bg-panel p-4 text-left text-sm hover:bg-raised ${isPicked ? 'border-amber' : 'border-line'}`}
        >
          <span className={`font-semibold ${isPicked ? 'text-amber' : ''}`}>{name}</span>
          <span className="grow text-xs text-muted">{description}</span>
          <span className="block text-xs tabular-nums">
            Pay {formatPercent(price, 0)} of the usual price
            <br />
            Your work is good enough: {formatPercent(flow.good, 0)}
            <br />
            You would be busy: {formatPercent(flow.busy, 0)}
            <br />
            Left over {PER}: {formatMinuteRate(flow.profit)}
          </span>
        </button>
      ))}
    </div>
  )
}

function Tools({ view }: { view: StartupView }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {view.tools
        .toSorted((a, b) => Number(a.isOwned) - Number(b.isOwned))
        .map(({ id, name, description, cost, speed, care, customers, isOwned }) => (
          <li key={id} className={`flex flex-col items-start gap-2 ${CARD}`}>
            <h3 className={`font-semibold ${isOwned ? 'text-amber' : ''}`}>{name}</h3>
            <p className="text-xs text-muted">{description}</p>
            <p className="text-xs">
              {[
                speed && `Everyone works ${formatPercent(speed - 1, 0)} faster`,
                care && `Work gets better, like ${care} more skill`,
                customers && `${formatPercent(customers - 1, 0)} more customers`,
              ]
                .filter(Boolean)
                .join('. ')}
            </p>
            {isOwned ? (
              <span className="mt-auto text-xs text-muted">Yours</span>
            ) : (
              <button
                type="button"
                aria-label={`Buy ${name}`}
                disabled={view.cash < cost}
                onClick={() => gameStore.dispatch((s) => buyStartupTool(s, id))}
                className={`${MAIN_BUTTON} mt-auto`}
              >
                Buy for {formatWholeMoney(cost)}
              </button>
            )}
          </li>
        ))}
    </ul>
  )
}
