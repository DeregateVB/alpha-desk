import { Fragment, useState } from 'react'
import {
  dismissKeyPerson,
  hireKeyPerson,
  hireManager,
  learnKeySkill,
  moveKeyPerson,
  resetKeySkillBranch,
  setDepartmentBudget,
  setDepartmentEffort,
  setKeySkillPlan,
  toggleKeyItem,
} from '../engine/actions'
import type { DepartmentView, FactoryView } from '../engine/factoryView'
import { MANAGER_SLOT } from '../engine/keyPeople'
import type { HolderView, KeyPersonView, ManagerView, PlantView, SeatView } from '../engine/plantView'
import { getKeyStatsView } from '../engine/companyStats'
import { gameStore } from '../engine/store'
import { Quality } from './CompanyPage'
import { ConfirmButton } from './ConfirmButton'
import { Fact } from './Fact'
import { formatDays, formatPercent, formatRate, formatSigned, formatWholeMoney, PER } from './format'
import { Meter } from './Meter'
import { PersonalItems } from './PersonalItems'
import { SaveFor } from './SaveFor'
import { SkillTree } from './SkillTree'
import { StatsButton } from './StatsWindow'
import { Term } from './Term'
import { Traits } from './Traits'

const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs tabular-nums hover:bg-raised'
const MAIN_BUTTON =
  'rounded border border-amber px-3 py-1.5 text-xs text-amber tabular-nums hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'

/** The team of each plant, and the people who work for all of them. */
export function FactoryPeople({ view }: { view: FactoryView }) {
  const [chosenId, setChosenId] = useState<number | null>(null)
  const { plants } = view
  const chosen =
    plants.find(({ siteId }) => siteId === chosenId) ??
    plants.find(({ isMain }) => isMain) ??
    plants[0]
  return (
    <div className="flex flex-col gap-4">
      {plants.length > 1 && (
        <Plants plants={plants} chosenId={chosen?.siteId} onChoose={setChosenId} />
      )}
      {chosen ? (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Team of {chosen.name}</h3>
          <Seats seats={chosen.lead ? chosen.seats : chosen.seats.slice(0, 1)} />
        </div>
      ) : (
        <p className="text-xs text-muted">Build a plant first. Then you can hire its team.</p>
      )}
      {view.hasManager && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">For the whole company</h3>
          <Seats seats={view.companySeats} />
        </div>
      )}
      <Workers view={view} />
    </div>
  )
}

interface PlantsProps {
  plants: PlantView[]
  chosenId: number | undefined
  onChoose: (siteId: number) => void
}

function Plants({ plants, chosenId, onChoose }: PlantsProps) {
  return (
    <div className="overflow-x-auto rounded border border-line bg-panel px-4 py-2">
      <p className="my-2 max-w-prose text-xs text-muted">
        Each plant can have its own team, and what the team learns counts there. Without a manager,
        the leader of the region or people from the main plant look after it. They do it worse from
        far away, and worse still the more plants they have to look after.
      </p>
      <table className="w-full text-xs tabular-nums">
        <thead className="text-muted">
          <tr>
            {['Plant', 'Region', 'Lines', 'Run by', 'Skill there', 'Work per person', ''].map((label) => (
              <th key={label} scope="col" className="py-1.5 pr-4 text-left font-normal">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {plants.map(({ siteId, name, siteName, regionName, isMain, lines, lead, leadership, learners }) => (
            <tr key={siteId} className="border-t border-line">
              <th scope="row" className="py-2 pr-4 text-left">
                {name} <span className="font-normal text-muted">{isMain ? 'Main plant' : siteName}</span>
              </th>
              <td className="py-2 pr-4">{regionName}</td>
              <td className="py-2 pr-4">{lines}</td>
              <td className="py-2 pr-4">{describeHolder(lead)}</td>
              <td className={`py-2 pr-4 ${lead?.how === 'away' ? 'text-amber' : ''}`}>
                {lead ? Math.round(lead.skill) : 'None'}
              </td>
              <td className="py-2 pr-4">{formatPercent(leadership, 0)}</td>
              <td className="py-2 text-right whitespace-nowrap">
                {learners > 0 && (
                  <span className="mr-3 text-amber">{learners} can learn</span>
                )}
                <button
                  type="button"
                  aria-pressed={siteId === chosenId}
                  aria-label={`Show the team of ${name}`}
                  onClick={() => onChoose(siteId)}
                  className={`${BUTTON} aria-pressed:border-amber aria-pressed:text-amber`}
                >
                  Team
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const HOW: Readonly<Record<HolderView['how'], string>> = {
  job: '',
  side: ', on the side',
  region: ', leads the region',
  away: ', from the main plant',
}

const describeHolder = (holder: HolderView | null): string =>
  holder ? `${holder.name}${HOW[holder.how]}` : 'Nobody'

const Seats = ({ seats }: { seats: SeatView[] }) => (
  <ul className="grid items-start gap-4 lg:grid-cols-2">
    {seats.map((seat) => (
      <Seat key={`${seat.slot}-${seat.siteId}`} seat={seat} />
    ))}
  </ul>
)

export function Seat({ seat }: { seat: SeatView }) {
  const { slot, siteId, name, description, person, holder, candidates } = seat
  const isManager = slot === MANAGER_SLOT
  const hiring = (
    <Candidates
      candidates={candidates.filter(({ status }) => status !== 'hired')}
      slot={slot}
      siteId={siteId}
      onHire={(id) =>
        gameStore.dispatch((s) =>
          isManager ? hireManager(s, id, siteId) : hireKeyPerson(s, slot, id, siteId),
        )
      }
    />
  )
  return (
    <li className="min-w-0 rounded border border-line bg-panel p-4">
      <h4 className="text-sm font-semibold">{name}</h4>
      <p className="mt-1 text-xs text-muted">{description}</p>
      <div className="my-2 flex min-h-8 flex-wrap items-center justify-between gap-2 text-xs">
        <span>
          {describeHolder(holder)}
          {holder && `, skill ${Math.round(holder.skill)}`}
        </span>
        <div className="flex flex-wrap gap-2">
          {person && (
            <StatsButton
              name={person.name}
              read={(state, more) => getKeyStatsView(state, slot, siteId, more)}
              className={BUTTON}
            />
          )}
          <Moves seat={seat} />
          {person && !isManager && (
            <ConfirmButton
              label={`Let ${person.name} go`}
              onConfirm={() => gameStore.dispatch((s) => dismissKeyPerson(s, slot, siteId))}
              className={BUTTON}
            >
              Let go
            </ConfirmButton>
          )}
        </div>
      </div>
      {person ? (
        <>
          <Learning seat={seat} person={person} />
          <details className="mt-3 border-t border-line pt-3 text-xs">
            <summary className="cursor-pointer">Hire someone else for this job</summary>
            {hiring}
          </details>
        </>
      ) : (
        hiring
      )}
    </li>
  )
}

/** Sends the person to another plant. Whoever has the job there comes back. */
function Moves({ seat: { slot, siteId, person, moves } }: { seat: SeatView }) {
  if (!person || siteId === undefined || moves.length === 0) return null
  return (
    <select
      aria-label={`Move ${person.name} to another plant`}
      value=""
      onChange={(event) => {
        const toId = Number(event.target.value)
        gameStore.dispatch((s) => moveKeyPerson(s, slot, siteId, toId))
      }}
      className="w-28 rounded border border-line bg-raised px-2 py-1.5"
    >
      <option value="" disabled>Move to</option>
      {moves.map(({ siteId: toId, name, exchange }) => (
        <option key={toId} value={toId}>
          {name}{exchange && `, swap with ${exchange}`}
        </option>
      ))}
    </select>
  )
}

/** Several times as much is easier to read than hundreds of percent. */
const formatChange = (change: number): string =>
  change >= 1
    ? `${(1 + change).toFixed(1)} times as much`
    : `${change < 0 ? '−' : '+'}${formatPercent(Math.abs(change), 0)}`

/** What changes because of them, next to their wage. */
function Work({ person: { work, salaryAnnual } }: { person: KeyPersonView }) {
  const { effects, worthAnnual } = work
  const worth = formatSigned(worthAnnual, formatRate)
  return (
    <div className="tabular-nums">
      <h5 className="mb-1 text-muted"><Term id="jobEffects">What their work changes now</Term></h5>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {effects.map(({ label, change, isGood }) => (
          <li key={label}>
            {label}{' '}
            <span className={isGood ? 'text-up' : 'text-down'}>
              {formatChange(change)}
            </span>
          </li>
        ))}
        {effects.length === 0 && <li>Nothing yet that you could measure</li>}
      </ul>
      <p className="mt-1">
        {Math.abs(worthAnnual) >= 1 && (
          <>Worth <span className={worth.className}>{worth.text}</span> {PER} already. </>
        )}
        <span className="text-muted">Wage {formatRate(salaryAnnual)} {PER}</span>
      </p>
    </div>
  )
}

function Learning({ seat: { slot, siteId }, person }: { seat: SeatView; person: NonNullable<SeatView['person']> }) {
  const { name, level, progress, traits, skillTree, personalItems } = person
  return (
    <div className="mt-2 flex flex-col gap-2 border-t border-line pt-3 text-xs">
      <Work person={person} />
      <Traits traits={traits} />
      <Meter label={`Level ${level}`} share={progress} text={progress < 1 ? formatPercent(progress, 0) : 'Highest'} tone="up" />
      <SkillTree
        name={name}
        tree={skillTree}
        stats={(state, more) => getKeyStatsView(state, slot, siteId, more)}
        onLearn={(id, step) => gameStore.dispatch((s) => learnKeySkill(s, slot, id, siteId, step))}
        onReset={(id) => gameStore.dispatch((s) => resetKeySkillBranch(s, slot, id, siteId))}
        onPlan={(plan) => gameStore.dispatch((s) => setKeySkillPlan(s, slot, plan, siteId))}
      />
      <PersonalItems
        name={name}
        view={personalItems}
        onToggle={(id) => gameStore.dispatch((s) => toggleKeyItem(s, slot, id, siteId))}
      />
    </div>
  )
}

function Workers({ view }: { view: FactoryView }) {
  const { workers } = view
  return (
    <div className="flex flex-col gap-3 rounded border border-line bg-panel p-4 text-xs">
      <h3 className="text-sm font-semibold"><Term id="workers">Workers and research</Term></h3>
      <p className="text-muted">
        {view.hasManager
          ? 'Your key people hire, train and lead them. You only set the budget.'
          : 'A manager hires the workers and sets the pace of the lines. You cannot do that yourself.'}
      </p>
      <dl className="grid grid-cols-2 gap-3 tabular-nums sm:grid-cols-4">
        <Fact label="Work done per person">{formatPercent(workers.leadership, 0)} of normal</Fact>
        {workers.tiers.map(({ name, count }) => (
          <Fact key={name} label={name}>{count.toLocaleString('en-US')}</Fact>
        ))}
      </dl>
      {view.departments
        .filter(({ budgetOptions, effort }) => budgetOptions || effort)
        .map((department) => (
          <Department key={department.id} department={department} />
        ))}
      {view.products.map(({ name, quality }) => (
        <div key={name}>
          <div className="font-semibold">{name}</div>
          <Quality quality={quality} label="Quality" />
        </div>
      ))}
    </div>
  )
}

function Department({ department }: { department: DepartmentView }) {
  const { id, name, description, budgetAnnual, budgetOptions, effort } = department
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
      <div>
        <div className="font-semibold">{name}</div>
        <div className="text-muted">{description}</div>
      </div>
      {budgetOptions && (
        <select
          aria-label={`${name} budget`}
          value={budgetAnnual}
          onChange={(event) => {
            const budget = Number(event.target.value)
            gameStore.dispatch((s) => setDepartmentBudget(s, id, budget))
          }}
          className="rounded border border-line bg-raised px-2 py-1.5"
        >
          {budgetOptions.map((budget) => (
            <option key={budget} value={budget}>
              {budget === 0 ? 'No budget' : `${formatRate(budget)} ${PER}`}
            </option>
          ))}
        </select>
      )}
      {effort && (
        <select
          aria-label={`${name} effort`}
          value={effort.value}
          onChange={(event) => {
            const value = Number(event.target.value)
            gameStore.dispatch((s) => setDepartmentEffort(s, id, value))
          }}
          className="rounded border border-line bg-raised px-2 py-1.5"
        >
          {effort.options.map(({ value, annual }) => (
            <option key={value} value={value}>
              {value === 1
                ? 'Usual amount'
                : `${value === 0 ? 'None' : formatPercent(value, 0)}, ${annual < 0 ? 'saves' : 'costs'} ${formatRate(Math.abs(annual))} ${PER}`}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}

interface CandidatesProps {
  slot: string
  siteId: number | undefined
  candidates: ManagerView[]
  onHire: (id: string) => void
}

function Candidates({ slot, siteId, candidates, onHire }: CandidatesProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs tabular-nums">
        <thead className="text-muted">
          <tr>
            {['Name', 'Skill', `Wage ${PER}`, ''].map((label) => (
              <th key={label} scope="col" className="py-1.5 pr-3 text-left font-normal whitespace-nowrap">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {candidates.map(({ manager, traits, leavesInDays, hireCost, note, status }) => (
            <Fragment key={manager.id}>
            <tr className="border-t border-line">
              <th scope="row" className="py-2 pr-3 text-left">
                {manager.name}
                {note && <div className="font-normal text-muted">{note}</div>}
                {leavesInDays !== null && (
                  <div className="font-normal text-muted">Only here for {formatDays(leavesInDays)}</div>
                )}
              </th>
              <td className="py-2 pr-3">{Math.round(manager.skill)}</td>
              <td className="py-2 pr-3">{formatRate(manager.salaryAnnual)}</td>
              <td className="py-2 text-right">
                <button
                  type="button"
                  aria-label={`Hire ${manager.name}`}
                  disabled={status === 'tooExpensive'}
                  onClick={() => onHire(manager.id)}
                  className={`${MAIN_BUTTON} whitespace-nowrap`}
                >
                  Hire for {formatWholeMoney(hireCost)}
                </button>
                <SaveFor
                  world="company"
                  kind="person"
                  args={siteId === undefined ? [slot, manager.id] : [slot, manager.id, siteId]}
                  label={manager.name}
                />
              </td>
            </tr>
            <tr>
              <td colSpan={4} className="pb-3"><Traits traits={traits} /></td>
            </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}
