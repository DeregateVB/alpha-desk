import {
  DAYS_PER_YEAR,
  LOAN_INTEREST_ANNUAL,
  MAX_SKILL,
  MIN_SKILL,
  PACE_WEAR,
  SIDE_JOB_SKILL,
  TICKS_PER_DAY,
} from '../data/config'
import { INDUSTRIES, INDUSTRIES_BY_ID } from '../data/industries'
import { KEY_POSTS } from '../data/keyPeople'
import { SITE_TIERS, SITE_TIERS_BY_ID } from '../data/sites'
import { LEADERSHIP } from '../data/skillCurves'
import type {
  CompanyId,
  CompanyState,
  FactoryDuty,
  KeyPerson,
  FactorySite,
  FactoryState,
  GameState,
  IndustryDefinition,
  SiteTier,
} from '../types/game'
import type { CompanyEffects } from './companyEffects'
import { readCurve } from './decision'
import { getFactoryModifiers, getKeySalary } from './keyPeople'
import { getControl } from './ownership'

/**
 * Facts about sites, production lines and the people who run them. Any company can
 * have a factory. What happens over time is in `factoryStage.ts`.
 */

export const createFactory = ({ id, foundingLoan }: IndustryDefinition): FactoryState => ({
  industryId: id,
  sites: [],
  manager: null,
  keyPeople: {},
  loan: foundingLoan,
  freight: [],
  pace: 1,
})

export const getIndustry = ({ industryId }: FactoryState): IndustryDefinition =>
  INDUSTRIES_BY_ID.get(industryId) ?? INDUSTRIES[0]

export const getSiteTier = ({ tierId }: FactorySite): SiteTier =>
  SITE_TIERS_BY_ID.get(tierId) ?? SITE_TIERS[0]

/** How many lines fit on a site in total. Upgrades of a site go in here. */
export const getLineSlots = (factory: FactoryState, tier: SiteTier): number =>
  Math.floor(tier.area / getIndustry(factory).line.area)

/** Finished lines and those being built. */
export const countAllLines = ({ lines, building }: FactorySite): number => lines + building.length

export const countLines = ({ sites }: FactoryState): number =>
  sites.reduce((sum, { lines }) => sum + lines, 0)

export const getPermitDays = (factory: FactoryState, tier: SiteTier): number =>
  Math.round(tier.permitDays * getIndustry(factory).permitTimeMult)

/** What the lines can make in a year at the current pace, at normal prices. */
export const getLineOutput = (factory: FactoryState): number =>
  countLines(factory) *
  getIndustry(factory).line.revenueAnnual *
  factory.pace *
  getFactoryModifiers(factory).lineOutputMult

export const getLineUpkeep = (factory: FactoryState): number =>
  countLines(factory) *
  getIndustry(factory).line.upkeepAnnual *
  factory.pace ** PACE_WEAR *
  getFactoryModifiers(factory).lineUpkeepMult

/** What a factory costs per year besides its products. */
export function getFactoryCosts(factory: FactoryState) {
  const { siteUpkeepMult, keySalaryMult } = getFactoryModifiers(factory)
  const pay = (people: KeyPerson[]) =>
    people.reduce((sum, person) => sum + getKeySalary(person), 0) * keySalaryMult
  return {
    sites:
      siteUpkeepMult *
      factory.sites.reduce(
        (sum, site) => sum + (site.status === 'open' ? getSiteTier(site).upkeepAnnual : 0),
        0,
      ),
    lines: getLineUpkeep(factory),
    manager: pay(factory.manager ? [factory.manager] : []),
    keyPeople: pay(Object.values(factory.keyPeople)),
    interest: factory.loan * LOAN_INTEREST_ANNUAL,
  }
}

/** The effect source of factories. See `companyEffects.ts`. */
export function getFactoryEffects({
  factory,
  revenueAnnual,
}: CompanyState): Partial<CompanyEffects> {
  if (!factory) return {}
  return {
    capacity: revenueAnnual > 0 ? getLineOutput(factory) / revenueAnnual : 1,
    overheadAnnual: Object.values(getFactoryCosts(factory)).reduce((sum, cost) => sum + cost, 0),
  }
}

/** Who has the job that a duty belongs to. Undefined: nobody, so the manager helps out. */
const getKeyPerson = ({ keyPeople }: FactoryState, duty: FactoryDuty): KeyPerson | undefined => {
  const post = KEY_POSTS.find(({ id, duties }) => duties.includes(duty) && keyPeople[id])
  return post && keyPeople[post.id]
}

/** How well a duty is done. Null if there is nobody at all. */
export function getDutySkill(factory: FactoryState, duty: FactoryDuty): number | null {
  const person = getKeyPerson(factory, duty)
  if (person) return person.skill
  if (!factory.manager) return null
  const skill = factory.manager.skill * SIDE_JOB_SKILL * getFactoryModifiers(factory).sideJobMult
  return Math.min(MAX_SKILL, Math.max(MIN_SKILL, skill))
}

/** How much ordinary workers get done, compared with normal. */
export function getLeadership({ factory }: CompanyState): number {
  const skill = factory ? getDutySkill(factory, 'leadership') : null
  return (skill === null ? 1 : readCurve(LEADERSHIP, skill)) * getFactoryModifiers(factory).workMult
}

export const daysUntil = (state: Pick<GameState, 'tick'>, tick: number): number =>
  Math.max(0, Math.ceil((tick - state.tick) / TICKS_PER_DAY))

export const perDay = (annual: number): number => annual / DAYS_PER_YEAR

/** The company that the player runs in detail, with its factory. Null before it is founded. */
export function getMainCompany(
  state: Pick<GameState, 'companies'>,
): { id: CompanyId; company: CompanyState; factory: FactoryState } | null {
  for (const [id, company] of Object.entries(state.companies)) {
    if (company.factory && getControl(state.companies, id) === 'main') {
      return { id, company, factory: company.factory }
    }
  }
  return null
}
