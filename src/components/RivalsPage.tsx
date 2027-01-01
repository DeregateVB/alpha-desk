import { useState } from 'react'
import { askOver } from '../engine/actions'
import { getRivalViews, type RivalPersonView, type RivalView } from '../engine/rivalsView'
import { gameStore } from '../engine/store'
import type { GameState } from '../types/game'
import { Explain } from './Explain'
import { Fact } from './Fact'
import { formatAgo, formatDays, formatMinuteRate, formatMoney, formatSigned, formatWholeMoney, PER } from './format'
import { ListDetail } from './ListDetail'
import { RivalCurve } from './RivalCurve'
import { Section } from './Section'
import { SkillBars } from './SkillBars'
import { Sprite } from './Sprite'

const PANEL = 'rounded border border-line bg-panel p-4 text-sm'
const MAIN_BUTTON =
  'rounded border border-amber px-3 py-1.5 text-xs text-amber tabular-nums hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'
const TONES = { up: 'text-up', down: 'text-down', mixed: '' } as const
const TIES = { turnedDown: 'You did not take them', worked: 'Worked for you' } as const
/** The newest of the story, before the player asks for all of it. */
const STORY_SHOWN = 8

/** Other trading firms. The player watches them, and can ask their people to come over. */
export function RivalsPage({ state }: { state: GameState }) {
  const rivals = getRivalViews(state)
  return (
    <div className="flex flex-col gap-6">
      <Explain id="rivals">
        Another small firm works next door, with the same rules and on the same stock market as yours. Its
        founder decides alone. People whom you do not hire, or let go, may start there.
      </Explain>
      {rivals.map((rival) => <RivalBox key={rival.id} rival={rival} />)}
      {rivals.length === 0 && (
        <p className="text-sm text-muted">The rooms next door are empty. Sooner or later somebody opens a new firm there.</p>
      )}
    </div>
  )
}

function RivalBox({ rival }: { rival: RivalView }) {
  const [pickedId, setPickedId] = useState<string | null>(null)
  return (
    <Section title={rival.name} help="rivals">
      <div className="flex flex-col gap-4">
        <div className={PANEL}>
          <dl className="mb-4 flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
            <Fact label="Worth">{formatWholeMoney(rival.worth)}</Fact>
            <Fact label="Your firm">{formatWholeMoney(rival.players)}</Fact>
            <Fact label="Office">{rival.office.name}</Fact>
            <Fact label="Kind of firm">{rival.tier}</Fact>
            <Fact label="Their mood">{rival.stance}</Fact>
            <Fact label="Seats">{rival.office.taken} of {rival.office.seats}</Fact>
            <Fact label="Founder">{rival.founder.name}, {rival.founder.rank.toLowerCase()} at judging people</Fact>
          </dl>
          <RivalCurve name={rival.name} curve={rival.curve} />
          {rival.founder.character && <p className="mt-3 text-xs">{rival.founder.character}.</p>}
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Story rival={rival} />
          <Holdings rival={rival} />
        </div>
        {rival.people.length > 0 ? (
          <ListDetail
            label={`People of ${rival.name}`}
            back="Their people"
            items={rival.people}
            openId={pickedId}
            onOpen={setPickedId}
            row={(person) => <PersonRow person={person} />}
            detail={(person) => <Person person={person} />}
          />
        ) : (
          <p className="text-xs text-muted">Nobody works there yet. The founder starts once you have hired somebody.</p>
        )}
      </div>
    </Section>
  )
}

function Story({ rival }: { rival: RivalView }) {
  const [isLong, setLong] = useState(false)
  const shown = isLong ? rival.story : rival.story.slice(0, STORY_SHOWN)
  return (
    <div className={PANEL}>
      <h3 className="mb-2 font-semibold">What happened</h3>
      <ul className="flex flex-col gap-2 text-xs">
        {shown.map(({ key, text, reason, daysAgo, tone }) => (
          <li key={key} className="flex justify-between gap-3">
            <span>
              <span className={TONES[tone]}>{text}</span>
              {reason && <span className="block text-muted">“{reason}.”</span>}
            </span>
            <span className="shrink-0 text-muted tabular-nums">{formatAgo(daysAgo)}</span>
          </li>
        ))}
      </ul>
      {rival.story.length > STORY_SHOWN && (
        <button type="button" onClick={() => setLong(!isLong)} className="mt-2 text-xs text-muted hover:text-text">
          {isLong ? 'Show less' : `Show all ${rival.story.length}`}
        </button>
      )}
    </div>
  )
}

function Holdings({ rival }: { rival: RivalView }) {
  return (
    <div className={PANEL}>
      <h3 className="mb-2 font-semibold">What they own</h3>
      {rival.holdings.length === 0 ? (
        <p className="text-xs text-muted">No shares right now.</p>
      ) : (
        <>
          <ul className="flex flex-col gap-2 text-xs tabular-nums">
            {rival.holdings.map(({ id, ticker, name, worth, gain }) => {
              const result = formatSigned(gain, formatMoney)
              return (
                <li key={id} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">{ticker} <span className="text-muted">{name}</span></span>
                  <span className="shrink-0">{formatMoney(worth)} <span className={result.className}>{result.text}</span></span>
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-xs text-muted tabular-nums">{formatMoney(rival.shares)} in shares altogether</p>
        </>
      )}
    </div>
  )
}

function PersonRow({ person }: { person: RivalPersonView }) {
  const earned = person.earned === null ? null : formatSigned(person.earned, formatWholeMoney)
  return (
    <span className="flex items-center gap-3">
      <Sprite id={person.spriteId} size={32} />
      <span className="min-w-0 grow">
        <span className="flex justify-between gap-2">
          <span className={`truncate font-semibold ${person.isStar ? 'text-amber' : ''}`}>{person.name}{person.isStar && ', star'}</span>
          {earned && <span className={`shrink-0 tabular-nums ${earned.className}`}>{earned.text}</span>}
        </span>
        <span className="flex justify-between gap-2 text-muted tabular-nums">
          <span className="truncate">{person.title}, {person.level}</span>
          {person.tie && <span className="shrink-0">{TIES[person.tie]}</span>}
        </span>
      </span>
    </span>
  )
}

function Person({ person }: { person: RivalPersonView }) {
  const { price, reasons, problem, againInDays } = person.ask
  return (
    <article aria-label={person.name} className={PANEL}>
      <div className="flex flex-wrap items-start gap-3">
        <Sprite id={person.spriteId} size={48} />
        <div className="min-w-0 grow">
          <h3 className="font-semibold">{person.name}</h3>
          <p className="text-xs text-muted">{person.title}, {person.rank}, level {person.level}, {formatMinuteRate(person.salaryPerMinute)} {PER}</p>
          {person.tie && <p className="text-xs">{TIES[person.tie]}.</p>}
        </div>
        <div className="text-right">
          <button type="button" disabled={problem !== null} onClick={() => gameStore.dispatch((s) => askOver(s, person.id))} className={MAIN_BUTTON}>
            Ask them over for {formatWholeMoney(price)}
          </button>
          <p className="mt-1 text-xs text-muted">
            {problem ?? 'You only pay if they come'}{againInDays !== null && `, ask again in ${formatDays(againInDays)}`}
          </p>
        </div>
      </div>
      {reasons.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {reasons.map(({ label, isFor }) => <li key={label} className={isFor ? 'text-up' : 'text-down'}>{label}</li>)}
        </ul>
      )}
      <SkillBars skills={person.skills} />
    </article>
  )
}
