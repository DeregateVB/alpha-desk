import type { SkillView } from '../engine/selectors'
import { Meter } from './Meter'

/** The skill that grows fastest is highlighted. */
export function SkillBars({ skills }: { skills: readonly SkillView[] }) {
  return (
    <div className="mt-3 flex flex-col gap-1.5">
      {skills.map((skill) => (
        <Meter
          key={skill.label}
          label={skill.label}
          share={skill.share}
          text={skill.tier > 1 ? `${skill.value.toFixed(0)} T${skill.tier}` : skill.value.toFixed(0)}
          note={skill.note}
          tone={skill.primary ? 'amber' : 'muted'}
        />
      ))}
    </div>
  )
}
