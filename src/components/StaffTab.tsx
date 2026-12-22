import type { ReactNode } from 'react'
import { hireStaff } from '../engine/actions'
import {
  getStaffTabView,
  type CandidateView,
  type StaffTabView,
  type TeamBonus,
} from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import type { StaffRole } from '../types/game'
import { formatMoney, formatPercent, formatSigned } from './format'
import { SkillBars } from './SkillBars'
import { Sprite } from './Sprite'
import { StaffCard } from './StaffCard'

export function StaffTab({ snapshot }: { snapshot: GameSnapshot }) {
  const view = getStaffTabView(snapshot.state)
  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="team-heading">
        <h2 id="team-heading" className="mb-2 text-sm font-semibold">
          Your team ({view.members.length} of {view.slots} desks)
        </h2>
        <TeamSummary view={view} />
        <p role="alert" className="my-2 min-h-5 text-sm text-down">{snapshot.error}</p>
        {view.members.length > 0 ? (
          <ul className="grid gap-4 lg:grid-cols-2">
            {view.members.map((member) => (
              <StaffCard key={member.id} member={member} />
            ))}
          </ul>
        ) : (
          <p className="max-w-prose text-sm text-muted">
            Nobody works here yet. Traders earn on the shares you already hold, so buy some on the
            market first. Analysts make the traders who cover the same assets better.
          </p>
        )}
      </section>

      <section aria-labelledby="hire-heading">
        <h2 id="hire-heading" className="mb-2 text-sm font-semibold">Candidates</h2>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <CandidateList title="Traders" role="trader" candidates={view.candidates} />
          <CandidateList title="Analysts" role="analyst" candidates={view.candidates} />
        </div>
      </section>
    </div>
  )
}

function TeamSummary({ view }: { view: StaffTabView }) {
  const alpha = formatSigned(view.alphaPerMinute, formatMoney)
  return (
    <div className="rounded border border-line bg-panel p-4 text-sm">
      <dl className="flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
        <Fact label="Salaries / min">{formatMoney(view.salariesPerMinute)}</Fact>
        <Fact label="Expected net alpha / min">
          <span className={alpha.className}>{alpha.text}</span>
        </Fact>
        <Fact label="Costs paid by dividends">{formatMoney(view.paidFromDividends)}</Fact>
        <Fact label="Costs paid by cash">{formatMoney(view.paidFromCash)}</Fact>
      </dl>
      <p className="mt-3 max-w-prose text-xs text-muted">
        Salaries come out of your dividends before DRIP or cash gets them. Cash pays only what
        dividends cannot.
      </p>
      {view.members.length > 0 && (
        <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-3 border-t border-line pt-3 tabular-nums">
          {view.bonuses.map((bonus) => (
            <Fact key={bonus.label} label={bonus.dormant ? `${bonus.label} (later)` : bonus.label}>
              <span
                className={bonus.dormant ? 'text-muted' : ''}
                title={bonus.dormant ? 'Takes effect once this system is in the game' : undefined}
              >
                {formatBonus(bonus)}
              </span>
            </Fact>
          ))}
        </dl>
      )}
    </div>
  )
}

function formatBonus({ change, seconds }: TeamBonus): string {
  if (change === null) return `+${(seconds ?? 0).toFixed(1)} s`
  return `${change < 0 ? '−' : '+'}${formatPercent(Math.abs(change), 1)}`
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  )
}

interface CandidateListProps {
  title: string
  role: StaffRole
  candidates: readonly CandidateView[]
}

function CandidateList({ title, role, candidates }: CandidateListProps) {
  const matching = candidates.filter((candidate) => candidate.role === role)
  return (
    <div>
      <h3 className="mb-2 text-xs text-muted">{title}</h3>
      {matching.length > 0 ? (
        <ul className="divide-y divide-line rounded border border-line bg-panel">
          {matching.map((candidate) => (
            <Candidate key={candidate.id} candidate={candidate} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Everyone here works for you already.</p>
      )}
    </div>
  )
}

function Candidate({ candidate }: { candidate: CandidateView }) {
  return (
    <li className="p-4 text-sm">
      <div className="flex items-start gap-3">
        <Sprite id={candidate.spriteId} size={48} />
        <div className="min-w-0 grow">
          <div className="font-semibold">{candidate.name}</div>
          <div className="text-xs text-muted">{candidate.title}</div>
          <div className="mt-1 text-xs text-muted">{candidate.description}</div>
        </div>
        <div className="shrink-0 text-right tabular-nums">
          <button
            type="button"
            disabled={!candidate.canHire}
            aria-label={`Hire ${candidate.name} for ${formatMoney(candidate.hireCost)}`}
            onClick={() => gameStore.dispatch((s) => hireStaff(s, candidate.id))}
            className="rounded border border-amber px-3 py-1.5 text-xs text-amber hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent"
          >
            Hire {formatMoney(candidate.hireCost)}
          </button>
          <div className="mt-1 text-xs text-muted">{formatMoney(candidate.salaryPerMinute)} / min</div>
          <div className="min-h-4 text-xs text-muted">{candidate.blockedReason}</div>
        </div>
      </div>
      <SkillBars skills={candidate.skills} />
    </li>
  )
}
