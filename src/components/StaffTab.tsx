import { useState } from 'react'
import { hireStaff, hireToTeam, holdRecruit, pinRecruit, startTrial } from '../engine/actions'
import { filterCandidates, fitToOptions, getAskedSkills, getFilterOptions, NO_FILTER } from '../engine/candidateFilter'
import {
  getStaffTabView,
  ROLE_OPTIONS,
  type CandidateView,
  type StaffTabView,
} from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import { getTopic } from '../help'
import { useKept } from '../hooks/useKept'
import type { StaffRole } from '../types/game'
import { CandidateFilters } from './CandidateFilters'
import { CashReserve } from './CashReserve'
import { DeskTrades } from './DeskTrades'
import { Fact } from './Fact'
import { formatBonus, formatDays, formatMinuteRate, formatMoney, formatSigned, formatWholeMoney, PER } from './format'
import { hint } from './hints'
import { HiringBoard } from './HiringBoard'
import { ListDetail } from './ListDetail'
import { Potential } from './Potential'
import { SaveFor } from './SaveFor'
import type { Navigation } from './screens'
import { SkillBars } from './SkillBars'
import { Sprite } from './Sprite'
import { StaffCard, StaffRow, type StaffPartId } from './StaffCard'
import { TabPages } from './TabPages'
import { TabStrip } from './TabStrip'
import { TeamsPage } from './TeamsPage'
import { Term } from './Term'
import { Traits } from './Traits'
import { TrialPanel } from './TrialPanel'
import { About, Why } from './Box'

interface PageProps {
  view: StaffTabView
  pickedId: string | null
  onPick: (id: string | null) => void
}

interface StaffTabProps {
  snapshot: GameSnapshot
  navigation: Navigation
}

export function StaffTab({ snapshot, navigation }: StaffTabProps) {
  const { pickedId, pick } = navigation
  const view = getStaffTabView(snapshot.state)
  const result = formatSigned(view.openResult, formatWholeMoney)
  const props = { view, pickedId, onPick: pick }
  return (
    <TabPages
      tabId="staff"
      snapshot={snapshot}
      navigation={navigation}
      aside={
        <p className="text-xs text-muted tabular-nums">
          {view.seated} of {view.slots} seats{view.trial?.current && ' and one on trial'}, salaries {formatMinuteRate(view.salariesPerMinute)} {PER}, open
          trades <span className={result.className}>{result.text}</span>
        </p>
      }
      pages={{
        team: () => <Team {...props} />,
        trades: () => <DeskTrades trades={view.trades} showTrader />,
        hire: () => <Hire {...props} />,
        teams: () => <TeamsPage state={snapshot.state} navigation={navigation} />,
        money: () => (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <TeamSummary view={view} />
            <CashReserve view={view.reserve} />
          </div>
        ),
      }}
    />
  )
}

function Team({ view, pickedId, onPick }: PageProps) {
  // Stays open for the next person, so that people can be compared.
  const [partId, setPartId] = useState<StaffPartId>('work')
  if (view.members.length === 0) {
    return (
      <p className="max-w-prose text-sm text-muted">
        Nobody works here yet. Traders pick, buy and sell on their own with part of your cash.
        Analysts make the traders who cover the same assets better. A risk officer and an office
        manager help once the team has grown.
      </p>
    )
  }
  return (
    <ListDetail
      label="Your team"
      back="Team"
      items={view.members}
      openId={pickedId}
      onOpen={onPick}
      row={(member) => <StaffRow member={member} />}
      detail={(member) => (
        <StaffCard
          member={member}
          options={view.assignmentOptions}
          trades={view.trades.filter(({ traderId }) => traderId === member.id)}
          partId={partId}
          onOpenPart={setPartId}
        />
      )}
    />
  )
}

function Hire({ view, pickedId, onPick }: PageProps) {
  const [role, setRole] = useState<StaffRole>()
  const roles = ROLE_OPTIONS.map(({ id, plural }) => ({
    id,
    label: `${plural} (${view.candidates.filter((candidate) => candidate.role === id).length})`,
  }))
  const picked = view.candidates.find(({ id }) => id === pickedId)
  const open = picked?.role ?? role ?? roles[0]?.id
  const openRole = (id: StaffRole) => {
    setRole(id)
    onPick(null)
  }
  const [filter, setFilter] = useKept('candidates', NO_FILTER)
  const everyone = view.candidates.filter((candidate) => candidate.role === open)
  const options = getFilterOptions(everyone)
  // Another job has other skills and kinds. What it does not know there filters nobody.
  const fitting = fitToOptions(filter, options)
  const fits = filterCandidates(everyone, fitting)
  // Whoever sent the player to somebody does not know the filter.
  const candidates = picked && !fits.includes(picked) ? [picked, ...fits] : fits
  return (
    <div className="flex flex-col gap-3">
      {view.trial && <TrialPanel view={view.trial} />}
      {view.hiringBoard && <HiringBoard view={view.hiringBoard} />}
      <TabStrip label="Jobs" look="part" tabs={roles} open={open} onOpen={openRole} />
      {everyone.length > 0 && (
        <CandidateFilters
          filter={filter}
          options={options}
          shown={candidates.length}
          total={everyone.length}
          onChange={setFilter}
        />
      )}
      {candidates.length > 0 ? (
        <ListDetail
          label="Candidates"
          back="Candidates"
          items={candidates}
          openId={pickedId}
          onOpen={onPick}
          row={(candidate) => <CandidateRow candidate={candidate} skill={fitting.skill} />}
          detail={(candidate) => <Candidate candidate={candidate} />}
        />
      ) : (
        <p className="text-sm text-muted">
          {everyone.length > 0 ? 'Nobody fits your filter right now.' : 'Everyone here works for you already.'}
        </p>
      )}
    </div>
  )
}

/** Enough to compare people without opening each of them. */
function CandidateRow({ candidate, skill }: { candidate: CandidateView; skill: string }) {
  const main = getAskedSkills(candidate, skill)
  return (
    <span className="flex items-center gap-3">
      <Sprite id={candidate.spriteId} size={32} />
      <span className="min-w-0 grow">
        <span className="flex justify-between gap-2">
          <span className="truncate font-semibold">{candidate.name}</span>
          <span className={`shrink-0 tabular-nums ${candidate.canHire ? 'text-amber' : 'text-muted'}`}>
            {formatWholeMoney(candidate.hireCost)}
          </span>
        </span>
        <span className="flex justify-between gap-2 text-muted tabular-nums">
          <span className="truncate">{candidate.title}</span>
          <span className="shrink-0">{main.map(({ label, value }) => `${label} ${value.toFixed(0)}`).join(', ')}</span>
        </span>
        {candidate.past && <span className="block text-amber">{candidate.past}</span>}
        {candidate.leavesInDays !== null && (
          <span className="block text-muted tabular-nums">{candidate.isPinned && 'Pinned. '}Leaves in {formatDays(candidate.leavesInDays)}</span>
        )}
      </span>
    </span>
  )
}

function TeamSummary({ view }: { view: StaffTabView }) {
  return (
    <div className="rounded border border-line bg-panel p-4 text-sm">
      <dl className="flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
        <Fact label={`Salaries ${PER}`}>{formatMinuteRate(view.salariesPerMinute)}</Fact>
        <Fact label="Invested by traders">{formatMoney(view.invested)}</Fact>
        <Fact label="Costs paid by dividends" help="coverage">{formatMoney(view.paidFromDividends)}</Fact>
        <Fact label="Costs paid by cash">{formatMoney(view.paidFromCash)}</Fact>
      </dl>
      <div className="mt-3 max-w-prose">
        <Why>
          <p>
            Salaries, rent and gear upkeep come out of your dividends before anything else gets them.
            Cash pays only what dividends cannot. A bigger office seats more people.
          </p>
        </Why>
      </div>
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

function Candidate({ candidate }: { candidate: CandidateView }) {
  return (
    <article aria-label={candidate.name} className="rounded border border-line bg-panel p-4 text-sm">
      <div className="flex items-start gap-3">
        <Sprite id={candidate.spriteId} size={48} />
        <div className="min-w-0 grow">
          <About name={<div className="font-semibold">{candidate.name}</div>}>{candidate.description}</About>
          <div className="text-xs text-muted">
            <Term id={getTopic(candidate.role)?.id}>{candidate.title}</Term>
          </div>
          {candidate.leavesInDays !== null && (
            <div className="mt-1 text-xs text-muted tabular-nums">
              {candidate.past ?? 'New recruit'}, takes another job in {formatDays(candidate.leavesInDays)}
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
          {candidate.trial && (
            <button
              type="button"
              disabled={candidate.trial.problem !== null}
              aria-label={`Try out ${candidate.name} for ${formatMoney(candidate.trial.fee)}`}
              onClick={() => gameStore.dispatch((s) => startTrial(s, candidate.id))}
              className="mt-1 rounded border border-line px-3 py-1.5 text-xs hover:bg-raised disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent"
              {...hint(candidate.trial.problem ?? getTopic('trial')?.short)}
            >
              Try out {formatMoney(candidate.trial.fee)}
            </button>
          )}
          {candidate.hold && (
            <button
              type="button"
              disabled={candidate.hold.problem !== null}
              aria-label={`Ask ${candidate.name} to wait`}
              onClick={() => gameStore.dispatch((s) => holdRecruit(s, candidate.id))}
              className="mt-1 rounded border border-line px-3 py-1.5 text-xs hover:bg-raised disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent"
              {...hint(candidate.hold.problem ?? `${candidate.hold.manager} asks them to stay ${formatDays(candidate.hold.days)} longer. Meanwhile they take the place of somebody new.`)}
            >
              Ask to wait
            </button>
          )}
          {candidate.isPinned !== null && (
            <button
              type="button"
              aria-pressed={candidate.isPinned}
              aria-label={`Pin ${candidate.name}`}
              onClick={() => gameStore.dispatch((s) => pinRecruit(s, candidate.id, !candidate.isPinned))}
              className="mt-1 ml-1 rounded border border-line px-3 py-1.5 text-xs hover:bg-raised aria-pressed:border-amber aria-pressed:text-amber"
              {...hint('An ad for new people leaves them on the list. They still take another job on time.')}
            >
              {candidate.isPinned ? 'Pinned' : 'Pin'}
            </button>
          )}
          {candidate.teams.map(({ id, name, problem }) => (
            <div key={id}>
              <button
                type="button"
                disabled={problem !== null}
                aria-label={`Hire ${candidate.name} for ${name}`}
                onClick={() => gameStore.dispatch((s) => hireToTeam(s, candidate.id, id))}
                className="mt-1 max-w-48 rounded border border-line px-3 py-1.5 text-xs hover:bg-raised disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent"
                {...hint(problem ?? 'They need no seat in your main office. The team pays, and your firm adds what is missing. The chief decides about them from then on.')}
              >
                Hire for {name}
              </button>
            </div>
          ))}
        </div>
      </div>
      <Traits traits={candidate.traits} />
      <SkillBars skills={candidate.skills} />
      <Potential guess={candidate.potential} />
    </article>
  )
}
