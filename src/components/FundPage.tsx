import { useId, useState } from 'react'
import { SaveFor } from './SaveFor'
import { USUAL_FUND_NAME } from '../data/config'
import { closeFund, moveStaff, openFund } from '../engine/actions'
import { FIRM_ID, FUND_ID } from '../engine/accounts'
import {
  getFundOfferView,
  getFundView,
  type FundOfferView,
  type FundPersonView,
  type FundView,
} from '../engine/fundView'
import { yearlyToGrowth } from '../engine/realTime'
import { gameStore } from '../engine/store'
import type { GameState } from '../types/game'
import { ConfirmButton } from './ConfirmButton'
import { Explain } from './Explain'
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
import { Section } from './Section'
import { TabStrip } from './TabStrip'
import { Term } from './Term'

const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised'
const MAIN_BUTTON =
  'rounded border border-amber px-3 py-1.5 text-xs text-amber tabular-nums hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'
const PANEL = 'rounded border border-line bg-panel p-4 text-sm'

/** The player's hedge fund, or the way to open one. */
export function FundPage({ state }: { state: GameState }) {
  const view = getFundView(state)
  return view ? <Fund view={view} /> : <Opening offer={getFundOfferView(state)} />
}

function Signed({ value }: { value: number }) {
  const { text, className } = formatSigned(value, (abs) => formatPercent(abs, 1))
  return <span className={className}>{text}</span>
}

// Opening ---------------------------------------------------------------------

function Opening({ offer }: { offer: FundOfferView }) {
  const [name, setName] = useState(USUAL_FUND_NAME)
  const id = useId()
  return (
    <Section title="Open your own hedge fund" help="fund">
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
              <SaveFor world="firm" kind="fund" args={[]} label="the licence" />
            </div>
          </>
        ) : (
          <p className="mt-4 tabular-nums">
            Nobody trusts a small firm with their money. Come back when yours is worth{' '}
            {formatWholeMoney(offer.minFirmWorth)}.
          </p>
        )}
      </div>
    </Section>
  )
}

// Running ---------------------------------------------------------------------

const PARTS = [
  { id: 'team', label: 'Who works for it', render: Team },
  { id: 'mood', label: 'What investors think', render: Mood },
  { id: 'reports', label: 'Reports to investors', render: Reports },
] as const

function Fund({ view }: { view: FundView }) {
  const [partId, setPartId] = useState<string>(PARTS[0].id)
  const { render: Part } = PARTS.find(({ id }) => id === partId) ?? PARTS[0]
  return (
    <div className="flex flex-col gap-4">
      <Section title={view.name}>
        <div className={PANEL}>
          <dl className="flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
            <Fact label="Money of investors">{formatMoney(view.worth)}</Fact>
            <Fact label="Not invested">{formatMoney(view.cash)}</Fact>
            <Fact label="Its traders can handle" help="budget">{formatMoney(view.capacity)}</Fact>
            <Fact label="Return since opening"><Signed value={view.totalReturn} /></Fact>
            <Fact label="Since the last report, before fees"><Signed value={view.quarterReturn} /></Fact>
            <Fact label="Next report">
              In {formatDays(view.daysToReport)}
            </Fact>
            <Fact label="Fees your firm earned" help="fund">{formatMoney(view.feesPaid)}</Fact>
          </dl>
          {view.owed > 0 && (
            <p className="mt-3 text-xs tabular-nums">
              The fund still has to pay out {formatMoney(view.owed)}. Traders sell until there is
              enough cash.
            </p>
          )}
          <ConfirmButton
            label={`Close ${view.name}`}
            onConfirm={() => gameStore.dispatch(closeFund)}
            className={`${BUTTON} mt-3`}
          >
            Close the fund
          </ConfirmButton>
        </div>
      </Section>

      <TabStrip label={view.name} look="part" tabs={PARTS} open={partId} onOpen={setPartId} />
      <Part view={view} />
    </div>
  )
}

function Team({ view }: { view: FundView }) {
  return (
    <div>
      <Explain id="fund-team">
        The fund pays the wages of its people, which lowers its return. Analysts only help traders
        of the same side. When a trader changes sides, their shares stay behind: your firm keeps
        its shares, and the fund sells its own. A trader may handle {view.traderMoneyMult} times as
        much money here as for your firm, because investors carry the losses.
      </Explain>
      {!view.hasTrader && (
        <p className="mb-3 text-sm text-down">
          Nobody invests the money yet. Without a trader, investors will leave.
        </p>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <People title={view.name} people={view.team} moveTo={FIRM_ID} action="Back to the firm" />
        <People title="Your trading firm" people={view.others} moveTo={FUND_ID} action="Move to the fund" />
      </div>
    </div>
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
      <div className={PANEL}>
        <p className="mb-3 max-w-prose text-xs text-muted">
          How much money each <Term id="investors">reason</Term> brings or drives away with each report, as a part of the fund.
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
  )
}

const HEAD = 'px-3 py-2 text-right font-normal'
const CELL = 'px-3 py-2 text-right'

function Reports({ view: { reports } }: { view: FundView }) {
  if (reports.length === 0) return <p className="text-sm text-muted">None yet.</p>
  return (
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
  )
}
