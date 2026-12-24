import { hireStaff } from '../engine/actions'
import {
  getStaffTabView,
  ROLE_OPTIONS,
  type CandidateView,
  type StaffTabView,
} from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import { getTopic } from '../help'
import type { StaffRole } from '../types/game'
import { CashReserve } from './CashReserve'
import { DeskTrades } from './DeskTrades'
import { Fact } from './Fact'
import { formatBonus, formatDays, formatMinuteRate, formatMoney, formatSigned, PER } from './format'
import { hint } from './hints'
import { Potential } from './Potential'
import { SaveFor } from './SaveFor'
import { SkillBars } from './SkillBars'
import { Sprite } from './Sprite'
import { StaffCard } from './StaffCard'
import { Term } from './Term'
import { Traits } from './Traits'

export function StaffTab({ snapshot }: { snapshot: GameSnapshot }) {
  const view = getStaffTabView(snapshot.state)
  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="team-heading">
        <h2 id="team-heading" className="mb-2 text-sm font-semibold">
          Your team ({view.members.length} of {view.slots} seats)
        </h2>
        <TeamSummary view={view} />
        <div className="mt-3"><CashReserve view={view.reserve} /></div>
        <p role="alert" className="my-2 min-h-5 text-sm text-down">{snapshot.error}</p>
        {view.members.length > 0 ? (
          <ul className="grid gap-4 lg:grid-cols-2">
            {view.members.map((member) => (
              <StaffCard key={member.id} member={member} options={view.assignmentOptions} />
            ))}
          </ul>
        ) : (
          <p className="max-w-prose text-sm text-muted">
            Nobody works here yet. Traders pick, buy and sell on their own with part of your cash.
            Analysts make the traders who cover the same assets better. A risk officer and an office
            manager help once the team has grown.
          </p>
        )}
      </section>

      <DeskTrades trades={view.trades} />

      <section aria-labelledby="hire-heading">
        <h2 id="hire-heading" className="mb-2 text-sm font-semibold">Candidates</h2>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {ROLE_OPTIONS.map(({ id, plural }) => (
            <CandidateList key={id} title={plural} role={id} candidates={view.candidates} />
          ))}
        </div>
      </section>
    </div>
  )
}

function TeamSummary({ view }: { view: StaffTabView }) {
  const open = formatSigned(view.openResult, formatMoney)
  return (
    <div className="rounded border border-line bg-panel p-4 text-sm">
      <dl className="flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
        <Fact label={`Salaries ${PER}`}>{formatMinuteRate(view.salariesPerMinute)}</Fact>
        <Fact label="Invested by traders">{formatMoney(view.invested)}</Fact>
        <Fact label="Open trades">
          <span className={open.className}>{open.text}</span>
        </Fact>
        <Fact label="Costs paid by dividends" help="coverage">{formatMoney(view.paidFromDividends)}</Fact>
        <Fact label="Costs paid by cash">{formatMoney(view.paidFromCash)}</Fact>
      </dl>
      <p className="mt-3 max-w-prose text-xs text-muted">
        Salaries, rent and gear upkeep come out of your dividends before anything else gets them.
        Cash pays only what dividends cannot. A bigger office seats more people.
      </p>
      {view.members.length > 0 && (
        <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-3 border-t border-line pt-3 tabular-nums">
          {view.bonuses.map((bonus) => (
            <Fact key={bonus.label} label={bonus.dormant ? `${bonus.label} (later)` : bonus.label}>
              <span
                className={bonus.dormant ? 'text-muted' : ''}
                {...hint(bonus.dormant ? 'Takes effect once this system is in the game' : undefined)}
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

interface CandidateListProps {
  title: string
  role: StaffRole
  candidates: readonly CandidateView[]
}

function CandidateList({ title, role, candidates }: CandidateListProps) {
  const matching = candidates.filter((candidate) => candidate.role === role)
  return (
    <div>
      <h3 className="mb-2 text-xs text-muted">
        <Term id={getTopic(role)?.id}>{title}</Term>
      </h3>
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
          {candidate.leavesInDays !== null && (
            <div className="mt-1 text-xs text-muted tabular-nums">
              New recruit, takes another job in {formatDays(candidate.leavesInDays)}
            </div>
          )}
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
          <div><SaveFor world="firm" kind="colleague" args={[candidate.id]} label={candidate.name} /></div>
          <div className="mt-1 text-xs text-muted">{formatMinuteRate(candidate.salaryPerMinute)} {PER}</div>
          <div className="min-h-4 text-xs text-muted">{candidate.blockedReason}</div>
        </div>
      </div>
      <Traits traits={candidate.traits} />
      <SkillBars skills={candidate.skills} />
      <Potential guess={candidate.potential} />
    </li>
  )
}
