import type { ReactNode } from 'react'
import type { StaffView } from '../engine/selectors'
import type { CallView, ReportTone, ReportView } from '../engine/staffReportView'
import { Fact } from './Fact'
import { formatAgo, formatMinuteRate, formatPercent, formatSigned, formatWholeMoney, PER } from './format'
import { Term } from './Term'

const TONES: Readonly<Record<ReportTone, string>> = {
  up: 'text-up',
  down: 'text-down',
  warn: 'text-amber',
  muted: 'text-muted',
}

/** Whether somebody is worth it, in one line that opens the report. */
export function Verdict({ report: { verdict }, onOpen }: { report: ReportView; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className={`rounded text-left text-xs hover:underline ${TONES[verdict.tone]}`}>
      {verdict.text} <span aria-hidden="true">›</span>
    </button>
  )
}

/** What somebody brings and costs, how often they are right, and all their totals. */
export function ReportCard({ member }: { member: StaffView }) {
  const { report } = member
  return (
    <div className="@container text-xs">
      <div className="grid items-start gap-x-8 gap-y-4 @3xl:grid-cols-2">
        {report && <Report report={report} />}
        <Results member={member} />
      </div>
    </div>
  )
}

function Report({ report }: { report: ReportView }) {
  const { verdict, reason, lately, hits, best, worst, facts } = report
  return (
    <div className="flex flex-col gap-3">
      <div>
        <h4 className={`text-sm font-semibold ${TONES[verdict.tone]}`}>
          <Term id="reportCard">{verdict.text}</Term>
        </h4>
        {reason && <p className="text-muted">{reason}</p>}
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 tabular-nums">
        {lately && (
          <>
            <Fact label={`Brings lately ${PER}`}>
              <Signed value={lately.brought} format={formatMinuteRate} />
            </Fact>
            {lately.dividends > 0 && (
              <Fact label={`Of it dividends ${PER}`}>{formatMinuteRate(lately.dividends)}</Fact>
            )}
            <Fact label={`Costs lately ${PER}`}>{formatMinuteRate(lately.paid)}</Fact>
          </>
        )}
        {best && <Fact label="Best result"><Call call={best} /></Fact>}
        {worst && <Fact label="Worst result"><Call call={worst} /></Fact>}
        {facts.map(({ label, value }) => <Fact key={label} label={label}>{value}</Fact>)}
      </dl>
      {hits && (
        <p className="tabular-nums">
          {hits.label}: <span className="font-semibold">{hits.right} of {hits.total}</span>{' '}
          <span className="text-muted">({formatPercent(hits.right / hits.total, 0)})</span>
        </p>
      )}
    </div>
  )
}

function Signed({ value, format }: { value: number; format: (value: number) => string }) {
  const { text, className } = formatSigned(value, format)
  return <span className={className}>{text}</span>
}

function Call({ call: { ticker, money, daysAgo } }: { call: CallView }) {
  return (
    <>
      <Signed value={money} format={formatWholeMoney} />{' '}
      <span className="font-normal text-muted">{ticker}, {formatAgo(daysAgo)}</span>
    </>
  )
}

function Results({ member }: { member: StaffView }) {
  const { desk, report } = member
  const isPost = !member.focus
  const total = report?.total ?? null
  return (
    <table className="w-full tabular-nums">
      <thead className="text-muted">
        <tr>
          <th scope="col" className="py-1 text-left font-normal">Since you hired them</th>
          <th scope="col" className="py-1 text-right font-normal">Total</th>
        </tr>
      </thead>
      <tbody>
        {!isPost && (
          <Line label={desk ? 'Closed trades' : 'Part in closed trades'}>
            <Signed value={member.netAlpha} format={formatWholeMoney} />
          </Line>
        )}
        {isPost && total && (
          <Line label={total.label}><Signed value={total.brought} format={formatWholeMoney} /></Line>
        )}
        {desk && <Line label="Open trades"><Signed value={desk.openResult} format={formatWholeMoney} /></Line>}
        {desk && (
          <Line label={<><Term id="tradingCosts">Fees, slippage and clumsy orders</Term>, included above</>} isQuiet>
            {formatWholeMoney(member.tradingCosts)}
          </Line>
        )}
        {desk && desk.dividends > 0 && (
          <Line label="Dividends earned so far"><Signed value={desk.dividends} format={formatWholeMoney} /></Line>
        )}
        {desk && total && total.other !== 0 && (
          <Line label="Delivery contracts and other work"><Signed value={total.other} format={formatWholeMoney} /></Line>
        )}
        <Line label={`Salary, now ${formatMinuteRate(member.salaryPerMinute)} ${PER}`}>{formatWholeMoney(member.salaryTotal)}</Line>
        {(!isPost || total) && (
          <Line label="After salary" isTotal><Signed value={member.contribution} format={formatWholeMoney} /></Line>
        )}
      </tbody>
    </table>
  )
}

interface LineProps {
  label: ReactNode
  isQuiet?: boolean
  isTotal?: boolean
  children: ReactNode
}

function Line({ label, isQuiet = false, isTotal = false, children }: LineProps) {
  return (
    <tr className={`border-t border-line ${isQuiet ? 'text-muted' : ''} ${isTotal ? 'font-semibold' : ''}`}>
      <th scope="row" className={`py-1 text-left ${isTotal ? '' : 'font-normal'}`}>{label}</th>
      <td className="py-1 pl-3 text-right whitespace-nowrap">{children}</td>
    </tr>
  )
}
