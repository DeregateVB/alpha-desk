import { TEAM_GROWTH_YEARS, WORKER_WAGE_ANNUAL } from '../data/config'
import { TRAINED_HIRES } from '../data/skillCurves'
import { WORKER_TIERS } from '../data/workers'
import type { CompanyState, DepartmentId, FactoryState, GameState, KeyPerson } from '../types/game'
import { getResults } from './company'
import { getQuitRate } from './conditions'
import { readCurve } from './decision'
import { getCoursePrice, getOfficerSkill, getTrainedShare } from './departments'
import { getLeadership, getMainCompany } from './factory'
import { getFreight } from './freight'
import { getHandledGrowth } from './growth'
import { getInsight } from './insight'
import { getKeyPersonIn, getKeySalary, setKeyPerson } from './keyPeople'
import { getDutySkill } from './plants'
import { getResearchCost } from './research'
import { getKnownTraits } from './traits'
import { countWorkers, getPeopleNeeded } from './workforce'

/**
 * What the people of a factory are worth to it, by comparing the company with and without
 * them. Leaders of regions choose by it, and the player sees it.
 */

/** As if hiring keeps up, or a better boss would only make people stand around. */
function withEnoughWorkers(company: CompanyState): CompanyState {
  const { workers } = company
  const count = workers ? countWorkers(workers) : 0
  if (!workers || count === 0) return company
  const change = getPeopleNeeded(company) / count
  return {
    ...company,
    workers: Object.fromEntries(Object.entries(workers).map(([id, people]) => [id, people * change])),
  }
}

/** What trained people are worth on top of their wage, in wages of a newly hired one. */
const [NEW, TRAINED = NEW] = WORKER_TIERS
const TRAINED_GAIN = TRAINED.output - NEW.output - (TRAINED.wage - NEW.wage)

/**
 * What the courses of one year save in wages, in dollars. A better officer trains more people
 * for the same budget, until hardly anyone is left to train.
 */
function getCoursesWorth(company: CompanyState): number {
  const { workers, departments } = company
  let budget = departments.training?.budgetAnnual ?? 0
  if (!workers || budget <= 0) return 0
  const priceLevel = getCoursePrice(company, getSkill(company, 'training') ?? 0)
  let saved = 0
  for (const [index, tier] of WORKER_TIERS.entries()) {
    const from = WORKER_TIERS[index - 1]
    if (!from) continue
    const price = tier.courseCost * priceLevel
    const people = Math.min(workers[from.id] ?? 0, budget / price)
    budget -= people * price
    saved += people * (tier.output - from.output - (tier.wage - from.wage))
  }
  return saved * WORKER_WAGE_ANNUAL * TEAM_GROWTH_YEARS
}

/**
 * What the company is worth per year with the people it has, to compare teams. It asks the
 * normal rules, so whatever a person or a skill step changes counts by itself.
 */
export function getYearlyWorth(state: GameState, before: CompanyState): number {
  const company = withEnoughWorkers(before)
  const { factory, workers, revenueAnnual, netMargin, demandAnnual } = company
  if (!factory) return 0
  const room = Math.max(0, Math.log(demandAnnual / revenueAnnual)) || 0
  const growth = Math.min(room, getHandledGrowth(company))
  const margin = Math.max(0, netMargin) * revenueAnnual
  // Everyone who quits or joins is replaced by someone whom the hiring managers pick.
  const picked = readCurve(TRAINED_HIRES, getDutySkill(factory, 'hiring') ?? 0)
  const joining = (workers ? countWorkers(workers) : 0) * (getQuitRate(factory) + growth)
  const hires = joining * picked * TRAINED_GAIN * WORKER_WAGE_ANNUAL * TEAM_GROWTH_YEARS
  return getResults(state, company, 0).profitAnnual + margin * growth * TEAM_GROWTH_YEARS + hires + getCoursesWorth(company)
}

/** The company as if someone, or nobody, had a job. */
export const withPerson = (
  company: CompanyState,
  factory: FactoryState,
  slot: string,
  siteId: number | undefined,
  person: KeyPerson | null,
): CompanyState => ({ ...company, factory: setKeyPerson(factory, slot, siteId, person) })

/** Something about the company that people change with their work. */
interface WorkEffect {
  label: string
  isLessBetter?: boolean
  read: (state: GameState, company: CompanyState, factory: FactoryState) => number
}

const getSkill = (company: CompanyState, id: DepartmentId): number | null => {
  const department = company.departments[id]
  return department ? getOfficerSkill(company, id, department) : null
}

/** What the player sees of somebody's work. Each reads the same rule that the game uses. */
const WORK_EFFECTS: readonly WorkEffect[] = [
  { label: 'Growth it can take', read: (_state, company) => getHandledGrowth(company) },
  { label: 'Work per person', read: (_state, company) => getLeadership(company) },
  {
    label: 'Trained new people',
    read: (_state, company) => getTrainedShare(company, getSkill(company, 'hiring') ?? 0),
  },
  {
    label: 'Price of courses',
    isLessBetter: true,
    read: (_state, company) => getCoursePrice(company, getSkill(company, 'training') ?? 0),
  },
  {
    label: 'Trucks needed',
    isLessBetter: true,
    read: (_state, company, factory) => getFreight(company, factory, 1).needed,
  },
  {
    label: 'Cost of research',
    isLessBetter: true,
    read: ({ goods }, company) => {
      const [line] = company.lines
      return line ? getResearchCost(goods, company, line, getSkill(company, 'research') ?? 0) : 0
    },
  },
]

export interface WorkEffectView {
  label: string
  /** Change because of this person: -0.1 = 10% less. */
  change: number
  isGood: boolean
}

export interface PersonWork {
  /**
   * What they bring per year before their wage. Only what counts in money at once, and
   * growth that is possible now. Research, for example, pays off later.
   */
  worthAnnual: number
  /** The largest first. */
  effects: WorkEffectView[]
}

/** Per state of the company, which changes once per market day. The screen asks far more often. */
const known = new WeakMap<CompanyState, Map<string, PersonWork>>()

/**
 * What changes in the player's company because of one person. Without them, whoever is next
 * in line does the job. Null if nobody has it.
 */
export function getPersonWork(state: GameState, slot: string, siteId?: number): PersonWork | null {
  const main = getMainCompany(state)
  const person = main && getKeyPersonIn(main.factory, slot, siteId)
  if (!main || !person) return null
  // Only what the player knows of them, or the numbers would give away what is hidden.
  const traits = getKnownTraits(person, getInsight(state, person.id)).map(({ id }) => id)
  const works = known.get(main.company) ?? new Map<string, PersonWork>()
  known.set(main.company, works)
  const key = [slot, siteId, ...traits].join(':')
  const before = works.get(key)
  if (before) return before

  const company = withPerson(main.company, main.factory, slot, siteId, { ...person, traits })
  const factory = company.factory ?? main.factory
  const without = withPerson(main.company, main.factory, slot, siteId, null)
  const effects = WORK_EFFECTS.flatMap(({ label, isLessBetter = false, read }): WorkEffectView[] => {
    const alone = without.factory ? read(state, without, without.factory) : 0
    const change = read(state, company, factory) / alone - 1
    // Less than half a percent is not worth a word.
    if (!Number.isFinite(change) || Math.abs(change) < 0.005) return []
    return [{ label, change, isGood: change < 0 === isLessBetter }]
  }).sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
  const work = {
    worthAnnual: getYearlyWorth(state, company) - getYearlyWorth(state, without) + getKeySalary(person),
    effects,
  }
  works.set(key, work)
  return work
}
