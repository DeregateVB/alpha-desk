import { useId, useState, type ReactNode } from 'react'
import {
  CANDIDATE_SORTS,
  NO_FILTER,
  NOT,
  type CandidateFilter,
  type CandidateSortId,
  type FilterOptions,
} from '../engine/candidateFilter'

const FIELD = 'h-8 rounded border border-line bg-raised px-2'
/** Steps of a list are enough, and quicker than typing on a phone. */
const LEVELS = [20, 30, 40, 50, 60, 70, 80, 90]

interface CandidateFiltersProps {
  filter: CandidateFilter
  options: FilterOptions
  /** How many fit, and of how many. */
  shown: number
  total: number
  onChange: (filter: CandidateFilter) => void
}

/** Which candidates are in the list, and in which order. */
export function CandidateFilters({ filter, options, shown, total, onChange }: CandidateFiltersProps) {
  const set = (change: Partial<CandidateFilter>) => onChange({ ...filter, ...change })
  const isFiltered = shown < total
  // Only at first. After that it stays as the player leaves it.
  const [startsOpen] = useState(isFiltered)
  return (
    <details open={startsOpen} className="rounded border border-line bg-panel text-xs">
      <summary className="cursor-pointer px-3 py-2">
        <span className="font-semibold">Filter and sort</span>{' '}
        <span className={isFiltered ? 'text-amber' : 'text-muted'}>{isFiltered ? `${shown} of ${total}` : 'Everyone'}</span>
      </summary>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3 border-t border-line p-3">
        <Choice label="Kind" value={filter.title} onChange={(title) => set({ title })}>
          <option value="">All kinds</option>
          {options.titles.map((title) => <option key={title} value={title}>{title}</option>)}
          {options.titles.length > 1 &&
            options.titles.map((title) => <option key={title} value={NOT + title}>No {title}</option>)}
        </Choice>
        <Choice label="Skill" value={filter.skill} onChange={(skill) => set({ skill })}>
          <option value="">Main skill</option>
          {options.skills.map((skill) => <option key={skill} value={skill}>{skill}</option>)}
        </Choice>
        <Level label="Skill at least" value={filter.minSkill} onChange={(minSkill) => set({ minSkill })} />
        <Level label="Could reach" value={filter.minPotential} onChange={(minPotential) => set({ minPotential })} />
        <Choice label="Perk" value={filter.perk} onChange={(perk) => set({ perk })}>
          <option value="">Any or none</option>
          {options.perks.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </Choice>
        <Choice label="Order" value={filter.sort} onChange={(sort) => set({ sort: sort as CandidateSortId })}>
          {CANDIDATE_SORTS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </Choice>
        <label className="flex h-8 items-center gap-1.5">
          <input
            type="checkbox"
            checked={filter.onlyAffordable}
            onChange={(event) => set({ onlyAffordable: event.target.checked })}
            className="accent-amber"
          />
          I can hire them now
        </label>
        <button
          type="button"
          onClick={() => onChange(NO_FILTER)}
          className="h-8 rounded border border-line px-3 hover:bg-raised"
        >
          Show everyone
        </button>
      </div>
    </details>
  )
}

interface ChoiceProps {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}

function Choice({ label, value, onChange, children }: ChoiceProps) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-muted">{label}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className={FIELD}>
        {children}
      </select>
    </div>
  )
}

function Level({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <Choice label={label} value={String(value)} onChange={(text) => onChange(Number(text))}>
      <option value="0">Any</option>
      {LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
    </Choice>
  )
}
