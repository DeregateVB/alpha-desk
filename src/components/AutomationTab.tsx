import { addAutomationRule } from '../engine/actions'
import {
  getAutomationTabView,
  getRegimeView,
  TEMPLATE_OPTIONS,
  type AutomationTabView,
  type ExecutionView,
} from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import { CashReserve } from './CashReserve'
import { formatAgo, formatDays, formatMoney, formatShares } from './format'
import { RegimeBar } from './RegimeBar'
import { RuleCard } from './RuleCard'
import { Term } from './Term'

export function AutomationTab({ snapshot }: { snapshot: GameSnapshot }) {
  const view = getAutomationTabView(snapshot.state)
  return (
    <div>
      <RegimeBar regime={getRegimeView(snapshot.state)} />
      <div className="grid items-start gap-x-4 gap-y-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <RuleStack view={view} error={snapshot.error} />
        <div className="flex flex-col gap-8">
          <AddRule isFull={view.rules.length >= view.maxRules} />
          <Executions executions={view.executions} />
        </div>
      </div>
    </div>
  )
}

function RuleStack({ view, error }: { view: AutomationTabView; error: string | null }) {
  return (
    <section aria-labelledby="rules-heading">
      <h2 id="rules-heading" className="mb-2 text-sm font-semibold">
        Rules ({view.rules.length} of {view.maxRules})
      </h2>
      <p className="max-w-prose text-xs text-muted tabular-nums">
        Rules are checked every {formatDays(view.checkIntervalDays)} from the top down, so the first
        rule gets the cash first. A rule that sells
        checks each trade in its reach and closes all that meet it. Each asset is traded by one rule per check.
        {view.dividendCash !== null &&
          ` Dividend cash waiting for a sweep: ${formatMoney(view.dividendCash)}.`}
      </p>
      <div className="mt-3"><CashReserve view={view.reserve} /></div>
      <p role="alert" className="my-2 min-h-5 text-sm text-down">{error}</p>
      {view.rules.length > 0 ? (
        <ol className="flex flex-col gap-3">
          {view.rules.map((rule) => (
            <RuleCard key={rule.id} rule={rule} targetOptions={view.targetOptions[rule.actionType]} />
          ))}
        </ol>
      ) : (
        <p className="max-w-prose text-sm text-muted">
          No rules yet. Add one from the list, set it up, then switch it on. Rules pay the same fees
          and slippage as you do.
        </p>
      )}
    </section>
  )
}

function AddRule({ isFull }: { isFull: boolean }) {
  return (
    <section aria-labelledby="add-heading">
      <h2 id="add-heading" className="mb-2 text-sm font-semibold"><Term id="automation">Add a rule</Term></h2>
      <ul className="divide-y divide-line rounded border border-line bg-panel">
        {TEMPLATE_OPTIONS.map((template) => (
          <li key={template.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 grow">
              <div className="text-sm">{template.name}</div>
              <div className="text-xs text-muted">{template.description}</div>
            </div>
            <button
              type="button"
              disabled={isFull}
              aria-label={`Add rule: ${template.name}`}
              onClick={() => gameStore.dispatch((s) => addAutomationRule(s, template.id))}
              className="shrink-0 rounded border border-amber px-3 py-1.5 text-xs text-amber hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent"
            >
              Add
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Executions({ executions }: { executions: readonly ExecutionView[] }) {
  return (
    <section aria-labelledby="executions-heading">
      <h2 id="executions-heading" className="mb-2 text-sm font-semibold">Recent executions</h2>
      {executions.length > 0 ? (
        <ol className="max-h-96 divide-y divide-line overflow-y-auto rounded border border-line bg-panel text-xs tabular-nums">
          {executions.map((execution) => (
            <Execution key={execution.key} execution={execution} />
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted">Rules have not traded yet.</p>
      )}
    </section>
  )
}

function Execution({ execution }: { execution: ExecutionView }) {
  const { ruleName, actionType, ticker, shares, total, costs, early, traderName, daysAgo } = execution
  return (
    <li className="px-4 py-2">
      <div className="flex justify-between gap-3">
        <span>
          {actionType === 'buy' ? 'Bought' : 'Sold'} {formatShares(shares)} {ticker}
        </span>
        <span>{formatMoney(total)}</span>
      </div>
      <div className="flex justify-between gap-3 text-muted">
        <span>
          {ruleName}
          {traderName && `, a trade of ${traderName}`}
          {early && ', ahead of the shift'}
        </span>
        <span className="shrink-0">
          costs {formatMoney(costs)}, {formatAgo(daysAgo)}
        </span>
      </div>
    </li>
  )
}
