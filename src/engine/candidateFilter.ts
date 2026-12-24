import type { CandidateView } from './selectors'

/** Which candidates the player wants to see. Only for the screen, so it is not in the save. */
export interface CandidateFilter {
  /** Only this kind of job, or everything but the one named after `not:`. Empty: everyone. */
  title: string
  /** The skill that has to reach `minSkill`. Empty: the one that their work needs most. */
  skill: string
  minSkill: number
  /** What they could reach, as far as anyone can tell. */
  minPotential: number
  /** Id of a perk that they are known to have. Empty: any. */
  perk: string
  onlyAffordable: boolean
  sort: CandidateSortId
}

/** The skills that the player asks about, or the ones that count most for this person. */
export const getAskedSkills = ({ skills }: CandidateView, asked: string) =>
  skills.filter(({ label, primary }) => (asked === '' ? primary : label === asked))

const getSkill = (candidate: CandidateView, asked: string): number =>
  Math.max(0, ...getAskedSkills(candidate, asked).map(({ value }) => value))

/** People from old saves have no limit at all. */
const getPotential = ({ potential }: CandidateView): number => potential?.high ?? Number.POSITIVE_INFINITY

type Compare = (a: CandidateView, b: CandidateView, filter: CandidateFilter) => number

/** The orders of the list. A new one is one entry. */
export const CANDIDATE_SORTS = [
  { id: 'price', label: 'Cheapest first', compare: (a, b) => a.hireCost - b.hireCost },
  { id: 'skill', label: 'Most skilled first', compare: (a, b, { skill }) => getSkill(b, skill) - getSkill(a, skill) },
  {
    id: 'potential',
    label: 'Most potential first',
    // Two without a limit would give no number.
    compare: (a, b) => (getPotential(a) === getPotential(b) ? 0 : getPotential(b) - getPotential(a)),
  },
  { id: 'salary', label: 'Lowest salary first', compare: (a, b) => a.salaryPerMinute - b.salaryPerMinute },
] as const satisfies readonly { id: string; label: string; compare: Compare }[]

export type CandidateSortId = (typeof CANDIDATE_SORTS)[number]['id']

export const NO_FILTER: CandidateFilter = {
  title: '',
  skill: '',
  minSkill: 0,
  minPotential: 0,
  perk: '',
  onlyAffordable: false,
  sort: 'price',
}

export const NOT = 'not:'

const fits = (title: string, wanted: string): boolean =>
  wanted === '' || (wanted.startsWith(NOT) ? title !== wanted.slice(NOT.length) : title === wanted)

/** Those who fit, in the order that the player wants. */
export function filterCandidates(candidates: readonly CandidateView[], filter: CandidateFilter): CandidateView[] {
  const { title, skill, minSkill, minPotential, perk, onlyAffordable } = filter
  const sort = CANDIDATE_SORTS.find(({ id }) => id === filter.sort) ?? CANDIDATE_SORTS[0]
  return candidates
    .filter(
      (candidate) =>
        fits(candidate.title, title) &&
        getSkill(candidate, skill) >= minSkill &&
        getPotential(candidate) >= minPotential &&
        (perk === '' || candidate.traits.traits.some(({ id }) => id === perk)) &&
        (!onlyAffordable || candidate.canHire),
    )
    .sort((a, b) => (sort.compare as Compare)(a, b, filter))
}

export interface FilterOptions {
  titles: string[]
  skills: string[]
  perks: { id: string; name: string }[]
}

/** What can be picked. Only what some candidate has, so that no choice is empty from the start. */
export function getFilterOptions(candidates: readonly CandidateView[]): FilterOptions {
  const perks = new Map(candidates.flatMap(({ traits }) => traits.traits.map(({ id, name }) => [id, name] as const)))
  return {
    titles: [...new Set(candidates.map(({ title }) => title))].sort(),
    skills: [...new Set(candidates.flatMap(({ skills }) => skills.map(({ label }) => label)))],
    perks: [...perks].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
  }
}

/** Leaves out what nobody in this list could fulfil, such as a skill of another job. */
export const fitToOptions = (filter: CandidateFilter, { titles, skills, perks }: FilterOptions): CandidateFilter => ({
  ...filter,
  title: titles.includes(filter.title.replace(NOT, '')) ? filter.title : '',
  skill: skills.includes(filter.skill) ? filter.skill : '',
  perk: perks.some(({ id }) => id === filter.perk) ? filter.perk : '',
})
