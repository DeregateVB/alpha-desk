import { useId } from 'react'
import {
  fireStaff,
  learnSkill,
  resetSkillBranch,
  setRoleSkillPlan,
  setSkillPlan,
  setStudent,
  setTraderBudget,
  setTraderStretch,
  suggestFocus,
  toggleItem,
  toggleStaffRest,
} from '../engine/actions'
import {
  findAssetOption,
  type AssetOptionGroup,
  type FocusView,
  type StaffStatus,
  type StaffView,
  type TraderDeskView,
} from '../engine/selectors'
import { getStatsView } from '../engine/stats'
import type { LookView } from '../engine/looks'
import { gameStore } from '../engine/store'
import { getTopic } from '../help'
import { AssetOptions } from './AssetOptions'
import { ConfirmButton } from './ConfirmButton'
import { Teamwork } from './Contributions'
import { formatDays, formatMinuteRate, formatAbout, formatMoney, formatPercent, formatSigned } from './format'
import { hint } from './hints'
import { Growth } from './Growth'
import { Meter } from './Meter'
import { NumberField } from './NumberField'
import { PersonalItems } from './PersonalItems'
import { Potential } from './Potential'
import { SkillBars } from './SkillBars'
import { SkillTree } from './SkillTree'
import { Sprite } from './Sprite'
import { StatsButton } from './StatsWindow'
import { Term } from './Term'
import { TradeStory } from './TradeStory'
import { Traits } from './Traits'

const STATUS: Readonly<Record<StaffStatus, { text: string; className: string }>> = {
  working: { text: 'Working', className: 'text-up' },
  resting: { text: 'Resting', className: 'text-muted' },
  burnedOut: { text: 'Burned out, recovering', className: 'text-down' },
}

const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised'

interface StaffCardProps {
  member: StaffView
  /** What a person can be assigned to. */
  options: readonly AssetOptionGroup[]
}

export function StaffCard({ member, options }: StaffCardProps) {
  const status = STATUS[member.status]
  return (
    <li className="flex flex-col gap-4 rounded border border-line bg-panel p-4 text-sm">
      <div className="flex flex-wrap items-start gap-3">
        <Sprite id={member.spriteId} state={member.spriteState} size={56} />
        <div className="min-w-40 flex-1">
          <h3 className="font-semibold">{member.name}</h3>
          <div className="text-xs text-muted">
            <Term id={getTopic(member.role)?.id}>{member.title}</Term>, <Term id="level">level {member.level}</Term>
            {member.employer && `, works for ${member.employer}`}
          </div>
          {member.personalItems.inUse.length > 0 && (
            <div className="text-xs text-amber">{member.personalItems.inUse.join(', ')}</div>
          )}
          <div className={`text-xs ${status.className}`}>{status.text}</div>
          {member.canLearn && <div className="text-xs text-amber">Skill points to spend</div>}
        </div>
        <div className="flex shrink-0 gap-2">
          <StatsButton name={member.name} read={(state, more) => getStatsView(state, member.id, more)} className={BUTTON} />
          <RestToggle member={member} />
          <FireButton member={member} />
        </div>
      </div>

      <Traits traits={member.traits} />

      {member.focus && <Focus member={member} focus={member.focus} options={options} />}
      {member.postReport.length > 0 && (
        <ul className="flex flex-col gap-1 text-xs">
          {member.postReport.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {member.desk && <TraderDesk member={member} desk={member.desk} />}
      <Results member={member} />
      <Teamwork links={member.teamwork} />

      <div className="flex flex-col gap-1.5">
        <Meter
          label="XP"
          help="level"
          share={member.xpShare ?? 1}
          text={member.xpShare === null ? 'Max' : undefined}
        />
        <Meter label="Morale" help="morale" share={member.morale} tone="up" />
        <Meter label="Burnout" help="burnout" share={member.burnout} tone={member.burnoutWarning ? 'down' : 'muted'} />
      </div>
      <Growth
        name={member.name}
        view={member.growth}
        onTeach={(id) => gameStore.dispatch((s) => setStudent(s, member.id, id))}
      />
      <div>
        <SkillBars skills={member.skills} />
        <Potential guess={member.potential} />
      </div>
      <SkillTree
        name={member.name}
        tree={member.skillTree}
        stats={(state, more) => getStatsView(state, member.id, more)}
        onLearn={(id, step) => gameStore.dispatch((s) => learnSkill(s, member.id, id, step))}
        onReset={(id) => gameStore.dispatch((s) => resetSkillBranch(s, member.id, id))}
        onPlan={(plan) => gameStore.dispatch((s) => setSkillPlan(s, member.id, plan))}
        forAll={{
          label: `Use for all ${member.roleName}`,
          onPlan: (plan) => gameStore.dispatch((s) => setRoleSkillPlan(s, member.role, plan)),
        }}
      />
      <PersonalItems
        name={member.name}
        view={member.personalItems}
        onToggle={(id) => gameStore.dispatch((s) => toggleItem(s, member.id, id))}
      />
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
      {...hint(burnedOut ? 'Returns to work once recovered' : undefined)}
      onClick={() => gameStore.dispatch((s) => toggleStaffRest(s, member.id))}
      className={`${BUTTON} disabled:opacity-50 ${resting ? 'border-amber text-amber' : ''}`}
    >
      {resting ? 'Rest: on' : 'Rest: off'}
    </button>
  )
}

function FireButton({ member }: { member: StaffView }) {
  return (
    <ConfirmButton
      label={`Fire ${member.name}`}
      onConfirm={() => gameStore.dispatch((s) => fireStaff(s, member.id))}
      className={BUTTON}
    >
      Fire
    </ConfirmButton>
  )
}

/** What they work on is their choice. The player can only say what they would like. */
function Focus({ member, focus, options }: StaffCardProps & { focus: FocusView }) {
  const id = useId()
  const suggest = (key: string) => {
    const wish = findAssetOption(options, key)?.assignment ?? null
    gameStore.dispatch((s) => suggestFocus(s, member.id, wish))
  }
  return (
    <div className="flex flex-col gap-2 text-xs">
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        <span className="w-28 shrink-0 text-muted"><Term id="assignment">Works on</Term></span>
        <span>
          {focus.label}
          {focus.isOnLoan && <span className="text-muted">, as the client asked</span>}
          {!focus.isOnLoan && focus.reason && focus.days !== null && (
            <span className="text-muted">, for {formatDays(focus.days)}. {focus.reason}.</span>
          )}
        </span>
      </div>
      <Knowledge fields={focus.knows} />
      {!focus.isOnLoan && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <label htmlFor={id} className="w-28 shrink-0 text-muted">You would like</label>
          <select
            id={id}
            value={focus.wishKey ?? ''}
            onChange={(event) => suggest(event.target.value)}
            className="rounded border border-line bg-raised px-2 py-1.5"
          >
            <option value="">Their own choice</option>
            <AssetOptions groups={options} />
          </select>
          {focus.wishKey && (
            <span className="text-muted">They think about it, but may still decide otherwise.</span>
          )}
        </div>
      )}
    </div>
  )
}

/** The industries that someone has got to know by working there. */
function Knowledge({ fields }: { fields: FocusView['knows'] }) {
  if (fields.length === 0) return null
  return (
    <div className="flex gap-x-3">
      <span className="w-28 shrink-0 text-muted"><Term id="knowledge">Knows</Term></span>
      <ul className="flex flex-col gap-1">
        {fields.map(({ field, share, rank, next }) => (
          <li key={field}>
            {field} <span className="tabular-nums">{formatPercent(share, 0)}</span>
            <span className="text-muted">, {rank.charAt(0).toLowerCase() + rank.slice(1)}</span>
            {next && (
              <span className="text-muted">. Next in {formatDays(next.days)}: {next.rank.toLowerCase()}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** How much a trader may invest, and what they have made of it. */
function TraderDesk({ member, desk }: { member: StaffView; desk: TraderDeskView }) {
  return (
    <div className="flex flex-col gap-3 text-xs">
      <p>
        <span className="font-semibold"><Term id="style">{desk.style.name}</Term>.</span>{' '}
        <span className="text-muted">{desk.style.description}</span>
      </p>
      <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
        <NumberField
          field={desk.budget}
          onCommit={(percent) =>
            gameStore.dispatch((s) => setTraderBudget(s, member.id, percent / 100))
          }
        />
        <span className="leading-8 text-muted tabular-nums">
          of <Term id="budget">free cash</Term>, {formatMoney(desk.invested)} of {formatMoney(desk.limit)} invested
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
        <span>
          <Term id="handles">Handles</Term> {formatAbout(desk.handles)} well{' '}
          <span className="text-muted">(more with skill and level)</span>
        </span>
        {(desk.choosesLimit || desk.stretch) && (
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={desk.stretch}
              onChange={(event) => {
                const stretch = event.target.checked
                gameStore.dispatch((s) => setTraderStretch(s, member.id, stretch))
              }}
              className="accent-amber"
            />
            Invest more anyway
            {desk.choosesLimit && `, at ${formatPercent(desk.focus, 0)} of their skill`}
          </label>
        )}
      </div>
      {desk.look && <Look look={desk.look} />}
      {desk.positions.length > 0 ? (
        <ul className="flex flex-wrap gap-2 tabular-nums">
          {desk.positions.map((position) => {
            const result = formatSigned(position.result, formatMoney)
            return (
              <li key={position.assetId} className="rounded border border-line bg-raised px-2 py-1">
                <details>
                  <summary className={position.story ? 'cursor-pointer' : 'list-none'}>
                    <span className="font-semibold">{position.ticker}</span> {formatMoney(position.value)}{' '}
                    <span className={result.className}>{result.text}</span>
                  </summary>
                  {position.story && <TradeStory story={position.story} />}
                </details>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-muted">No open trades.</p>
      )}
    </div>
  )
}

/** So that the player sees that somebody is at work between two trades. */
function Look({ look: { subject, daysLeft } }: { look: LookView }) {
  const left = daysLeft < 1 ? 'any moment' : `in about ${formatDays(Math.ceil(daysLeft))}`
  return (
    <p className="tabular-nums">
      <Term id="look">Thinks about</Term>{' '}
      {subject ? (
        <>
          {subject.action === 'buy' ? 'buying' : 'selling'} <span className="font-semibold">{subject.ticker}</span>
          <span className="text-muted">, decides {left}</span>
        </>
      ) : (
        <span className="text-muted">nothing worth the money, searches again {left}</span>
      )}
    </p>
  )
}

function Results({ member }: { member: StaffView }) {
  const open = member.desk && formatSigned(member.desk.openResult, formatMoney)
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
        {member.focus && <tr className="border-t border-line">
          <th scope="row" className="py-1 text-left font-normal">
            {member.desk ? 'Closed trades' : 'Part in closed trades'}
            {member.desk && member.desk.closedTrades > 0 && (
              <span className="text-muted">
                , {member.desk.goodTrades} of {member.desk.closedTrades} made money
              </span>
            )}
          </th>
          <td />
          <td className={`py-1 text-right ${netAlpha.className}`}>{netAlpha.text}</td>
        </tr>}
        {open && (
          <tr className="border-t border-line">
            <th scope="row" className="py-1 text-left font-normal">Open trades</th>
            <td />
            <td className={`py-1 text-right ${open.className}`}>{open.text}</td>
          </tr>
        )}
        {member.desk && (
          <tr className="border-t border-line text-muted">
            <th scope="row" className="py-1 text-left font-normal"><Term id="tradingCosts">Fees, slippage and clumsy orders</Term>, included above</th>
            <td />
            <td className="py-1 text-right">{formatMoney(member.tradingCosts)}</td>
          </tr>
        )}
        <tr className="border-t border-line">
          <th scope="row" className="py-1 text-left font-normal">Salary</th>
          <td className="py-1 text-right">{formatMinuteRate(member.salaryPerMinute)}</td>
          <td className="py-1 text-right">{formatMoney(member.salaryTotal)}</td>
        </tr>
        {member.focus && <tr className="border-t border-line font-semibold">
          <th scope="row" className="py-1 text-left">After salary</th>
          <td />
          <td className={`py-1 text-right ${contribution.className}`}>{contribution.text}</td>
        </tr>}
      </tbody>
    </table>
  )
}
