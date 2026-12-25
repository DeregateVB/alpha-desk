import { useId } from 'react'
import { endTrial, keepFromTrial, setTrialInvites, swapFromTrial } from '../engine/actions'
import type { RivalView, TrialView } from '../engine/selectors'
import { gameStore } from '../engine/store'
import type { TrialsState } from '../types/game'
import { ConfirmButton } from './ConfirmButton'
import { Fact } from './Fact'
import { formatDays, formatMinuteRate, formatMoney, formatSigned, PER } from './format'
import { hint } from './hints'
import { Potential } from './Potential'
import { SkillBars } from './SkillBars'
import { Sprite } from './Sprite'
import { Term } from './Term'
import { Traits } from './Traits'

const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised'

/** The chair for somebody on trial, with everything to decide who stays. */
export function TrialPanel({ view }: { view: TrialView }) {
  return (
    <section aria-labelledby="trial" className="rounded border border-line bg-panel p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 id="trial" className="font-semibold"><Term id="trial">On trial</Term></h2>
        <Invites view={view} />
      </div>
      {view.current ? (
        <OnTrial current={view.current} />
      ) : (
        <p className="mt-1 max-w-prose text-xs text-muted">
          The chair is free. Pick somebody below and try them out before you hire them.
        </p>
      )}
    </section>
  )
}

function Invites({ view: { invites, inviteOptions } }: { view: TrialView }) {
  const id = useId()
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <label htmlFor={id} className="text-muted">Invite by itself</label>
      <select
        id={id}
        value={invites ?? ''}
        onChange={(event) => {
          const picked = (event.target.value || null) as TrialsState['invites']
          gameStore.dispatch((s) => setTrialInvites(s, picked))
        }}
        className="rounded border border-line bg-raised px-2 py-1.5"
      >
        <option value="">Nobody</option>
        <option value="anyone">Anyone</option>
        {inviteOptions.map((option) => (
          <option key={option.id} value={option.id}>{option.label}</option>
        ))}
      </select>
    </div>
  )
}

function OnTrial({ current }: { current: NonNullable<TrialView['current']> }) {
  const { member, daysLeft, answerInDays, netPerMinute, restCost, keepProblem, canPay, rivals } = current
  const net = formatSigned(netPerMinute, formatMinuteRate)
  const noCash = canPay ? undefined : 'Not enough cash'
  return (
    <>
      <div className="mt-3 flex flex-wrap items-start gap-3">
        <Sprite id={member.spriteId} state={member.spriteState} size={48} />
        <div className="min-w-40 flex-1">
          <h3 className="font-semibold">{member.name}</h3>
          <p className="text-xs text-muted">{member.title}, level {member.level}</p>
          <p className="text-xs tabular-nums">
            {daysLeft !== null
              ? `${formatDays(daysLeft)} left`
              : <span className="text-amber">The trial is over. Goes home in {formatDays(answerInDays ?? 0)} without an answer.</span>}
          </p>
          {keepProblem && <p className="text-xs text-muted">{keepProblem}, so they can only stay for somebody else.</p>}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            disabled={keepProblem !== null || !canPay}
            onClick={() => gameStore.dispatch(keepFromTrial)}
            className="rounded border border-amber px-3 py-1.5 text-xs text-amber hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent"
            {...hint(keepProblem ?? noCash)}
          >
            Keep for {formatMoney(restCost)}
          </button>
          <ConfirmButton label={`Let ${member.name} go`} onConfirm={() => gameStore.dispatch(endTrial)} className={BUTTON}>
            Let go
          </ConfirmButton>
        </div>
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 tabular-nums">
        <Fact label={`Brought less wage ${PER}`} help="reportCard"><span className={net.className}>{net.text}</span></Fact>
        {member.report?.hits && (
          <Fact label={member.report.hits.label}>{member.report.hits.right} of {member.report.hits.total}</Fact>
        )}
      </dl>
      <Traits traits={member.traits} />
      <SkillBars skills={member.skills} />
      <Potential guess={member.potential} />
      <Rivals rivals={rivals} name={member.name} noCash={noCash} />
    </>
  )
}

function Rivals({ rivals, name, noCash }: { rivals: readonly RivalView[]; name: string; noCash: string | undefined }) {
  return (
    <div className="mt-4 border-t border-line pt-3">
      <h3 className="text-xs text-muted">Or give {name} the seat of</h3>
      <ul>
        {rivals.map((rival) => {
          const net = rival.netPerMinute === null ? null : formatSigned(rival.netPerMinute, formatMinuteRate)
          return (
            <li key={rival.id} className="flex items-center gap-3 border-b border-line py-2 last:border-b-0">
              <div className="min-w-0 grow">
                <div className="truncate font-semibold">{rival.name}</div>
                <div className="text-xs text-muted tabular-nums">
                  {rival.title}, level {rival.level}, skill {rival.skill.toFixed(0)}{rival.ranks && `, potential ${rival.ranks}`}
                </div>
              </div>
              {net && <span className={`shrink-0 text-xs tabular-nums ${net.className}`}>{net.text} {PER}</span>}
              {noCash ? (
                <button type="button" disabled className={`${BUTTON} text-muted opacity-60`} {...hint(noCash)}>Swap</button>
              ) : (
                <ConfirmButton
                  label={`Let ${rival.name} go and keep ${name}`}
                  onConfirm={() => gameStore.dispatch((s) => swapFromTrial(s, rival.id))}
                  className={`${BUTTON} shrink-0`}
                >
                  Swap
                </ConfirmButton>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
