import { useEffect, useId, useState } from 'react'
import { assignStaff, fireStaff, toggleStaffRest } from '../engine/actions'
import { ASSIGNMENT_OPTIONS, type StaffStatus, type StaffView } from '../engine/selectors'
import { gameStore } from '../engine/store'
import type { AssignmentScope } from '../types/game'
import { formatMoney, formatSigned } from './format'
import { Meter } from './Meter'
import { SkillBars } from './SkillBars'
import { Sprite } from './Sprite'

const STATUS: Readonly<Record<StaffStatus, { text: string; className: string }>> = {
  working: { text: 'Working', className: 'text-up' },
  resting: { text: 'Resting', className: 'text-muted' },
  burnedOut: { text: 'Burned out, recovering', className: 'text-down' },
}

const SCOPES: readonly { scope: AssignmentScope; label: string }[] = [
  { scope: 'macro', label: 'Macro' },
  { scope: 'sector', label: 'Sector' },
  { scope: 'ticker', label: 'Ticker' },
]

const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised'

export function StaffCard({ member }: { member: StaffView }) {
  const status = STATUS[member.status]
  return (
    <li className="flex flex-col gap-4 rounded border border-line bg-panel p-4 text-sm">
      <div className="flex items-start gap-3">
        <Sprite id={member.spriteId} state={member.spriteState} size={56} />
        <div className="min-w-0 grow">
          <h3 className="font-semibold">{member.name}</h3>
          <div className="text-xs text-muted">
            {member.title}, level {member.level}
          </div>
          <div className={`text-xs ${status.className}`}>{status.text}</div>
        </div>
        <div className="flex shrink-0 gap-2">
          <RestToggle member={member} />
          <FireButton member={member} />
        </div>
      </div>

      <AssignmentSelect member={member} />
      <Results member={member} />

      <div className="flex flex-col gap-1.5">
        <Meter
          label="XP"
          share={member.xpShare ?? 1}
          text={member.xpShare === null ? 'Max' : undefined}
        />
        <Meter label="Morale" share={member.morale} tone="up" />
        <Meter label="Burnout" share={member.burnout} tone={member.burnoutWarning ? 'down' : 'muted'} />
      </div>
      <SkillBars skills={member.skills} />
    </li>
  )
}

function RestToggle({ member }: { member: StaffView }) {
  const burnedOut = member.status === 'burnedOut'
  const resting = member.status !== 'working'
  return (
    <button
      type="button"
      role="switch"
      aria-checked={resting}
      aria-label={`Rest ${member.name}`}
      disabled={burnedOut}
      title={burnedOut ? 'Returns to work once recovered' : undefined}
      onClick={() => gameStore.dispatch((s) => toggleStaffRest(s, member.id))}
      className={`${BUTTON} disabled:opacity-50 ${resting ? 'border-amber text-amber' : ''}`}
    >
      {resting ? 'Rest: on' : 'Rest: off'}
    </button>
  )
}

/** Needs a second click within four seconds. */
function FireButton({ member }: { member: StaffView }) {
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])

  return (
    <button
      type="button"
      aria-label={armed ? `Confirm firing ${member.name}` : `Fire ${member.name}`}
      onClick={() =>
        armed ? gameStore.dispatch((s) => fireStaff(s, member.id)) : setArmed(true)
      }
      className={armed ? `${BUTTON} border-down text-down` : BUTTON}
    >
      {armed ? 'Sure?' : 'Fire'}
    </button>
  )
}

function AssignmentSelect({ member }: { member: StaffView }) {
  const id = useId()
  const assign = (key: string) => {
    const option = ASSIGNMENT_OPTIONS.find((o) => o.key === key)
    if (option) gameStore.dispatch((s) => assignStaff(s, member.id, option.assignment))
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <label htmlFor={id} className="w-28 shrink-0 text-muted">Assignment</label>
      <select
        id={id}
        value={member.assignmentKey}
        onChange={(event) => assign(event.target.value)}
        className="rounded border border-line bg-raised px-2 py-1.5"
      >
        {SCOPES.map(({ scope, label }) => (
          <optgroup key={scope} label={label}>
            {ASSIGNMENT_OPTIONS.filter((o) => o.assignment.scope === scope).map((option) => (
              <option key={option.key} value={option.key}>{option.label}</option>
            ))}
          </optgroup>
        ))}
      </select>
      {member.book && (
        <span className="text-muted tabular-nums" title="Value of your holdings this trader works, and the most they can handle">
          Works {formatMoney(member.book.value)} of {formatMoney(member.book.limit)}
        </span>
      )}
    </div>
  )
}

function Results({ member }: { member: StaffView }) {
  const perMinute = formatSigned(member.alphaPerMinute, formatMoney)
  const netAlpha = formatSigned(member.netAlpha, formatMoney)
  const contribution = formatSigned(member.contribution, formatMoney)
  return (
    <table className="w-full text-xs tabular-nums">
      <thead className="text-muted">
        <tr>
          <th scope="col" className="py-1 text-left font-normal">Results</th>
          <th scope="col" className="py-1 text-right font-normal">Per minute</th>
          <th scope="col" className="py-1 text-right font-normal">Total</th>
        </tr>
      </thead>
      <tbody>
        <tr className="border-t border-line">
          <th scope="row" className="py-1 text-left font-normal">
            {member.role === 'trader' ? 'Net alpha' : 'Alpha added to traders'}
          </th>
          <td className={`py-1 text-right ${perMinute.className}`}>{perMinute.text}</td>
          <td className={`py-1 text-right ${netAlpha.className}`}>{netAlpha.text}</td>
        </tr>
        {member.role === 'trader' && (
          <tr className="border-t border-line text-muted">
            <th scope="row" className="py-1 text-left font-normal">Trading fees and slippage, included above</th>
            <td />
            <td className="py-1 text-right">{formatMoney(member.tradingCosts)}</td>
          </tr>
        )}
        <tr className="border-t border-line">
          <th scope="row" className="py-1 text-left font-normal">Salary</th>
          <td className="py-1 text-right">{formatMoney(member.salaryPerMinute)}</td>
          <td className="py-1 text-right">{formatMoney(member.salaryTotal)}</td>
        </tr>
        <tr className="border-t border-line font-semibold">
          <th scope="row" className="py-1 text-left">After salary</th>
          <td />
          <td className={`py-1 text-right ${contribution.className}`}>{contribution.text}</td>
        </tr>
      </tbody>
    </table>
  )
}
