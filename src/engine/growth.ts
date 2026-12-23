import {
  AGILE_BELOW,
  BOLD_STRENGTH,
  DAYS_PER_YEAR,
  FIRST_LEADER_RATE,
  GROWTH_SPEED,
  LEADER_CHANGE_RATE,
  LEADER_FAILURE_RATE,
  LEADER_SKILL_MEAN,
  LEADER_SKILL_SPREAD,
  LEADER_STRENGTH,
  MAX_GROWTH,
  MAX_SKILL,
  MIN_SKILL,
  ON_SITE_HANDLING,
  OUTSIDE_RIVALS,
  SHRINK_EFFORT,
  SHRINK_SPEED,
  SMALL_AGILITY,
  STOCK_FAME_STRENGTH,
  STRAIN_GAIN,
  STRAIN_RECOVERY,
  STRAIN_TRUST_LOSS,
  TICKS_PER_DAY,
  TRUST_SPEED,
  TRUST_STRENGTH,
} from '../data/config'
import { GOODS_BY_ID } from '../data/goods'
import { HANDLED_GROWTH } from '../data/skillCurves'
import type {
  CompanyId,
  CompanyLeader,
  CompanyState,
  FactoryState,
  GameModifiers,
  GameState,
} from '../types/game'
import { getBrandStrength } from './brand'
import { readCurve } from './decision'
import { getMainGood } from './goods'
import { record } from './journal'
import { getPlantModifiers } from './keyPeople'
import { getMarket } from './listings'
import { getRegime } from './macro'
import { getDutySkill, getManagementModifiers } from './management'
import { getControl } from './ownership'
import { averageOverPlants, getPlantLead } from './plants'
import { getQualityStrength } from './quality'
import { forkRng, nextGaussian, nextUniform } from './rng'
import { getHeldShare } from './supply'

/**
 * Why companies grow and shrink. Customers decide what a company could sell, by how
 * strong it is next to its rivals. Its revenue follows, and changing faster than the
 * team can handle causes strain. Strain costs money and customers, so growth that
 * was not healthy takes itself back.
 */

/**
 * What makes customers prefer a company, as a log: 0.1 = about 10% more sales. To let
 * prices win customers, add a source.
 */
type StrengthSource = (company: CompanyState, id: CompanyId, state: GameState) => number

const AVERAGE_SKILL = (MIN_SKILL + MAX_SKILL) / 2

const leaderStrength: StrengthSource = ({ leader }) =>
  leader ? LEADER_STRENGTH * (leader.skill / AVERAGE_SKILL - 1) : 0

/** Bold leaders promise a lot. Whether the team can keep up is another matter. */
const salesStrength: StrengthSource = ({ leader }) =>
  leader ? BOLD_STRENGTH * (2 * leader.boldness - 1) : 0

const trustStrength: StrengthSource = ({ trust }) => TRUST_STRENGTH * (trust - 1)

/**
 * Everyone talks about a stock that is hard to get. This counts the shares that are held
 * and never the price, or orders and price could push each other up without end.
 */
const stockStrength: StrengthSource = (_company, id, state) => {
  const def = getMarket(state).byId.get(id)
  return def ? STOCK_FAME_STRENGTH * getHeldShare(state, def) : 0
}

/** Compared with others who make the same, so industries with several goods stay fair. */
const qualityStrength: StrengthSource = ({ lines }, _id, { goods }) =>
  lines.reduce((sum, line) => sum + line.share * getQualityStrength(goods, line), 0)

const STRENGTH_SOURCES: readonly StrengthSource[] = [
  qualityStrength,
  leaderStrength,
  salesStrength,
  trustStrength,
  getBrandStrength,
  stockStrength,
]

const getStrength: StrengthSource = (company, id, state) =>
  STRENGTH_SOURCES.reduce((sum, source) => sum + source(company, id, state), 0)

/** Companies in the same industry compete. */
function getIndustry(company: CompanyState): string {
  const goodId = getMainGood(company)
  if (!goodId) return ''
  return GOODS_BY_ID.get(goodId)?.sector ?? goodId
}

/**
 * What each company could sell per year right now. Looks at all companies once, then
 * answers for each. What one wins by being strong, its rivals lose.
 */
export function getDemand(state: GameState): (company: CompanyState, id: CompanyId) => number {
  // Small companies hardly bother the large ones, however many there are.
  const getWeight = ({ revenueAnnual }: CompanyState) => Math.min(1, revenueAnnual / AGILE_BELOW)
  const industries = new Map<string, { sum: number; count: number }>()
  for (const [id, company] of Object.entries(state.companies)) {
    const industry = getIndustry(company)
    const { sum, count } = industries.get(industry) ?? { sum: 0, count: OUTSIDE_RIVALS }
    const weight = getWeight(company)
    industries.set(industry, {
      sum: sum + weight * getStrength(company, id, state),
      count: count + weight,
    })
  }
  const { demandMult } = getRegime(state)
  return (company, id) => {
    const rivals = industries.get(getIndustry(company))
    const lead = getStrength(company, id, state) - (rivals ? rivals.sum / rivals.count : 0)
    return company.demandAnnual * demandMult * Math.exp(lead)
  }
}

/** Small teams change faster. 1 from `AGILE_BELOW` on. */
const getAgility = ({ revenueAnnual }: CompanyState): number =>
  1 + SMALL_AGILITY * Math.max(0, Math.log10(AGILE_BELOW / revenueAnnual))

const getFactoryHandling = (factory: FactoryState): number =>
  averageOverPlants(
    factory,
    (site) =>
      readCurve(HANDLED_GROWTH, getPlantLead(factory, site)?.skill ?? MIN_SKILL) *
      getPlantModifiers(factory, site).growthMult,
  ) ?? readCurve(HANDLED_GROWTH, MIN_SKILL)

/** The growth per year that a company can take. In a factory it depends on who runs each plant. */
export const getHandledGrowth = (company: CompanyState): number =>
  company.factory
    ? getFactoryHandling(company.factory) * ON_SITE_HANDLING
    : readCurve(
        HANDLED_GROWTH,
        getDutySkill(company, 'growth') ?? company.leader?.skill ?? AVERAGE_SKILL,
      ) *
      getAgility(company) *
      getManagementModifiers(company).growthMult

/** The change per year that the company goes for, as a log, and what it can handle. */
export function getPace(company: CompanyState, demand: number): { pace: number; handled: number } {
  const { leader, revenueAnnual } = company
  const handled = getHandledGrowth(company)
  const gap = Math.log(demand / revenueAnnual)
  if (!Number.isFinite(gap)) return { pace: 0, handled }
  if (gap <= 0) return { pace: gap * SHRINK_SPEED, handled }
  const wanted = Math.min(MAX_GROWTH, gap * GROWTH_SPEED)
  // A careful leader turns orders down, a bold one takes them all.
  const extra = Math.max(0, wanted - handled) * (leader?.boldness ?? 0)
  return { pace: Math.min(wanted, handled) + extra, handled }
}

/** One market day. Scouting looks ahead with it too. */
export function growCompany(company: CompanyState, demand: number): CompanyState {
  const { pace, handled } = getPace(company, demand)
  // Letting people go is easier than finding and teaching them, but not easy.
  const effort = pace > 0 ? pace : -pace * SHRINK_EFFORT
  const excess = Math.max(0, effort - handled)
  const change = STRAIN_GAIN * excess - STRAIN_RECOVERY * company.strain
  const strain = Math.max(0, company.strain + change / DAYS_PER_YEAR)
  // Customers notice trouble late, and forgive it just as late.
  const deserved = Math.exp(-STRAIN_TRUST_LOSS * company.strain)
  const trust = company.trust + ((deserved - company.trust) * TRUST_SPEED) / DAYS_PER_YEAR
  if (pace === 0 && strain === company.strain && trust === company.trust) return company
  return {
    ...company,
    revenueAnnual: company.revenueAnnual * Math.exp(pace / DAYS_PER_YEAR),
    strain,
    trust,
  }
}

/** How likely a leader goes, per year. Boards lose patience with trouble. */
const getLeaderChangeRate = ({ leader, strain, lossDays }: CompanyState): number =>
  leader === null
    ? FIRST_LEADER_RATE
    : LEADER_CHANGE_RATE + LEADER_FAILURE_RATE * (Math.min(1, strain) + lossDays / DAYS_PER_YEAR)

export function findLeader(rngState: number): { rngState: number; leader: CompanyLeader } {
  const talent = nextGaussian(rngState)
  const nerve = nextUniform(talent.rngState)
  const skill = Math.round(LEADER_SKILL_MEAN + LEADER_SKILL_SPREAD * talent.value)
  return {
    rngState: nerve.rngState,
    leader: { skill: Math.min(MAX_SKILL, Math.max(MIN_SKILL, skill)), boldness: nerve.value },
  }
}

/**
 * Once per market day: companies grow or shrink, and boards look for new leaders. The
 * leader of a company that belongs to the player is the player's choice.
 */
export function growCompanies(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const readDemand = getDemand(state)
  const companies: Record<CompanyId, CompanyState> = {}
  const replaced: CompanyId[] = []
  const fork = forkRng(state.rngState)
  let chance = fork.own
  for (const [id, before] of Object.entries(state.companies)) {
    let company = growCompany(before, readDemand(before, id))
    if (getControl(state.companies, id) === 'other') {
      const roll = nextUniform(chance)
      chance = roll.rngState
      if (roll.value < getLeaderChangeRate(company) / DAYS_PER_YEAR) {
        const found = findLeader(chance)
        chance = found.rngState
        if (company.leader) replaced.push(id)
        company = { ...company, leader: found.leader }
      }
    }
    companies[id] = company
  }
  const { byId } = getMarket(state)
  return replaced
    .filter((id) => byId.has(id))
    .reduce<GameState>(
      (next, id) =>
        record(next, { kind: 'leaderChanged', subjectId: id, label: 'New CEO', targetId: id }),
      { ...state, companies, rngState: fork.rngState },
    )
}
