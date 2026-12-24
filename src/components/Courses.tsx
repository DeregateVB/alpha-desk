import type { CoursesView } from '../engine/courses'
import type { StaffSkill } from '../types/game'
import { formatDays, formatPercent, formatWholeMoney } from './format'
import { hint } from './hints'
import { Meter } from './Meter'
import { Term } from './Term'

interface CoursesProps {
  /** Who takes them. */
  name: string
  view: CoursesView
  onTake: (courseId: string, skill: StaffSkill) => void
}

/** What somebody studies, and what the firm could pay for next. The player picks the skill. */
export function Courses({ name, view: { now, offers, taken }, onTake }: CoursesProps) {
  return (
    <div className="flex flex-col gap-4 text-xs">
      {now ? (
        <div className="flex max-w-prose flex-col gap-1.5">
          <p>
            <span className="font-semibold text-amber">{now.name}</span>: {now.skill.toLowerCase()}, done in{' '}
            {formatDays(now.daysLeft)}
          </p>
          <Meter label="Course" share={now.share} tone="amber" />
        </div>
      ) : (
        <p className="max-w-prose text-muted">
          A <Term id="courses">course</Term> makes one skill better, and you pick which. {name} goes on working, but tires
          faster. Everyone takes each course only once.
        </p>
      )}
      <ul className="@container divide-y divide-line rounded border border-line px-3">
        {offers.map((offer) => (
          <li key={offer.id} className="flex flex-col gap-2 py-3 @3xl:flex-row @3xl:items-center @3xl:justify-between">
            <div>
              <div className="tabular-nums">
                <span className="font-semibold">{offer.name}</span>{' '}
                <span className={offer.canPay ? '' : 'text-down'}>{formatWholeMoney(offer.cost)}</span>
                <span className="text-muted">
                  , {formatDays(offer.days)}, tires {formatPercent(offer.tiring - 1, 0)} faster
                </span>
              </div>
              <p className="text-muted">{offer.description}</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {offer.skills.map(({ id, label, gain, problem }) => (
                <button
                  key={id}
                  type="button"
                  aria-label={`${offer.name} in ${label} for ${name}`}
                  disabled={!offer.canPay || problem !== null}
                  {...hint(problem ?? (offer.canPay ? undefined : 'Not enough cash for this course.'))}
                  onClick={() => onTake(offer.id, id)}
                  className="rounded border border-line px-2 py-1.5 tabular-nums hover:bg-raised disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  {label} <span className="text-up">up to +{gain.toFixed(0)}</span>
                </button>
              ))}
            </div>
          </li>
        ))}
        {offers.length === 0 && <li className="py-3 text-muted">{name} has taken every course there is.</li>}
      </ul>
      {taken.length > 0 && <p className="text-muted">Taken: {taken.join(', ')}</p>}
    </div>
  )
}
