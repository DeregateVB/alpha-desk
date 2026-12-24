import {
  DAYS_PER_YEAR,
  LEADER_LINE_STEPS,
  LEADER_LINE_YEARS,
  LEADER_REVIEW_DAYS,
  LEADER_SECTION_STEPS,
  OFFICER_CASH_SHARE,
  TICKS_PER_DAY,
  WORKER_WAGE_ANNUAL,
} from '../data/config'
import { KEY_POSTS } from '../data/keyPeople'
import { REGIONS } from '../data/regions'
import type {
  FactoryManager,
  FactorySite,
  GameModifiers,
  GameState,
  KeyPerson,
  Mind,
  ProductBranch,
  RegionDefinition,
} from '../types/game'
import { getSpendable } from './reserve'
import { type ActionResult, buildSections, buyLines, hireKeyPerson, hireManager, setKeySkillPlan } from './actions'
import { getKeyCandidates, getLeaderLeanings } from './candidates'
import { getCrewOptions, getExtension, getLeastSections, getWorkDays } from './construction'
import { decide, type Leanings, type Option, type Reason } from './decision'
import {
  countAllLines,
  countLines,
  getMainCompany,
  getNearbyReach,
  getOpenSections,
  getPlannedArea,
  getRoom,
  getSiteBranch,
  getSiteSlots,
  type MainCompany,
} from './factory'
import { getOverloadWork } from './handledLines'
import { getPeopleNeeded } from './workforce'
import { getHandledGrowth } from './growth'
import { record } from './journal'
import { getInsight } from './insight'
import { createKeyPerson, getKeyHireCost, getKeyPersonIn, MANAGER_SLOT } from './keyPeople'
import { countAffordableLines, getLinesCost } from './linePrice'
import { createMind, explain, followTrust, getLeanings } from './minds'
import { getMainSite, getPlantName } from './plants'
import { findLine, getLineDemand } from './products'
import { getRegionSites, getRegionState, HOME_REGION } from './regions'
import { getOwnPath, getSkillTree } from './skillTree'
import { getYearlyWorth, withPerson } from './teamWorth'
import { onlyOn } from './switches'
import { getBornTraits, getKnownTraits } from './traits'
import { canDo } from './staffTasks'

/**
 * What the leader of a region does on their own: fills the jobs that nobody has in the
 * plants there, plans what those people learn, and buys lines. They never let anyone go and never touch
 * the main plant, so the player's own choices stand. To let them do more, such as building
 * plants, add a step to `reviewRegion`. At home the manager of the main plant orders lines
 * and buildings, if the player allows it, and nothing else.
 */

/** Jobs that every plant has. The manager comes first, because the others work for them. */
const SLOTS: readonly string[] = [
  MANAGER_SLOT,
  ...onlyOn('job', KEY_POSTS).filter(({ scope }) => scope === 'plant').map(({ id }) => id),
]

const getMind = ({ mind }: KeyPerson): Mind => mind ?? createMind()

/** What pulls at a leader besides the facts. See `minds.ts`. */
const getPulls = (leader: KeyPerson): Leanings => getLeanings(getLeaderLeanings(leader), getMind(leader))

const say = (leader: KeyPerson, reason: Reason): string =>
  explain(reason, getLeaderLeanings(leader), getMind(leader))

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
  const budget = getSpendable(state, main.id) * OFFICER_CASH_SHARE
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
  const decision = decide(rngState, options, leader.skill, getPulls(leader))
  const { picked } = decision
  const chosen = picked?.choice
  if (!chosen) return { state, rngState: decision.rngState }
  const hired =
    slot === MANAGER_SLOT
      ? hireManager(state, chosen.id, siteId)
      : hireKeyPerson(state, slot, chosen.id, siteId)
  if (!hired.ok) return { state, rngState: decision.rngState }
  const label = `${leader.name} hired ${chosen.name} for ${getPlantName(site)}: "${say(leader, picked.reason)}."`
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
  const values = branches.map((branch) => {
    const perks = [...new Set([...person.perks, ...getOwnPath(person, branch).map(({ id }) => id)])]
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

/**
 * What `count` more lines for a product bring in the years until they should have paid off,
 * without their price. Lines already ordered count too, or leaders would all buy for the
 * same customers. `countOf` says how many lines a plant counts for.
 */
function getLineGain(
  { company, factory }: MainCompany,
  branch: ProductBranch,
  count: number,
  countOf: (site: FactorySite) => number = countAllLines,
): number {
  const { goodId, line } = branch
  const product = findLine(company, goodId)
  const demandAnnual = product ? getLineDemand(company, product) : 0
  const made = factory.sites
    .filter((site) => getSiteBranch(factory, site).goodId === goodId)
    .reduce((sum, site) => sum + countOf(site) * line.revenueAnnual, 0)
  const more = count * line.revenueAnnual
  // Lines that come first also take the customers close by first.
  const close = more * getNearbyReach(branch, Math.max(demandAnnual, made))
  const growth = getHandledGrowth(company) * getRoom(demandAnnual, branch.marketAnnual)
  let gain = 0
  // Lines without work today still pay off if customers come soon enough. So there is no
  // sharp end to what is worth buying, and what leaders like can decide the close cases.
  for (let year = 0; year < LEADER_LINE_YEARS; year++) {
    const waiting = Math.max(0, demandAnnual * (1 + growth * year) - made)
    gain += Math.min(more, waiting + close) * branch.netMargin - count * line.upkeepAnnual
  }
  return gain
}

interface Order {
  site: FactorySite
  /** What it is called in the journal. */
  label: string
  place: (state: GameState) => ActionResult
}

/** What it costs over the years that a plant gets too large for whoever leads it. */
function getOverloadCost({ company, factory }: MainCompany, site: FactorySite, more: number): number {
  const lines = countAllLines(site)
  const work = (count: number) => getOverloadWork(factory, site, count)
  // As if every line had the same number of people.
  const people = (getPeopleNeeded(company) * (lines + more)) / Math.max(1, countLines(factory))
  return people * WORKER_WAGE_ANNUAL * (work(lines) / work(lines + more) - 1) * LEADER_LINE_YEARS
}

function getLineOrders(main: MainCompany, site: FactorySite, money: number): Option<Order>[] {
  if (site.status !== 'open') return []
  const branch = getSiteBranch(main.factory, site)
  const free = getSiteSlots(main.factory, site) - countAllLines(site)
  const room = countAffordableLines(main.factory, site, money, free)
  return LEADER_LINE_STEPS.filter((count) => count <= room).map((count) => ({
    scale: getLinesCost(main.factory, site, count),
    choice: {
      site,
      label: `${count} ${count === 1 ? 'line' : 'lines'}`,
      place: (state) => buyLines(state, site.id, count),
    },
    value: getLineGain(main, branch, count) - getOverloadCost(main, site, count) - getLinesCost(main.factory, site, count),
    leans: { growth: 1 },
  }))
}

/** More space, for lines that come on top of all that already have room somewhere. */
function getSectionOrders(
  state: GameState,
  main: MainCompany,
  site: FactorySite,
  money: number,
): Option<Order>[] {
  if (site.status === 'applied') return []
  const branch = getSiteBranch(main.factory, site)
  const open = getOpenSections(site)
  const least = getLeastSections(main, site)
  const getRoomFor = (other: FactorySite) => getSiteSlots(main.factory, other, getPlannedArea(other))
  const counts = new Set([least, ...LEADER_SECTION_STEPS.filter((count) => count > least)])
  return [...counts]
    .filter((count) => count <= open)
    .flatMap((count) =>
      getCrewOptions().map((crew) => ({ count, crew, ...getExtension(state, main, site, count, crew) })),
    )
    .filter(({ cost, lines }) => cost <= money && lines > 0)
    .map(({ count, crew, area, cost, lines, upkeepAnnual }) => {
      const price = cost + getLinesCost(main.factory, site, lines) + getOverloadCost(main, site, lines)
      const gain = getLineGain(main, branch, lines, getRoomFor) - upkeepAnnual * LEADER_LINE_YEARS
      // Sections open one by one, so half of the work is the average wait for what they bring.
      const waitYears = getWorkDays(state, main, site, count, crew) / 2 / DAYS_PER_YEAR
      const extra = crew.crews > 1 ? ` with ${crew.crews} crews` : ''
      return {
        choice: {
          site,
          label: `${area.toLocaleString('en-US')} m² more${extra}`,
          place: (now) => buildSections(now, site.id, count, crew.crews),
        },
        value: gain * Math.max(0, 1 - waitYears / LEADER_LINE_YEARS) - price,
        scale: price,
        leans: { growth: 1 },
      }
    })
}

/** Orders lines or space for one of the plants, with the part of the cash that the player allows. */
function expand(
  state: GameState,
  region: RegionDefinition,
  leader: KeyPerson,
  spending: number,
  rngState: number,
): { state: GameState; rngState: number } {
  const main = getMainCompany(state)
  if (!main || spending <= 0) return { state, rngState }
  const money = getSpendable(state, main.id) * spending
  const mainId = getMainSite(main.factory)?.id
  const options = getRegionSites(main.factory, region)
    // The main plant is the player's, or its own manager's.
    .filter(({ id }) => id !== mainId || region.id === HOME_REGION.id)
    .flatMap((site) => [
      ...getLineOrders(main, site, money),
      ...getSectionOrders(state, main, site, money),
    ])
  const decision = decide(rngState, options, leader.skill, getPulls(leader))
  const { picked } = decision
  if (!picked) return { state, rngState: decision.rngState }
  const { site, label: what, place } = picked.choice
  const placed = place(state)
  if (!placed.ok) return { state, rngState: decision.rngState }
  const label = `${leader.name} ordered ${what} for ${getPlantName(site)}: "${say(leader, picked.reason)}."`
  const entry = { kind: 'leaderBuilt', subjectId: region.id, label, targetId: String(site.id) } as const
  return { state: record(placed.state, entry), rngState: decision.rngState }
}

/** Trust in the player changes a little each day. */
function followLeaders(state: GameState): GameState {
  const main = getMainCompany(state)
  if (!main) return state
  const regions = Object.fromEntries(
    Object.entries(main.factory.regions).map(([id, region]) => {
      const { leader } = region
      if (!leader) return [id, region]
      const mind = followTrust(getLeaderLeanings(leader), getMind(leader))
      return [id, { ...region, leader: { ...leader, mind } }]
    }),
  )
  const company = { ...main.company, factory: { ...main.factory, regions } }
  return { ...state, companies: { ...state.companies, [main.id]: company } }
}

function reviewRegion(state: GameState, region: RegionDefinition): GameState {
  const main = getMainCompany(state)
  const before = main && getRegionState(main.factory, region)
  const isHome = region.id === HOME_REGION.id
  const leader = isHome ? main && getMainSite(main.factory)?.team.manager : before?.leader
  if (!main || !before || !leader || state.tick < before.reviewTick) return state
  // Its own luck, so that a leader never changes the market.
  let rngState = before.rngState ?? (state.rngState ^ state.tick) >>> 0
  const mainId = getMainSite(main.factory)?.id
  for (const { id: siteId, status, lines } of getRegionSites(main.factory, region)) {
    if (isHome || status !== 'open' || lines === 0 || siteId === mainId) continue
    for (const slot of canDo(leader, 'fillJobs') ? SLOTS : []) {
      const now = getMainCompany(state)
      if (!now || getKeyPersonIn(now.factory, slot, siteId)) continue
      const filled = fillSeat(state, region, { slot, siteId }, leader, rngState)
      state = filled.state
      rngState = filled.rngState
    }
  }
  const spending = canDo(leader, isHome ? 'growHome' : 'orderLines') ? before.spending : 0
  const built = expand(state, region, leader, spending, rngState)
  state = built.state
  rngState = built.rngState
  const after = getMainCompany(state)
  if (!after) return state
  const reviewTick = state.tick + LEADER_REVIEW_DAYS * TICKS_PER_DAY
  const regions = { ...after.factory.regions, [region.id]: { ...before, reviewTick, rngState } }
  const company = { ...after.company, factory: { ...after.factory, regions } }
  return { ...state, companies: { ...state.companies, [after.id]: company } }
}

/** Once per market day: leaders whose turn it is look at the teams in their region. */
export function runRegions(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0 || !getMainCompany(state)) return state
  return REGIONS.reduce(reviewRegion, followLeaders(state))
}
