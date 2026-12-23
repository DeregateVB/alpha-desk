import {
  LEADER_REVIEW_DAYS,
  OFFICER_CASH_SHARE,
  TEAM_GROWTH_YEARS,
  TICKS_PER_DAY,
  WORKER_WAGE_ANNUAL,
} from '../data/config'
import { KEY_POSTS } from '../data/keyPeople'
import { TRAINED_HIRES } from '../data/skillCurves'
import { WORKER_TIERS } from '../data/workers'
import type {
  CompanyState,
  FactoryManager,
  FactoryState,
  GameModifiers,
  GameState,
  KeyPerson,
  RegionDefinition,
} from '../types/game'
import { getAccount } from './accounts'
import { hireKeyPerson, hireManager, setKeySkillPlan } from './actions'
import { getKeyCandidates, getLeaderLeanings } from './candidates'
import { getResults } from './company'
import { getQuitRate } from './conditions'
import { addLeanings, decide, readCurve, type Leanings, type Option } from './decision'
import { getMainCompany } from './factory'
import { getBornTraits, getKnownTraits } from './traits'
import { getHandledGrowth } from './growth'
import { record } from './journal'
import { getInsight } from './insight'
import { createKeyPerson, getKeyHireCost, getKeyPersonIn, MANAGER_SLOT, setKeyPerson } from './keyPeople'
import { getDutySkill, getMainSite, getPlantName } from './plants'
import { getRegionSites, getRegionState, LED_REGIONS } from './regions'
import { getSkillTree } from './skillTree'
import { countWorkers, getPeopleNeeded } from './workforce'

/**
 * What the leader of a region does on their own: fills the jobs that nobody has in the
 * plants there, and plans what those people learn. They never let anyone go and never touch
 * the main plant, so the player's own choices stand. To let them do more, such as buying
 * lines, add a step to `reviewRegion`.
 */

/** Jobs that every plant has. The manager comes first, because the others work for them. */
const SLOTS: readonly string[] = [
  MANAGER_SLOT,
  ...KEY_POSTS.filter(({ scope }) => scope === 'plant').map(({ id }) => id),
]

/**
 * What a leader is drawn to. This is where leaders have a mind of their own: a wish of the
 * player, a friendship or a quarrel would each be one more source.
 */
const getLeanings = (leader: KeyPerson): Leanings => addLeanings(getLeaderLeanings(leader))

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
 * What the company is worth per year with the people it has, to compare teams. It asks the
 * normal rules, so whatever a person or a skill step changes counts by itself.
 */
function getYearlyWorth(state: GameState, before: CompanyState): number {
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
  return getResults(state, company, 0).profitAnnual + margin * growth * TEAM_GROWTH_YEARS + hires
}

/** The company as if someone had a job. */
const withPerson = (
  company: CompanyState,
  factory: FactoryState,
  slot: string,
  siteId: number,
  person: KeyPerson,
): CompanyState => ({ ...company, factory: setKeyPerson(factory, slot, siteId, person) })

interface Vacancy {
  slot: string
  siteId: number
}

/** Meets one person per grade for a job, and hires the best if that is worth the wage. */
function fillSeat(
  state: GameState,
  region: RegionDefinition,
  { slot, siteId }: Vacancy,
  leader: KeyPerson,
  rngState: number,
): { state: GameState; rngState: number } {
  const main = getMainCompany(state)
  const site = main?.factory.sites.find(({ id }) => id === siteId)
  if (!main || !site) return { state, rngState }
  const { company, factory } = main
  const budget = (getAccount(state, main.id)?.cash ?? 0) * OFFICER_CASH_SHARE
  const today = getYearlyWorth(state, company)
  const candidates = getKeyCandidates(state, slot, siteId).filter(
    (candidate) => getKeyHireCost(candidate, slot) <= budget,
  )
  const highest = Math.max(0, ...candidates.map(({ salaryAnnual }) => salaryAnnual))
  const options = candidates.map((candidate): Option<FactoryManager> => {
    // Nobody can count on what a candidate does not say.
    const born = { id: candidate.id, traits: getBornTraits({ ...candidate, role: slot }) }
    const traits = getKnownTraits(born, getInsight(state, candidate.id)).map(({ id }) => id)
    const person = createKeyPerson({ ...candidate, traits }, slot)
    const { salaryAnnual } = candidate
    const gain = getYearlyWorth(state, withPerson(company, factory, slot, siteId, person)) - today
    return {
      choice: candidate,
      value: gain - getKeyHireCost(candidate, slot),
      // The wage is clear to everyone. What someone will bring is the hard part.
      scale: Math.max(salaryAnnual, Math.abs(gain + salaryAnnual)),
      // From -1 for the cheapest person to 1 for the most expensive one.
      leans: { generous: highest > 0 ? (2 * salaryAnnual) / highest - 1 : 0 },
    }
  })
  const decision = decide(rngState, options, leader.skill, getLeanings(leader))
  const chosen = decision.picked?.choice
  if (!chosen) return { state, rngState: decision.rngState }
  const hired =
    slot === MANAGER_SLOT
      ? hireManager(state, chosen.id, siteId)
      : hireKeyPerson(state, slot, chosen.id, siteId)
  if (!hired.ok) return { state, rngState: decision.rngState }
  const label = `${leader.name} hired ${chosen.name} for ${getPlantName(site)}`
  const next = record(hired.state, { kind: 'leaderHired', subjectId: region.id, label, targetId: chosen.id })
  return planSkills(next, { slot, siteId }, leader, decision.rngState)
}

/** The branch that helps most here, as far as the leader can tell, and then the others. */
function planSkills(
  state: GameState,
  { slot, siteId }: Vacancy,
  leader: KeyPerson,
  rngState: number,
): { state: GameState; rngState: number } {
  const main = getMainCompany(state)
  const person = main && getKeyPersonIn(main.factory, slot, siteId)
  if (!main || !person) return { state, rngState }
  const { branches } = getSkillTree(person.role)
  const values = branches.map(({ steps }) => {
    const perks = [...person.perks, ...steps.map(({ id }) => id)]
    return getYearlyWorth(state, withPerson(main.company, main.factory, slot, siteId, { ...person, perks }))
  })
  const worst = Math.min(...values)
  const scale = Math.max(...values) - worst
  const decision = decide(
    rngState,
    // Above 0, because one of them has to come first.
    branches.map(({ id }, i) => ({ choice: id, value: (values[i] ?? worst) - worst + scale, scale })),
    leader.skill,
  )
  const first = decision.picked?.choice ?? branches[0]?.id
  const plan = branches.map(({ id }) => id).sort((a, b) => Number(b === first) - Number(a === first))
  const planned = setKeySkillPlan(state, slot, plan, siteId)
  return { state: planned.ok ? planned.state : state, rngState: decision.rngState }
}

function reviewRegion(state: GameState, region: RegionDefinition): GameState {
  const main = getMainCompany(state)
  const before = main && getRegionState(main.factory, region)
  const leader = before?.leader
  if (!main || !leader || state.tick < before.reviewTick) return state
  // Its own luck, so that a leader never changes the market.
  let rngState = before.rngState ?? (state.rngState ^ state.tick) >>> 0
  const mainId = getMainSite(main.factory)?.id
  for (const { id: siteId, status, lines } of getRegionSites(main.factory, region)) {
    if (status !== 'open' || lines === 0 || siteId === mainId) continue
    for (const slot of SLOTS) {
      const now = getMainCompany(state)
      if (!now || getKeyPersonIn(now.factory, slot, siteId)) continue
      const filled = fillSeat(state, region, { slot, siteId }, leader, rngState)
      state = filled.state
      rngState = filled.rngState
    }
  }
  const after = getMainCompany(state)
  if (!after) return state
  const reviewTick = state.tick + LEADER_REVIEW_DAYS * TICKS_PER_DAY
  const regions = { ...after.factory.regions, [region.id]: { leader, reviewTick, rngState } }
  const company = { ...after.company, factory: { ...after.factory, regions } }
  return { ...state, companies: { ...state.companies, [after.id]: company } }
}

/** Once per market day: leaders whose turn it is look at the teams in their region. */
export function runRegions(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0 || !getMainCompany(state)) return state
  return LED_REGIONS.reduce(reviewRegion, state)
}
