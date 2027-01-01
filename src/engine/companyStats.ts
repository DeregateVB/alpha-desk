import { TICKS_PER_DAY, TICKS_PER_SECOND } from '../data/config'
import { VISIT_KINDS } from '../data/groupVisits'
import { PERKS_BY_ID } from '../data/perks'
import type {
  CompanyId,
  CompanyModifiers,
  CompanyState,
  FactoryModifiers,
  FactorySite,
  GameState,
  KeyPerson,
  StaffTaskId,
  VisitTaskId,
} from '../types/game'
import { getBigOrderChance, getShiftOutput } from './bigOrders'
import { getCoursePrice, getOfficerSkill, getTrainedShare } from './departments'
import { getLeadership, getMainCompany, getPlantLeadership } from './factory'
import { getFreight } from './freight'
import { getTask, getVisitChance, getVisitStrength } from './groupVisitStage'
import { getHandledGrowth } from './growth'
import { asKnown, getInsightShare, getTalkDays } from './insight'
import { getHandledLines } from './handledLines'
import { isFeatureOn } from './switches'
import { findSeatSite, getKeyPersonIn, getKeySalary, getKeyXp, getPlantModifiers, isPlantSlot } from './keyPeople'
import {
  getCostLevel,
  getManagementModifiers,
  getYearlyWorth as getSubsidiaryWorth,
  withPerson as withManager,
} from './management'
import { getPersonModifiers } from './person'
import { getMainSite, getPlantName } from './plants'
import { getRegionSites, getSlotRegion } from './regions'
import { getResearchCost } from './research'
import { COMPANY_BONUS_LABELS, FACTORY_BONUS_LABELS } from './selectors'
import { canDo } from './staffTasks'
import { toggleKeyItem } from './actions/staff'
import { explainStat, getStatChanges, PERK_KINDS, type Layer, type Stat, type StatChange, type StatsView } from './stats'
import { getSupplies } from './subsidiaries'
import { getTalentChance } from './talents'
import { getYearlyWorth, withPerson } from './teamWorth'

/**
 * The stats of the people in the player's company and its subsidiaries, found in the same
 * way as in `stats.ts`: every stat is read without the person, then with their skill, then
 * with one more perk each time. So the page shows what they change next to everybody else.
 */

interface Scene {
  state: GameState
  company: CompanyState
  /** Of whoever is explained, with some parts still missing. In the first scene they are not there. */
  person: KeyPerson
  isThere: boolean
  /** The plant that the page is about. Undefined in a subsidiary. */
  site?: FactorySite
}

/** A stat of the company is read without the person too, and one of their own is not. */
interface CompanyStat extends Stat<Scene, KeyPerson> {
  isOwn?: boolean
  /** Shows only what they change, because the whole value is about the company. */
  isDifference?: boolean
}

const does = (task: StaffTaskId) => (person: KeyPerson) => canDo(person, task)
const everyone = () => true
const DAYS_PER_SECOND = TICKS_PER_SECOND / TICKS_PER_DAY

const getSkillOf = (company: CompanyState, id: 'hiring' | 'training' | 'research'): number => {
  const department = company.departments[id]
  return department ? getOfficerSkill(company, id, department) : 0
}

/** Their wage is a stat of its own, so it does not count here. */
const getWage = ({ person, isThere }: Scene): number => (isThere ? getKeySalary(person) : 0)

const readResearch = ({ state, company }: Scene): number => {
  const [line] = company.lines
  return line ? getResearchCost(state.goods, company, line, getSkillOf(company, 'research')) : 0
}

/** Everyone who learns in the company has these. */
const PERSON_STATS: readonly CompanyStat[] = [
  {
    id: 'skill',
    label: 'Skill',
    group: 'person',
    unit: 'skill',
    has: everyone,
    isOwn: true,
    read: ({ person }) => person.skill,
    says: () => 'Out of 99. It counts in everything they do and decide.',
  },
  {
    id: 'xp',
    label: 'XP',
    group: 'person',
    unit: 'xp',
    has: everyone,
    isOwn: true,
    read: ({ person }) => getKeyXp(person) * DAYS_PER_SECOND,
    says: () => 'While there is work to learn from.',
  },
  {
    id: 'salary',
    label: 'Wage',
    group: 'person',
    unit: 'annual',
    isLessBetter: true,
    has: everyone,
    isOwn: true,
    read: ({ person }) => getKeySalary(person),
    says: () => 'Before what others in the team do to all wages.',
  },
]

const GROWTH: CompanyStat = {
  id: 'growth',
  label: 'Growth it can take',
  group: 'work',
  unit: 'growth',
  has: everyone,
  read: ({ company }) => getHandledGrowth(company),
  says: () => 'The company loses trust when it grows faster than this.',
}

const RESEARCH: CompanyStat = {
  id: 'research',
  label: 'Cost of the next quality level',
  group: 'work',
  unit: 'money',
  isLessBetter: true,
  has: everyone,
  read: readResearch,
  says: () => 'All the research it takes, from the first dollar to the last.',
}

/** The most important first. To add one, append it. Those that somebody does not change are left out. */
const FACTORY_STATS: readonly CompanyStat[] = [
  {
    id: 'worth',
    label: 'Worth to the company',
    group: 'work',
    unit: 'annual',
    has: everyone,
    isDifference: true,
    read: (scene) => getYearlyWorth(scene.state, scene.company) + getWage(scene),
    says: () => 'What the company makes more because of them, before their wage. Research counts later, once it pays off.',
  },
  {
    id: 'leadership',
    label: 'Work per person',
    group: 'work',
    unit: 'share',
    has: everyone,
    read: ({ company, site }) =>
      site && company.factory ? getPlantLeadership(company.factory, site) : getLeadership(company),
    says: () => 'How much workers get done, next to a normal boss.',
  },
  {
    id: 'handledLines',
    label: 'Lines that run well',
    group: 'work',
    unit: 'count',
    has: everyone,
    read: ({ company, site }) =>
      site && company.factory && isFeatureOn('handledLines') ? getHandledLines(company.factory, site) : 0,
    says: () => 'With more lines than this, everyone at the plant gets less done. It grows with the level.',
  },
  GROWTH,
  {
    id: 'trained',
    label: 'Trained new people',
    group: 'work',
    unit: 'share',
    has: everyone,
    read: ({ company }) => getTrainedShare(company, getSkillOf(company, 'hiring')),
    says: (value) => `Of 100 new workers, ${Math.round(value * 100)} need no course any more.`,
  },
  {
    id: 'courses',
    label: 'Price of courses',
    group: 'work',
    unit: 'share',
    isLessBetter: true,
    has: everyone,
    read: ({ company }) => getCoursePrice(company, getSkillOf(company, 'training')),
    says: () => 'Next to the usual price. Cheaper ones train more people for the same budget.',
  },
  {
    id: 'trucks',
    label: 'Trucks needed',
    group: 'work',
    unit: 'count',
    isLessBetter: true,
    has: everyone,
    read: ({ company }) => (company.factory ? getFreight(company, company.factory, 1).needed : 0),
    says: () => 'To ship everything that customers order now.',
  },
  RESEARCH,
  {
    id: 'bigOrder',
    label: 'Finds a big order',
    group: 'work',
    unit: 'days',
    isLessBetter: true,
    has: does('bigOrder'),
    isOwn: true,
    read: ({ person }) => 1 / getBigOrderChance(person),
    says: () => 'About this often, while the plant has lines to spare. They still have to agree on it.',
  },
  {
    id: 'shift',
    label: 'Output of an extra shift',
    group: 'work',
    unit: 'share',
    has: does('extraShift'),
    isOwn: true,
    read: ({ person }) => getShiftOutput(person),
    says: () => 'On top of what the lines make, when a big order would be late.',
  },
  {
    id: 'talent',
    label: 'Finds a talent',
    group: 'work',
    unit: 'days',
    isLessBetter: true,
    opensLater: true,
    has: does('findTalent'),
    isOwn: true,
    read: ({ state }) => {
      const chance = getTalentChance(state)
      return chance > 0 ? 1 / chance : 0
    },
    says: (value) => (value > 0 ? 'About this often, among the workers in their courses.' : 'It takes workers and a budget for training.'),
  },
  {
    id: 'talk',
    label: 'Found out per talk',
    group: 'work',
    unit: 'days',
    has: does('meetWorkers'),
    isOwn: true,
    read: ({ person }) => getTalkDays(person.skill, getPersonModifiers(person).insightMult),
    says: () => 'One talk tells as much about a person as working with them for this long.',
  },
  ...PERSON_STATS,
]

const SUBSIDIARY_STATS: readonly CompanyStat[] = [
  {
    id: 'worth',
    label: 'Worth to the company',
    group: 'work',
    unit: 'annual',
    has: ({ role }) => role !== 'ceo',
    isDifference: true,
    read: (scene) => getSubsidiaryWorth(scene.state, scene.company) + getWage(scene),
    says: () => 'What the company makes more because of them, before their wage. Research counts later, once it pays off.',
  },
  {
    id: 'costs',
    label: 'Cost of making its products',
    group: 'work',
    unit: 'share',
    isLessBetter: true,
    has: everyone,
    read: ({ company }) => getCostLevel(company),
    says: () => 'Next to a usual company.',
  },
  GROWTH,
  RESEARCH,
  {
    id: 'supply',
    label: 'Saved on what you buy there',
    group: 'work',
    unit: 'annual',
    has: does('pickTeam'),
    isOwn: true,
    read: ({ state, company }) => {
      const owner = company.ownerId === null ? undefined : state.companies[company.ownerId]
      return owner ? getSupplies(owner, company).reduce((sum, { savedAnnual }) => sum + savedAnnual, 0) : 0
    },
    says: () => 'If your company buys everything here that it can.',
  },
  {
    id: 'visit',
    label: 'Visits another company',
    group: 'work',
    unit: 'days',
    isLessBetter: true,
    has: (person) => getTask(person) !== undefined,
    isOwn: true,
    read: ({ person }) => 1 / getVisitChance(person),
    says: () => 'About this often, if another company of your group needs help.',
  },
  ...(Object.keys(VISIT_KINDS) as VisitTaskId[]).map((task): CompanyStat => ({
    id: `visit-${task}`,
    label: `Help on a visit: ${VISIT_KINDS[task].what.toLowerCase()}`,
    group: 'work',
    unit: 'share',
    has: does(task),
    isOwn: true,
    read: ({ person }) => getVisitStrength(task, person),
    says: () => 'How much it changes there while they stay.',
  })),
  ...PERSON_STATS,
]

/** Bonuses of which less is better, because they are costs. */
const COSTS: ReadonlySet<keyof FactoryModifiers | keyof CompanyModifiers> = new Set([
  'lineUpkeepMult', 'siteUpkeepMult', 'buildTimeMult', 'keySalaryMult', 'workerWageMult', 'hireCostMult',
  'coursePriceMult', 'freightNeedMult', 'researchPriceMult', 'catchUpPriceMult', 'costMult', 'teamWageMult',
] as const)

/** One stat for each kind of bonus, so a new kind is on the page by itself. */
function toStats<K extends keyof FactoryModifiers | keyof CompanyModifiers>(
  labels: Readonly<Record<K, string>>,
  read: (scene: Scene) => Readonly<Record<K, number>> | null,
): CompanyStat[] {
  return (Object.keys(labels) as K[]).map((key) => ({
    id: `bonus-${key}`,
    label: labels[key],
    group: 'firm',
    unit: 'change',
    isLessBetter: COSTS.has(key),
    has: everyone,
    read: (scene) => (read(scene)?.[key] ?? 1) - 1,
  }))
}

const FACTORY_BONUSES = toStats(FACTORY_BONUS_LABELS, ({ company: { factory }, site }) =>
  factory && site ? getPlantModifiers(factory, site) : null)
const COMPANY_BONUSES = toStats(COMPANY_BONUS_LABELS, ({ company }) => getManagementModifiers(company))

/** Puts the page together. `place` gives the scene with somebody, or with nobody, in the job. */
function view(
  state: GameState,
  member: KeyPerson,
  more: readonly string[],
  stats: readonly CompanyStat[],
  place: (person: KeyPerson | null) => Omit<Scene, 'person' | 'isThere'>,
  bonusTitle: string,
  canBeEmpty = true,
): StatsView {
  // Only what the player knows of them, or the numbers would give away what is hidden.
  const { traits = [], perks: own } = asKnown(state, member)
  const perks = [...own, ...more]
  const bare: KeyPerson = { ...member, traits: [], perks: [] }
  const skill = `Skill ${Math.round(member.skill)}`
  const put = (person: KeyPerson): Scene => ({ ...place(person), person, isThere: true })
  const layers: Layer<Scene>[] = [
    { label: skill, kind: 'Experience', add: () => put(bare) },
    ...[...traits, ...perks].flatMap((id): Layer<Scene>[] => {
      const perk = PERKS_BY_ID.get(id)
      if (!perk) return []
      const add = ({ person }: Scene) =>
        put(perk.kind === 'trait'
          ? { ...person, traits: [...(person.traits ?? []), id] }
          : { ...person, perks: [...person.perks, id] })
      return [{ label: perk.name, kind: PERK_KINDS[perk.kind], add }]
    }),
  ]
  const scenes: Scene[] = [{ ...place(canBeEmpty ? null : bare), person: bare, isThere: !canBeEmpty }]
  for (const { add } of layers) scenes.push(add(scenes.at(-1) as Scene))

  const views = stats
    .filter(({ has }) => has(member))
    .map((stat) => {
      const shown = stat.isOwn || !canBeEmpty
        ? explainStat(stat, scenes.slice(1), layers.slice(1), 'On their own', skill)
        : explainStat(stat, scenes, layers, 'Without them', 'Others do it as well as they can')
      return { stat, shown }
    })
    // Most people change only a few things about the company.
    .filter(({ stat, shown }) => stat.isOwn || shown.sources.length > 0)
    // Of a whole company, only the part that is due to them says something.
    .map(({ stat, shown }) => (stat.isDifference ? { ...shown, start: 0, value: shown.value - shown.start } : shown))
  return {
    id: member.id,
    name: member.name,
    titles: { work: 'At work', person: 'The person', firm: bonusTitle },
    stats: views,
    known: getInsightShare(state, member.id),
    proof: [],
    learned: [],
  }
}

/** All stats of someone who runs the player's factory. Null if nobody has the job. */
export function getKeyStatsView(state: GameState, slot: string, siteId?: number, more: readonly string[] = []): StatsView | null {
  const main = getMainCompany(state)
  const member = main && getKeyPersonIn(main.factory, slot, siteId)
  if (!main || !member) return null
  const { id, company, factory } = main
  const region = getSlotRegion(slot)
  const plant = isPlantSlot(slot)
    ? findSeatSite(factory, siteId)
    : region ? getRegionSites(factory, region)[0] : getMainSite(factory)
  const place = (person: KeyPerson | null) => {
    const next = withPerson(company, factory, slot, siteId, person)
    return {
      state: { ...state, companies: { ...state.companies, [id]: next } },
      company: next,
      site: next.factory?.sites.find((site) => site.id === plant?.id),
    }
  }
  const where = plant && isPlantSlot(slot)
    ? getPlantName(plant)
    : region ? `every plant in the ${region.name}` : 'every plant'
  return view(state, member, more, [...FACTORY_STATS, ...FACTORY_BONUSES], place, `Bonuses in ${where}, the whole team included`)
}

/** All stats of someone who runs a subsidiary: the CEO, or a head if `postId` names a job. */
export function getManagerStatsView(
  state: GameState,
  companyId: CompanyId,
  postId: string | null,
  more: readonly string[] = [],
): StatsView | null {
  const company = state.companies[companyId]
  const management = company?.management
  const member = postId === null ? management?.ceo : management?.team[postId]
  if (!company || !management || !member) return null
  const place = (person: KeyPerson | null) => ({
    state,
    company: postId !== null
      ? withManager(company, management, postId, person)
      : { ...company, management: { ...management, ceo: person ?? management.ceo } },
  })
  // There is always a CEO, so theirs start with somebody of the same skill.
  return view(state, member, more, [...SUBSIDIARY_STATS, ...COMPANY_BONUSES], place, 'Bonuses here, the whole team included', postId !== null)
}

/** What using one of their items, or putting it away, would change for whoever has the job. */
export function previewKeyItem(state: GameState, slot: string, itemId: string, siteId?: number): StatChange[] {
  const result = toggleKeyItem(state, slot, itemId, siteId)
  if (!result.ok) return []
  return getStatChanges(getKeyStatsView(state, slot, siteId), getKeyStatsView(result.state, slot, siteId))
}
