import { supportGoal } from '../engine/actions'
import type { LifeGoalView } from '../engine/lifeGoalView'
import { gameStore } from '../engine/store'
import type { GoalSupport } from '../types/game'
import { Why } from './Box'
import { formatAgo, formatDays, formatPercent, formatSigned, formatWholeMoney } from './format'
import { hint } from './hints'
import { Meter } from './Meter'
import { Term } from './Term'

type Now = NonNullable<LifeGoalView['now']>

const FORMATS: Readonly<Record<Now['unit'], (value: number) => string>> = {
  money: formatWholeMoney,
  share: (value) => formatPercent(value, 0),
  gain: (value) => `+${formatPercent(value, 0)}`,
  count: String,
  level: (value) => `level ${value}`,
  skill: (value) => `skill ${Math.floor(value)}`,
  days: formatDays,
}

const CHOICES: readonly { support: GoalSupport | null; label: string; note: string }[] = [
  { support: 'back', label: 'Stand behind them', note: 'It pulls at them more, and they are in better spirits' },
  { support: null, label: 'Let them be', note: 'It is their life' },
  { support: 'aside', label: 'Ask them to leave it', note: 'It no longer pulls at them, but they do not like it. After a while they look for something else' },
]

function describeProgress({ value, target, unit }: Now): string {
  if (target === null) {
    const { text } = formatSigned(value, formatWholeMoney)
    return value === 0 ? 'Even' : `${text} ${value > 0 ? 'ahead' : 'behind'}`
  }
  return `${FORMATS[unit](value)} of ${FORMATS[unit](target)}`
}

/** What somebody wants from life, how far they are, and what the player thinks of it. */
export function LifeGoal({ staffId, name, view: { now, reached, toPoint, past } }: { staffId: string; name: string; view: LifeGoalView }) {
  return (
    <div className="flex flex-col gap-2 text-xs">
      {now ? (
        <>
          <p>
            <Term id="lifeGoals">Wants to</Term>{' '}
            <span className="font-semibold">{now.title.charAt(0).toLowerCase() + now.title.slice(1)}</span>
            <span className="text-muted">. “{now.why}.”</span>
          </p>
          <Meter label="Progress" share={now.share} text={describeProgress(now)} tone="amber" />
          <p className="text-muted">
            {now.forgetDays === null ? `${now.target === null ? 'Decided' : 'Gives up'} in ${formatDays(now.daysLeft)}.` : `Forgets about it in ${formatDays(now.forgetDays)}.`}
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={`What you think of the goal of ${name}`}>
            {CHOICES.map(({ support, label, note }) => {
              const problem = support === 'back' ? now.backProblem : null
              const isOn = now.support === support
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={isOn}
                  disabled={problem !== null}
                  {...hint(problem ?? note)}
                  onClick={() => gameStore.dispatch((s) => supportGoal(s, staffId, support))}
                  className={`rounded border px-2 py-1 hover:bg-raised disabled:opacity-50 ${isOn ? 'border-amber text-amber' : 'border-line'}`}
                >
                  {label}
                </button>
              )
            })}
          </div>
          <Why>
            <p>{now.effect}</p>
          </Why>
        </>
      ) : (
        <p className="text-muted">Thinks about what they <Term id="lifeGoals">want from life</Term>.</p>
      )}
      {past.length > 0 && (
        <details>
          <summary className="cursor-pointer text-muted">
            Reached {reached} {reached === 1 ? 'goal' : 'goals'} so far, {toPoint} more for a skill point
          </summary>
          <ul className="mt-1 flex flex-col gap-1">
            {past.map(({ key, title, daysAgo, isReached }) => (
              <li key={key}>
                <span className={isReached ? 'text-up' : 'text-muted'}>{isReached ? 'Reached' : 'Left'}</span> {title}
                <span className="text-muted">, {formatAgo(daysAgo)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
