import { useId, useState, type ReactNode } from 'react'
import { closeFund, moveStaff, openFund } from '../engine/actions'
import { FIRM_ID, FUND_ID } from '../engine/accounts'
import {
  getFundOfferView,
  getFundView,
  type FundOfferView,
  type FundPersonView,
  type FundReportView,
  type FundView,
} from '../engine/fundView'
import { yearlyToGrowth } from '../engine/realTime'
import { gameStore, type GameSnapshot } from '../engine/store'
import { ConfirmButton } from './ConfirmButton'
import { Fact } from './Fact'
import {
  formatAgo,
  formatDays,
  formatMoney,
  formatPercent,
  formatShareRate,
  formatSigned,
  formatWholeMoney,
  PER,
  PER_LONG,
} from './format'

const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised'
const MAIN_BUTTON =
  'rounded border border-amber px-3 py-1.5 text-xs text-amber tabular-nums hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'
const PANEL = 'rounded border border-line bg-panel p-4 text-sm'

/** The player's hedge fund, or the way to open one. */
export function FundTab({ snapshot }: { snapshot: GameSnapshot }) {
  const view = getFundView(snapshot.state)
  return (
    <div className="flex flex-col gap-8">
      {view ? (
        <Fund view={view} error={snapshot.error} />
      ) : (
        <Opening offer={getFundOfferView(snapshot.state)} error={snapshot.error} />
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-2 text-sm font-semibold">{title}</h2>
      {children}
    </section>
  )
}

const ErrorLine = ({ error }: { error: string | null }) => (
  <p role="alert" className="mt-2 min-h-5 text-sm text-down">{error}</p>
)

function Signed({ value }: { value: number }) {
  const { text, className } = formatSigned(value, (abs) => formatPercent(abs, 1))
  return <span className={className}>{text}</span>
}

// Opening ---------------------------------------------------------------------

function Opening({ offer, error }: { offer: FundOfferView; error: string | null }) {
  const [name, setName] = useState('')
  const id = useId()
  return (
    <Section title="Open your own hedge fund">
      <div className={PANEL}>
        <p className="max-w-prose text-xs text-muted">
          Investors give you their money, and your traders invest it on their own. The money is not
          yours, but your firm earns fees with it. Good results bring more investors. They hope for
          about {formatPercent(yearlyToGrowth(offer.expectedReturn), 1)} {PER_LONG} and leave if the fund disappoints.
        </p>
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
          <Fact label="First investors bring">{formatWholeMoney(offer.money)}</Fact>
          <Fact label="Licence, paid by your firm">{formatWholeMoney(offer.licence)}</Fact>
          <Fact label={`Your fee ${PER}`}>{formatShareRate(offer.managementFee)} of the money</Fact>
          <Fact label="Your part of new gains">{formatPercent(offer.performanceFee, 0)}</Fact>
        </dl>
        {offer.isTrusted ? (
          <>
            <label htmlFor={id} className="mt-4 mb-1 block text-xs text-muted">Name of the fund</label>
            <div className="flex flex-wrap gap-3">
              <input
                id={id}
                value={name}
                maxLength={24}
                placeholder="Northlight Capital"
                onChange={(event) => setName(event.target.value)}
                className="w-64 rounded border border-line bg-raised px-2 py-1.5 text-sm"
              />
              <button
                type="button"
                disabled={!offer.canPay}
                onClick={() => gameStore.dispatch((s) => openFund(s, name))}
                className={MAIN_BUTTON}
              >
                {offer.canPay ? 'Open the fund' : 'Not enough cash for the licence'}
              </button>
            </div>
          </>
        ) : (
          <p className="mt-4 tabular-nums">
            Nobody trusts a small firm with their money. Come back when yours is worth{' '}
            {formatWholeMoney(offer.minFirmWorth)}.
          </p>
        )}
        <ErrorLine error={error} />
      </div>
    </Section>
  )
}

// Running ---------------------------------------------------------------------

function Fund({ view, error }: { view: FundView; error: string | null }) {
  return (
    <>
      <Section title={view.name}>
        <div className={PANEL}>
          <dl className="flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
            <Fact label="Money of investors">{formatMoney(view.worth)}</Fact>
            <Fact label="Not invested">{formatMoney(view.cash)}</Fact>
            <Fact label="Its traders can handle">{formatMoney(view.capacity)}</Fact>
            <Fact label="Return since opening"><Signed value={view.totalReturn} /></Fact>
            <Fact label="Since the last report, before fees"><Signed value={view.quarterReturn} /></Fact>
            <Fact label="Next report">
              In {formatDays(view.daysToReport)}
            </Fact>
            <Fact label="Fees your firm earned">{formatMoney(view.feesPaid)}</Fact>
          </dl>
          {view.owed > 0 && (
            <p className="mt-3 text-xs tabular-nums">
              The fund still has to pay out {formatMoney(view.owed)}. Traders sell until there is
              enough cash.
            </p>
          )}
          <ErrorLine error={error} />
          <ConfirmButton
            label={`Close ${view.name}`}
            onConfirm={() => gameStore.dispatch(closeFund)}
            className={BUTTON}
          >
            Close the fund
          </ConfirmButton>
        </div>
      </Section>

      <Team view={view} />
      <Mood view={view} />
      {view.reports.length > 0 && <Reports reports={view.reports} />}
    </>
  )
}

function Team({ view }: { view: FundView }) {
  return (
    <Section title="Who works for the fund">
      <p className="mb-3 max-w-prose text-xs text-muted">
        The fund pays the wages of its people, which lowers its return. Analysts only help traders
        of the same side. When a trader changes sides, their shares stay behind: your firm keeps
        its shares, and the fund sells its own. A trader may handle {view.traderMoneyMult} times as
        much money here as for your firm, because investors carry the losses.
      </p>
      {!view.hasTrader && (
        <p className="mb-3 text-sm text-down">
          Nobody invests the money yet. Without a trader, investors will leave.
        </p>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <People title={view.name} people={view.team} moveTo={FIRM_ID} action="Back to the firm" />
        <People title="Your trading firm" people={view.others} moveTo={FUND_ID} action="Move to the fund" />
      </div>
    </Section>
  )
}

interface PeopleProps {
  title: string
  people: readonly FundPersonView[]
  moveTo: string
  action: string
}

function People({ title, people, moveTo, action }: PeopleProps) {
  return (
    <div>
      <h3 className="mb-2 text-xs text-muted">{title}</h3>
      {people.length === 0 && <p className="text-sm text-muted">Nobody.</p>}
      {people.length > 0 && (
        <ul className="divide-y divide-line rounded border border-line bg-panel text-sm">
          {people.map((person) => (
            <li key={person.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 grow">
                <div className="font-semibold">{person.name}</div>
                <div className="text-xs text-muted tabular-nums">
                  {person.title}
                  {!person.isWorking && ', resting'}
                  {person.isTrader && `, ${formatMoney(person.invested)} invested`}
                </div>
              </div>
              <ConfirmButton
                label={`${person.name}: ${action}`}
                onConfirm={() => gameStore.dispatch((s) => moveStaff(s, person.id, moveTo))}
                className={BUTTON}
              >
                {action}
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Mood({ view: { mood } }: { view: FundView }) {
  return (
    <Section title="What investors think">
      <div className={PANEL}>
        <p className="mb-3 max-w-prose text-xs text-muted">
          How much money each reason brings or drives away with each report, as a part of the fund.
          Nobody joins while the fund has more money than its traders can handle.
        </p>
        {mood ? (
          <dl className="flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
            {mood.parts.map((part) => (
              <Fact key={part.id} label={part.label}><Signed value={part.mood} /></Fact>
            ))}
            <Fact label="Together, last report"><Signed value={mood.flowShare} /></Fact>
          </dl>
        ) : (
          <p className="text-xs text-muted">They wait for the first report.</p>
        )}
      </div>
    </Section>
  )
}

const HEAD = 'px-3 py-2 text-right font-normal'
const CELL = 'px-3 py-2 text-right'

function Reports({ reports }: { reports: readonly FundReportView[] }) {
  return (
    <Section title="Reports to investors">
      <div className="overflow-auto rounded border border-line bg-panel">
        <table className="w-full min-w-[560px] text-xs tabular-nums">
          <thead className="text-muted">
            <tr>
              <th scope="col" className="px-3 py-2 text-left font-normal">When</th>
              <th scope="col" className={HEAD}>Return after fees</th>
              <th scope="col" className={HEAD}>Index fund</th>
              <th scope="col" className={HEAD}>Your fees</th>
              <th scope="col" className={HEAD}>New money</th>
              <th scope="col" className={HEAD}>Money leaving</th>
            </tr>
          </thead>
          <tbody>
            {reports.map((report) => (
              <tr key={report.key} className="border-t border-line">
                <td className="px-3 py-2">{formatAgo(report.daysAgo)}</td>
                <td className={CELL}><Signed value={report.gain} /></td>
                <td className={CELL}><Signed value={report.marketGain} /></td>
                <td className={CELL}>{formatMoney(report.fees)}</td>
                <td className={CELL}>{formatMoney(report.joined)}</td>
                <td className={CELL}>{formatMoney(report.left)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  )
}
