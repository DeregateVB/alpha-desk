import { useId, type ReactNode } from 'react'
import {
  deleteAutomationRule,
  reorderAutomationRule,
  setRuleMainOnly,
  toggleAutomationRule,
  updateAutomationRule,
  updateAutomationRuleThreshold,
} from '../engine/actions'
import {
  daysToTicks,
  findAssetOption,
  REGIME_OPTIONS,
  type RuleStatus,
  type RuleView,
  type RuleTargetGroups,
} from '../engine/selectors'
import { gameStore } from '../engine/store'
import type { RuleActionType, RuleSettings, RuleSizingMode } from '../types/game'
import { AssetOptions } from './AssetOptions'
import { ConfirmButton } from './ConfirmButton'
import { formatDays, formatUnit } from './format'
import { hint } from './hints'
import { NumberField } from './NumberField'
import { RuleCare } from './RuleCare'
import { RuleResult } from './RuleResult'
import { RuleOwner } from './RuleSteward'
import { Term } from './Term'

const BUTTON =
  'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised disabled:opacity-35 disabled:hover:bg-transparent'

const ACTION_LABELS: Readonly<Record<RuleActionType, string>> = { buy: 'Buy', sell: 'Sell' }

interface RuleCardProps {
  rule: RuleView
  targetOptions: RuleTargetGroups
}

export function RuleCard({ rule, targetOptions }: RuleCardProps) {
  const change = (changes: Partial<Omit<RuleSettings, 'triggerType'>>) =>
    gameStore.dispatch((s) => updateAutomationRule(s, rule.id, changes))
  const setTarget = (key: string) => {
    const target = findAssetOption(targetOptions, key)?.assignment
    if (target) change({ target })
  }

  return (
    <li className="flex gap-3 rounded border border-line bg-panel p-4 text-sm">
      <PriorityControls rule={rule} />
      <div className="flex min-w-0 grow flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h3 className={`font-semibold ${rule.enabled ? '' : 'text-muted'}`}>{rule.name}</h3>
          <StatusBadge status={rule.status} />
          <RuleOwner rule={rule} />
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={rule.enabled}
              aria-label={`Run rule ${rule.priority}, ${rule.name}`}
              onClick={() => gameStore.dispatch((s) => toggleAutomationRule(s, rule.id))}
              className={`${BUTTON} w-12 ${rule.enabled ? 'border-amber text-amber' : 'text-muted'}`}
            >
              {rule.enabled ? 'On' : 'Off'}
            </button>
            <ConfirmButton
              label={`Delete rule ${rule.priority}, ${rule.name}`}
              onConfirm={() => gameStore.dispatch((s) => deleteAutomationRule(s, rule.id))}
              className={BUTTON}
            >
              Delete
            </ConfirmButton>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-x-3 gap-y-3">
          {rule.regimeId !== null && (
            <SelectField label="When" value={rule.regimeId} onChange={(regimeId) => change({ regimeId })}>
              {REGIME_OPTIONS.map(({ id, name }) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </SelectField>
          )}
          <NumberField
            field={rule.threshold}
            onCommit={(value) =>
              gameStore.dispatch((s) => updateAutomationRuleThreshold(s, rule.id, value))
            }
          />
          <SelectField
            label="Action"
            value={rule.actionType}
            disabled={rule.actions.length === 1}
            onChange={(value) => change({ actionType: value as RuleActionType })}
          >
            {rule.actions.map((action) => (
              <option key={action} value={action}>{ACTION_LABELS[action]}</option>
            ))}
          </SelectField>
          <SelectField label="Applies to" value={rule.targetKey} onChange={setTarget}>
            {/* A trader who left stays the target until the player picks something else. */}
            {!findAssetOption(targetOptions, rule.targetKey) && (
              <option value={rule.targetKey}>Somebody who left</option>
            )}
            <AssetOptions groups={targetOptions} />
          </SelectField>
          <SelectField
            label="Size in"
            value={rule.sizingMode}
            disabled={rule.sizingOptions.length === 1}
            onChange={(value) => change({ sizingMode: value as RuleSizingMode })}
          >
            {rule.sizingOptions.map(({ mode, label }) => (
              <option key={mode} value={mode}>{label}</option>
            ))}
          </SelectField>
          {rule.size && <NumberField field={rule.size} onCommit={(size) => change({ size })} />}
          <NumberField
            field={rule.cooldown}
            onCommit={(days) => change({ cooldownTicks: daysToTicks(days) })}
          />
        </div>
        {rule.teams && <MainOnly rule={rule} teams={rule.teams} />}
        <RuleCare rule={rule} />
        <RuleResult rule={rule} />
      </div>
    </li>
  )
}

/** Whether chiefs may use the rule for their teams, and who does. */
function MainOnly({ rule, teams: { isMainOnly, names } }: { rule: RuleView; teams: NonNullable<RuleView['teams']> }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
      <label className="flex cursor-pointer items-center gap-2 py-1">
        <input
          type="checkbox"
          checked={isMainOnly}
          onChange={() => gameStore.dispatch((s) => setRuleMainOnly(s, rule.id, !isMainOnly))}
          className="size-4 accent-amber"
        />
        <span>Main team only</span>
      </label>
      <span className="text-muted">
        <Term id="teamRules">{isMainOnly ? 'Chiefs leave it alone' : names.length > 0 ? `Also used by ${names.join(', ')}` : 'No chief uses it now'}</Term>
      </span>
    </div>
  )
}

function PriorityControls({ rule }: { rule: RuleView }) {
  const move = (direction: 'up' | 'down') =>
    gameStore.dispatch((s) => reorderAutomationRule(s, rule.id, direction))
  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <button
        type="button"
        aria-label={`Move ${rule.name} up`}
        disabled={rule.isFirst}
        onClick={() => move('up')}
        className={`${BUTTON} px-2`}
      >
        ▲
      </button>
      <span className="font-semibold tabular-nums" {...hint('Priority. 1 runs first.')}>
        {rule.priority}
      </span>
      <button
        type="button"
        aria-label={`Move ${rule.name} down`}
        disabled={rule.isLast}
        onClick={() => move('down')}
        className={`${BUTTON} px-2`}
      >
        ▼
      </button>
    </div>
  )
}

const STATUS_CLASS: Readonly<Record<RuleStatus['kind'], string>> = {
  off: 'border-line text-muted',
  watching: 'border-line text-text',
  cooldown: 'border-amber text-amber',
  done: 'border-line text-muted',
  blocked: 'border-down text-down',
  ready: 'border-up text-up',
}

function getStatusText(status: RuleStatus): string {
  switch (status.kind) {
    case 'off':
      return 'Not running'
    case 'watching':
      return status.reading === null
        ? 'Watching'
        : `Watching, now ${formatUnit(status.reading, status.unit)}`
    case 'cooldown':
      return `Cooldown, ${formatDays(status.days)} left`
    case 'done':
      return 'Done for this regime'
    case 'blocked':
      return status.reason
    case 'ready':
      return 'Trades at the next check'
  }
}

function StatusBadge({ status }: { status: RuleStatus }) {
  return (
    <span className={`rounded border px-2 py-0.5 text-xs tabular-nums ${STATUS_CLASS[status.kind]}`}>
      {getStatusText(status)}
    </span>
  )
}

interface SelectFieldProps {
  label: string
  value: string
  disabled?: boolean
  onChange: (value: string) => void
  children: ReactNode
}

function SelectField({ label, value, disabled = false, onChange, children }: SelectFieldProps) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs text-muted">{label}</label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="h-8 rounded border border-line bg-raised px-2 text-xs disabled:appearance-none disabled:border-transparent disabled:px-0 disabled:bg-transparent disabled:opacity-100"
      >
        {children}
      </select>
    </div>
  )
}
