import { addAutomationRule, addRulePreset } from '../engine/actions'
import {
  getAutomationTabView,
  getRegimeView,
  PRESET_OPTIONS,
  TEMPLATE_OPTIONS,
  type AutomationTabView,
  type ExecutionView,
} from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import { Explain } from './Explain'
import { formatAgo, formatDays, formatMoney, formatShares } from './format'
import { RegimeBar } from './RegimeBar'
import { RuleCard } from './RuleCard'
import { RuleSteward } from './RuleSteward'
import type { Navigation } from './screens'
import { TabPages } from './TabPages'
import { Term } from './Term'

const ADD_BUTTON =
  'shrink-0 rounded border border-amber px-3 py-1.5 text-xs text-amber hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'

interface AutomationTabProps {
  snapshot: GameSnapshot
  navigation: Navigation
}

export function AutomationTab({ snapshot, navigation }: AutomationTabProps) {
  const view = getAutomationTabView(snapshot.state)
  return (
    <TabPages
      tabId="automation"
      snapshot={snapshot}
      navigation={navigation}
      aside={<p className="text-xs text-muted tabular-nums">{view.rules.length} of {view.maxRules} rules</p>}
      pages={{
        rules: () => (
          <>
            <RegimeBar regime={getRegimeView(snapshot.state)} />
            {view.steward && <RuleSteward steward={view.steward} />}
            <RuleStack view={view} />
          </>
        ),
        add: () => <AddRule view={view} />,
        log: () => <Executions executions={view.executions} />,
      }}
    />
  )
}

function RuleStack({ view }: { view: AutomationTabView }) {
  return (
    <section aria-label="Rules">
      <Explain id="rules">
        Rules are checked every {formatDays(view.checkIntervalDays)} from the top down, so the first
        rule gets the cash first. A rule that sells
        checks each trade in its reach and closes all that meet it. Each asset is traded by one rule per check.
      </Explain>
      {view.dividendCash !== null && (
        <p className="mb-3 text-xs text-muted tabular-nums">
          Dividend cash waiting for a sweep: {formatMoney(view.dividendCash)}.
        </p>
      )}
      {view.rules.length > 0 ? (
        <ol className="flex flex-col gap-3">
          {view.rules.map((rule) => (
            <RuleCard key={rule.id} rule={rule} targetOptions={view.targetOptions[rule.actionType]} />
          ))}
        </ol>
      ) : (
        <p className="max-w-prose text-sm text-muted">
          No rules yet. Pick one under “Add a rule”, set it up, then switch it on. Rules pay the same fees
          and slippage as you do.
        </p>
      )}
    </section>
  )
}

function AddRule({ view: { rules, maxRules } }: { view: AutomationTabView }) {
  const isFull = rules.length >= maxRules
  return (
    <section aria-labelledby="add-heading">
      <h2 className="mb-2 text-sm font-semibold"><Term id="rulePresets">Ready-made sets</Term></h2>
      <ul className="mb-5 grid gap-3 lg:grid-cols-2">
        {PRESET_OPTIONS.map(({ id, name, description, rules: parts }) => (
          <li key={id} className="flex items-center gap-3 rounded border border-line bg-panel px-4 py-3">
            <div className="min-w-0 grow">
              <div className="text-sm">{name}</div>
              <div className="text-xs text-muted">{description} Adds: {parts.join(', ')}.</div>
            </div>
            <button
              type="button"
              disabled={rules.length + parts.length > maxRules}
              aria-label={`Add set: ${name}`}
              onClick={() => gameStore.dispatch((s) => addRulePreset(s, id))}
              className={ADD_BUTTON}
            >
              Add
            </button>
          </li>
        ))}
      </ul>
      <h2 id="add-heading" className="mb-2 text-sm font-semibold"><Term id="automation">Add a rule</Term></h2>
      <ul className="grid gap-3 lg:grid-cols-2">
        {TEMPLATE_OPTIONS.map((template) => (
          <li key={template.id} className="flex items-center gap-3 rounded border border-line bg-panel px-4 py-3">
            <div className="min-w-0 grow">
              <div className="text-sm">{template.name}</div>
              <div className="text-xs text-muted">{template.description}</div>
            </div>
            <button
              type="button"
              disabled={isFull}
              aria-label={`Add rule: ${template.name}`}
              onClick={() => gameStore.dispatch((s) => addAutomationRule(s, template.id))}
              className={ADD_BUTTON}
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
    <section aria-label="What the rules did">
      {executions.length > 0 ? (
        <ol className="divide-y divide-line rounded border border-line bg-panel text-xs tabular-nums">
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
  const { ruleName, actionType, ticker, shares, total, costs, early, traderName, daysAgo, helped } = execution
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
          {helped !== null && <span className={helped ? 'text-up' : 'text-down'}>{helped ? '▲ helped' : '▼ hurt'}, </span>}
          costs {formatMoney(costs)}, {formatAgo(daysAgo)}
        </span>
      </div>
    </li>
  )
}
