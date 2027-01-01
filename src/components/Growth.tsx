import { useId } from 'react'
import type { GrowthView } from '../engine/selectors'
import { formatPercent } from './format'
import { topicHint } from './hints'

interface GrowthProps {
  /** Whose level it is. */
  name: string
  view: GrowthView
  onTeach: (studentId: string | null) => void
}

/** What the next levels bring, and what a person can do on top of the usual work. */
export function Growth({ name, view, onTeach }: GrowthProps) {
  const { next, opened, moments, teaching, teacher } = view
  return (
    <div className="flex flex-col gap-2 text-xs">
      {next && (
        <p>
          <span className="font-semibold text-amber">
            Level {next.level}: {next.name}.
          </span>{' '}
          <span className="text-muted">{next.description}</span>
        </p>
      )}
      {teacher && <p className="text-muted">Learns from {teacher}.</p>}
      {teaching && <TeachingSelect name={name} teaching={teaching} onTeach={onTeach} />}
      {opened.length > 0 && (
        <details>
          <summary className="cursor-pointer rounded py-1 hover:bg-raised" {...topicHint('levelRewards')}>
            <span className="font-semibold">Opened by level</span>{' '}
            <span className="text-muted">
              {opened.length}
              {moments &&
                `, ${moments.count.toLocaleString('en-US')} special moments so far, ${formatPercent(moments.chance, 0)} chance each time`}
            </span>
          </summary>
          <ul className="mt-2 divide-y divide-line rounded border border-line px-3">
            {opened.map((reward) => (
              <li key={reward.key} className="py-2">
                <div>
                  {reward.name} <span className="text-muted">level {reward.level}</span>
                </div>
                <p className="text-muted">{reward.description}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

interface TeachingSelectProps extends Pick<GrowthProps, 'name' | 'onTeach'> {
  teaching: NonNullable<GrowthView['teaching']>
}

function TeachingSelect({ name, teaching, onTeach }: TeachingSelectProps) {
  const id = useId()
  const { studentId, students, xpMult } = teaching
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <label htmlFor={id} className="w-28 shrink-0 text-muted">Teaches</label>
      <select
        id={id}
        value={studentId ?? ''}
        disabled={students.length === 0}
        aria-label={`Who ${name} teaches`}
        onChange={(event) => onTeach(event.target.value || null)}
        className="rounded border border-line bg-raised px-2 py-1.5 disabled:opacity-50"
      >
        <option value="">Nobody</option>
        {students.map((student) => (
          <option key={student.id} value={student.id}>
            {student.name}, level {student.level}
          </option>
        ))}
      </select>
      <span className="text-muted">
        {students.length === 0
          ? 'Needs a colleague with the same job and a lower level'
          : `Student gets ${Math.round(xpMult * 10) / 10} times the XP, own work suffers a little`}
      </span>
    </div>
  )
}
