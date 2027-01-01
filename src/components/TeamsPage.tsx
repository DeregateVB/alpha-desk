import { useEffect, useId, useRef, useState } from 'react'
import { MAX_COMPANY_NAME_LENGTH } from '../data/config'
import { appointChief, closeTeam, giveToTeam, openTeam, reassignChief, setTeamHiring, setTeamShare, setTeamWish, takeFromTeam } from '../engine/actions'
import { gameStore } from '../engine/store'
import { getRankingView } from '../engine/teamRanking'
import { CHIEF_GROUPS, getTeamsView, type ChiefOption, type TeamPersonView, type TeamsView, type TeamView } from '../engine/teamsView'
import type { GameState } from '../types/game'
import { ConfirmButton } from './ConfirmButton'
import { Explain } from './Explain'
import { Fact } from './Fact'
import { formatAgo, formatDays, formatMinuteRate, formatMoney, formatPercent, formatSigned, formatWholeMoney, PER } from './format'
import { ListDetail } from './ListDetail'
import { Meter } from './Meter'
import { Potential } from './Potential'
import type { Navigation } from './screens'
import { Section } from './Section'
import { SkillBars } from './SkillBars'
import { Sprite } from './Sprite'
import { TeamRanking } from './TeamRanking'
import { Term } from './Term'
import { About } from './Box'

const PANEL = 'rounded border border-line bg-panel p-4 text-sm'
const BUTTON =
  'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised aria-pressed:border-amber aria-pressed:text-amber disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'
const MAIN_BUTTON =
  'rounded border border-amber px-3 py-1.5 text-xs text-amber tabular-nums hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'
const FIELD = 'max-w-full rounded border border-line bg-raised px-2 py-1.5 text-sm'
const TONES = { up: 'text-up', down: 'text-down', mixed: 'text-muted' } as const
/** The newest of the story, before the player asks for all of it. */
const STORY_SHOWN = 8

/** The extra teams: the player picks a chief, the money and a wish, and watches the rest. */
export function TeamsPage({ state, navigation }: { state: GameState; navigation: Navigation }) {
  const view = getTeamsView(state)
  const ranking = getRankingView(state)
  return (
    <div className="flex flex-col gap-6">
      <Explain id="teams">
        An extra team runs itself. You pick its chief, its money and one wish. The chief hires, teaches and
        lets people go, by skill and by character. People learn there as they do with you, and any of them can
        become a star. The rules are the same as for your main team.
      </Explain>
      {ranking && <TeamRanking ranking={ranking} />}
      {view.teams.map((team) => <TeamBox key={team.id} team={team} hasMainSeat={view.hasMainSeat} navigation={navigation} />)}
      {view.offer && <Opening offer={view.offer} />}
    </div>
  )
}

// Opening ---------------------------------------------------------------------

function ChiefPicker({ id, chiefs, value, onChange }: { id: string; chiefs: readonly ChiefOption[]; value: string; onChange: (id: string) => void }) {
  return (
    <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className={`min-w-0 ${FIELD}`}>
      <option value="">Pick somebody</option>
      {CHIEF_GROUPS.map((group) => {
        const options = chiefs.filter((chief) => chief.group === group.id)
        return options.length > 0 && (
          <optgroup key={group.id} label={group.label}>
            {options.map((chief) => (
              <option key={chief.id} value={chief.id}>
                {chief.label}{chief.hireCost > 0 ? `, costs ${formatWholeMoney(chief.hireCost)}` : ''}
              </option>
            ))}
          </optgroup>
        )
      })}
    </select>
  )
}

/** What the player should know about whoever they picked. */
function ChiefNote({ chief }: { chief: ChiefOption | undefined }) {
  if (!chief) return null
  return (
    <div className="mt-3 max-w-prose text-xs">
      <p>{chief.label}{chief.character && `. ${chief.character}`}.</p>
      {chief.note && <p className="mt-1 text-muted">{chief.note}</p>}
    </div>
  )
}

function Opening({ offer }: { offer: NonNullable<TeamsView['offer']> }) {
  const { place, chiefs } = offer
  const [name, setName] = useState('Second desk')
  const [chiefId, setChiefId] = useState('')
  const id = useId()
  // Whoever was picked may have taken another job by now.
  const chief = chiefs.find((option) => option.id === chiefId)
  let label = 'Open the team'
  if (!offer.canPay) label = 'Not enough cash for this place'
  else if (!chief) label = 'Pick a chief first'
  return (
    <Section title="Open an extra team" help="teams">
      <div className={PANEL}>
        <About name={<h3 className="font-semibold">{place.name}</h3>}>{place.description}</About>
        <p className="text-xs text-muted">{place.building}, {place.city}</p>
        <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
          <Fact label="Price">{formatWholeMoney(place.cost)}</Fact>
          <Fact label={`Rent ${PER}, paid by the team`}>{formatMinuteRate(place.rentPerMinute)}</Fact>
          <Fact label="Seats, with the chief">{place.seats}</Fact>
        </dl>
        {offer.isOpen ? (
          <>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor={`${id}-name`} className="mb-1 block text-xs text-muted">Name of the team</label>
                <input id={`${id}-name`} value={name} maxLength={MAX_COMPANY_NAME_LENGTH} onChange={(event) => setName(event.target.value)} className={`w-56 ${FIELD}`} />
              </div>
              <div className="min-w-0">
                <label htmlFor={`${id}-chief`} className="mb-1 block text-xs text-muted">Its chief</label>
                <ChiefPicker id={`${id}-chief`} chiefs={chiefs} value={chief?.id ?? ''} onChange={setChiefId} />
              </div>
              <button
                type="button"
                disabled={!offer.canPay || !chief || !name.trim()}
                onClick={() => gameStore.dispatch((s) => openTeam(s, place.id, name, chiefId))}
                className={MAIN_BUTTON}
              >
                {label}
              </button>
            </div>
            <ChiefNote chief={chief} />
            {chiefs.length === 0 && <p className="mt-3 text-xs text-muted">Nobody can lead a team right now. Desk leaders look for a job now and then, see Hire.</p>}
          </>
        ) : (
          <p className="mt-3 text-xs">Your firm needs a larger office first.</p>
        )}
      </div>
    </Section>
  )
}

// Running ---------------------------------------------------------------------

function TeamBox({ team, hasMainSeat, navigation }: { team: TeamView; hasMainSeat: boolean; navigation: Navigation }) {
  const { pickedId, pick } = navigation
  const people = useRef<HTMLDivElement>(null)
  const seenId = useRef<string | null>(null)
  const openPerson = (personId: string | null) => {
    seenId.current = personId
    pick(personId)
  }
  // Whoever was not picked here, but in Find or the depot, should not have to be looked for.
  const askedId = team.people.some((person) => person.id === pickedId) ? pickedId : null
  useEffect(() => {
    if (askedId && askedId !== seenId.current) people.current?.scrollIntoView({ block: 'start' })
    seenId.current = askedId
  }, [askedId])
  const profit = formatSigned(team.money.profit, formatMoney)
  return (
    <Section title={team.name} help="teams">
      <div className="flex flex-col gap-4">
        <div className={PANEL}>
          <dl className="flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
            <Fact label="Money of the team">{formatMoney(team.money.worth)}</Fact>
            <Fact label="Not invested">{formatMoney(team.money.unused)}</Fact>
            <Fact label="Earned after all costs"><span className={profit.className}>{profit.text}</span></Fact>
            <Fact label="The chief's part of it">{formatMoney(team.money.toChief)}</Fact>
            <Fact label="Seats">{team.seats.taken} of {team.seats.all}</Fact>
            <Fact label="Place">{team.place.name}</Fact>
          </dl>
          <MoneyShare team={team} />
          {team.hiring && <Hiring team={team} hiring={team.hiring} />}
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Chief team={team} navigation={navigation} />
          <Story team={team} />
        </div>
        {team.rules.length > 0 && <Rules team={team} />}
        {team.people.length > 0 ? (
          <div ref={people} className="scroll-mt-[calc(var(--header-height)+1rem)]">
            <ListDetail
              label={`People of ${team.name}`}
              back="Team"
              items={team.people}
              openId={pickedId}
              onOpen={openPerson}
              row={(person) => <PersonRow person={person} />}
              detail={(person) => <Person person={person} hasMainSeat={hasMainSeat} />}
            />
          </div>
        ) : (
          <p className="text-xs text-muted">Nobody works for the chief yet. The chief looks for people every few minutes.</p>
        )}
        <Changes team={team} />
      </div>
    </Section>
  )
}

function MoneyShare({ team }: { team: TeamView }) {
  const { share, mostShare } = team.money
  return (
    <label className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-3 text-xs">
      It may have
      <input
        type="range"
        min={0}
        max={mostShare}
        step={0.01}
        value={share}
        aria-valuetext={formatPercent(share, 0)}
        onChange={(event) => {
          const next = Number(event.target.value)
          gameStore.dispatch((s) => setTeamShare(s, team.id, next))
        }}
        className="w-48 accent-amber"
      />
      <span className="tabular-nums">{formatPercent(share, 0)} of all the money of your firm</span>
      <span className="text-muted">Cash above that goes back to the firm. Nobody has to sell for it.</span>
    </label>
  )
}

function Hiring({ team, hiring }: { team: TeamView; hiring: NonNullable<TeamView['hiring']> }) {
  const { isByPlayer, spendShare, spendChoices, mostPeople } = hiring
  const change = (next: { isByPlayer?: boolean; spendShare?: number; mostPeople?: number }) => {
    const { isByPlayer: byPlayer, ...rest } = { isByPlayer, spendShare, mostPeople, ...next }
    gameStore.dispatch((s) => setTeamHiring(s, team.id, { ...rest, ...(byPlayer && { isByPlayer: true }) }))
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line pt-3 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <Term id="teamHiring">Hiring</Term>
        <button type="button" aria-pressed={!isByPlayer} onClick={() => change({ isByPlayer: false })} className={BUTTON}>By the chief</button>
        <button type="button" aria-pressed={isByPlayer} onClick={() => change({ isByPlayer: true })} className={BUTTON}>Only by you</button>
      </div>
      <label className="flex items-center gap-2">
        People, with the chief
        <select value={mostPeople} onChange={(event) => change({ mostPeople: Number(event.target.value) })} className={FIELD}>
          {Array.from({ length: team.place.seats }, (_, i) => i + 1).map((count) => <option key={count} value={count}>{count}</option>)}
        </select>
      </label>
      {isByPlayer ? (
        <span className="text-muted">Hire for this team on the page Hire. The chief only teaches.</span>
      ) : (
        <label className="flex items-center gap-2">
          One person may cost
          <select value={spendShare} onChange={(event) => change({ spendShare: Number(event.target.value) })} className={FIELD}>
            {spendChoices.map((share) => <option key={share} value={share}>{formatPercent(share, 0)} of its money</option>)}
          </select>
        </label>
      )}
    </div>
  )
}

function Chief({ team, navigation }: { team: TeamView; navigation: Navigation }) {
  const { chief, mind } = team
  if (!chief || !mind) {
    return <div className={PANEL}>This team has no chief. The people trade on, but nobody hires, teaches or keeps them. Pick a new chief below, or one of them steps up after a while.</div>
  }
  const wish = team.wishes.find(({ id }) => id === mind.wishId)
  const trend = Math.abs(mind.deserved - mind.trust) < 0.02 ? '' : mind.deserved > mind.trust ? ', rising' : ', falling'
  return (
    <div className={`flex flex-col gap-3 ${PANEL}`}>
      <div className="flex items-center gap-3">
        <Sprite id={chief.spriteId} size={48} />
        <div className="min-w-0 grow">
          <h3 className="font-semibold">{chief.name}</h3>
          <p className="text-xs text-muted">Chief, level {chief.level}, {chief.rank}</p>
        </div>
        <button type="button" onClick={() => navigation.openTab('staff', { page: 'team', picked: chief.id })} className={BUTTON}>
          Skills and items
        </button>
      </div>
      {chief.character && <p className="text-xs">{chief.character}.</p>}
      <div>
        <h4 className="mb-2 text-xs text-muted"><Term id="wishes">What you ask for</Term></h4>
        <div className="flex flex-wrap gap-2">
          {[{ id: null, name: 'Decide yourself' }, ...team.wishes].map(({ id, name }) => (
            <button key={name} type="button" aria-pressed={id === mind.wishId} onClick={() => gameStore.dispatch((s) => setTeamWish(s, team.id, id))} className={BUTTON}>
              {name}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">{wish?.description ?? 'A free hand builds trust.'}</p>
      </div>
      <Meter label="Trusts you" help="wishes" share={mind.trust} text={`${formatPercent(mind.trust, 0)}${trend}`} tone="up" />
      {mind.reasons.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {mind.reasons.map(({ label, change }) => <li key={label} className={change > 0 ? 'text-up' : 'text-down'}>{label}</li>)}
        </ul>
      )}
    </div>
  )
}

/** Which rules of the house the chief uses, and what they say about it. */
function Rules({ team: { rules } }: { team: TeamView }) {
  return (
    <div className={PANEL}>
      <h3 className="mb-2 text-xs text-muted"><Term id="teamRules">House rules the chief passes on</Term></h3>
      <ul className="flex flex-col gap-1 text-xs tabular-nums">
        {rules.map(({ id, name, on, why, runs }) => (
          <li key={id} className="flex flex-wrap gap-x-3">
            <span className={on ? 'text-up' : 'text-muted'}>{on ? '✓ Uses' : '✕ Leaves out'}</span>
            <span>{name}</span>
            <span className="text-muted">“{why}.”{runs > 0 && ` ${runs} ${runs === 1 ? 'order' : 'orders'} so far`}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Story({ team }: { team: TeamView }) {
  const [isLong, setLong] = useState(false)
  const shown = isLong ? team.story : team.story.slice(0, STORY_SHOWN)
  return (
    <div className={PANEL}>
      <h3 className="mb-2 font-semibold">What happened</h3>
      <ul className="flex flex-col gap-2 text-xs">
        {shown.map(({ key, text, reason, daysAgo, tone, parts }) => (
          <li key={key} className="flex justify-between gap-3">
            <span>
              <span className={tone === 'mixed' ? '' : TONES[tone]}>{text}</span>
              {reason && <span className="block text-muted">“{reason}.”</span>}
              {parts.length > 0 && (
                <details className="text-muted">
                  <summary className="cursor-pointer">Who and why</summary>
                  <ul className="mt-1 flex flex-col gap-1">
                    {parts.map((part) => <li key={part.key}>{part.text}{part.reason && `. “${part.reason}.”`}</li>)}
                  </ul>
                </details>
              )}
            </span>
            <span className="shrink-0 text-muted tabular-nums">{formatAgo(daysAgo)}</span>
          </li>
        ))}
      </ul>
      {team.story.length > STORY_SHOWN && (
        <button type="button" onClick={() => setLong(!isLong)} className="mt-2 text-xs text-muted hover:text-text">
          {isLong ? 'Show less' : `Show all ${team.story.length}`}
        </button>
      )}
    </div>
  )
}

function PersonRow({ person }: { person: TeamPersonView }) {
  const brought = formatSigned(person.contribution, formatWholeMoney)
  return (
    <span className="flex items-center gap-3">
      <Sprite id={person.spriteId} size={32} />
      <span className="min-w-0 grow">
        <span className="flex justify-between gap-2">
          <span className={`truncate font-semibold ${person.isStar ? 'text-amber' : ''}`}>{person.name}{person.isStar && ', star'}</span>
          <span className={`shrink-0 tabular-nums ${brought.className}`}>{brought.text}</span>
        </span>
        <span className="flex justify-between gap-2 text-muted tabular-nums">
          <span className="truncate">{person.title}, {person.level}</span>
          {person.offerDays === null
            ? <span className="shrink-0">{person.best && `${person.best.label} ${person.best.value.toFixed(0)}`}</span>
            : <span className="shrink-0 text-down">May leave</span>}
        </span>
      </span>
    </span>
  )
}

function Person({ person, hasMainSeat }: { person: TeamPersonView; hasMainSeat: boolean }) {
  return (
    <article aria-label={person.name} className={PANEL}>
      <div className="flex flex-wrap items-start gap-3">
        <Sprite id={person.spriteId} size={48} />
        <div className="min-w-0 grow">
          <h3 className="font-semibold">{person.name}</h3>
          <p className="text-xs text-muted">{person.title}, level {person.level}, {formatMinuteRate(person.salaryPerMinute)} {PER}</p>
          {person.offerDays !== null && (
            <p className="text-xs text-down">Has an offer from elsewhere and decides in {formatDays(person.offerDays)}.</p>
          )}
        </div>
        <div className="text-right">
          <button type="button" disabled={!hasMainSeat} onClick={() => gameStore.dispatch((s) => takeFromTeam(s, person.id))} className={MAIN_BUTTON}>
            Take into your main team
          </button>
          <p className="mt-1 text-xs text-muted">{hasMainSeat ? 'The chief will not like it' : 'Your main team has no free seat'}</p>
        </div>
      </div>
      <SkillBars skills={person.skills} />
      <Potential guess={person.potential} />
    </article>
  )
}

/** What a player rarely needs. */
function Changes({ team }: { team: TeamView }) {
  const [staffId, setStaffId] = useState('')
  const [chiefId, setChiefId] = useState('')
  const id = useId()
  const canGive = team.givable.some((person) => person.id === staffId)
  const chief = team.chiefs.find((option) => option.id === chiefId)
  const canAppoint = chief !== undefined
  return (
    <div className="flex flex-wrap items-end gap-x-8 gap-y-3 border-t border-line pt-3 text-xs">
      {team.givable.length > 0 && (
        <div>
          <label htmlFor={`${id}-give`} className="mb-1 block text-muted">Give somebody of your main team to the chief</label>
          <div className="flex gap-2">
            <select id={`${id}-give`} value={canGive ? staffId : ''} onChange={(event) => setStaffId(event.target.value)} className={FIELD}>
              <option value="">Nobody</option>
              {team.givable.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
            <button type="button" disabled={!canGive} onClick={() => gameStore.dispatch((s) => giveToTeam(s, staffId, team.id))} className={BUTTON}>Give</button>
          </div>
        </div>
      )}
      <div className="min-w-0">
        <label htmlFor={`${id}-chief`} className="mb-1 block text-muted">Another chief. The old one goes to your main team, or leaves if it has no seat</label>
        <div className="flex gap-2">
          <ChiefPicker id={`${id}-chief`} chiefs={team.chiefs} value={canAppoint ? chiefId : ''} onChange={setChiefId} />
          <button type="button" disabled={!canAppoint} onClick={() => gameStore.dispatch((s) => appointChief(s, team.id, chiefId))} className={BUTTON}>Appoint</button>
        </div>
        <ChiefNote chief={chief} />
      </div>
      {team.chiefMoves.length > 0 && (
        <div>
          <div className="mb-1 text-muted">Send the chief somewhere else</div>
          <div className="flex flex-wrap gap-2">
            {team.chiefMoves.map(({ teamId, label, problem }) => (
              <button key={label} type="button" disabled={problem !== null} title={problem ?? undefined} onClick={() => gameStore.dispatch((s) => reassignChief(s, team.id, teamId))} className={BUTTON}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      <ConfirmButton label={`Close ${team.name}`} onConfirm={() => gameStore.dispatch((s) => closeTeam(s, team.id))} className={BUTTON}>
        Close the team
      </ConfirmButton>
    </div>
  )
}
