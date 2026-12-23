import { useId, useState } from 'react'
import type { RuleField } from '../engine/selectors'

const PREFIX: Partial<Record<RuleField['unit'], string>> = { money: '$' }
const SUFFIX: Partial<Record<RuleField['unit'], string>> = { percent: '%', days: 's' }

interface NumberFieldProps {
  field: RuleField
  onCommit: (value: number) => void
}

/** Keeps what is being typed to itself until Enter or a click elsewhere. */
export function NumberField({ field, onCommit }: NumberFieldProps) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)

  const commit = () => {
    if (draft === null) return
    setDraft(null)
    if (draft.trim() !== '' && Number(draft) !== field.value) onCommit(Number(draft))
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs text-muted">{field.label}</label>
      <div className="flex items-center gap-1.5 text-xs">
        {PREFIX[field.unit]}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={field.min}
          max={field.max}
          step={field.step}
          value={draft ?? field.value}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit()
            if (event.key === 'Escape') setDraft(null)
          }}
          className={`h-8 rounded border border-line bg-raised px-2 tabular-nums ${field.unit === 'money' ? 'w-28' : 'w-16'}`}
        />
        <span className="text-muted">{SUFFIX[field.unit]}</span>
      </div>
    </div>
  )
}
