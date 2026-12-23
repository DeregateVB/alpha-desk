import {
  BANKRUPTCY_LOSS_DAYS,
  DAYS_PER_YEAR,
  FIND_OPEN_DAYS,
  MAX_SKILL,
  MAX_STAKE_OF_WORTH,
  MAX_STAKE_SHARE,
  MIN_SKILL,
  MIN_STAKE,
  SCOUT_HORIZON_YEARS,
  SCOUT_HURDLE,
  SCOUT_HYPE_SCALE,
  SCOUT_INTERVAL_DAYS,
  SCOUT_SAMPLE,
  STAKE_OPTIONS,
  TICKS_PER_DAY,
} from '../data/config'
import { GOODS_BY_ID } from '../data/goods'
import { TEMPTATION } from '../data/skillCurves'
import type {
  CompanyId,
  CompanyState,
  Find,
  GameState,
  ScoutingState,
  StaffMember,
  StaffSkills,
} from '../types/game'
import { FIRM_ID } from './accounts'
import { getLastingProfit } from './company'
import { decide, readCurve, type Option } from './decision'
import { getDemand, getPace, growCompany } from './growth'
import { record } from './journal'
import { getMarket } from './listings'
import { getControl } from './ownership'
import { getPersonModifiers } from './person'
import { nextUniform } from './rng'
import { getOutput, isWorking } from './staffMember'
import { getAskedPrice, getPrivateWorth } from './stakes'
import { getAccountWorth } from './worth'

/**
 * Hidden gems. While they work, analysts look around among the companies that nobody
 * knows, and tell the player about the best one they saw. How good a company really is
 * follows from the engine alone. Skill only decides how clearly an analyst sees it.
 */

export function createScouting(seed: number): ScoutingState {
  return {
    // Mixed, so that finds do not follow the same numbers as the market.
    rngState: (seed ^ 0x2545f491) >>> 0,
    nextId: 1,
    finds: [],
    declined: [],
    searches: {},
  }
}

/** What counts when someone judges a company that has no price. Weights sum to 1. */
const SCOUT_SKILLS: StaffSkills = { research: 0.6, valuation: 0.4 }

export function getScoutSkill(member: StaffMember): number {
  let skill = 0
  for (const [key, weight] of Object.entries(SCOUT_SKILLS)) {
    skill += weight * (member.skills[key as keyof StaffSkills] ?? 0)
  }
  const output = getOutput(member) * getPersonModifiers(member).researchMult
  return Math.min(MAX_SKILL, Math.max(MIN_SKILL, skill * output))
}

/** Someone who follows a single stock has no time to look around. */
export const canScout = ({ role, accountId, assignment }: StaffMember): boolean =>
  role === 'analyst' && accountId === FIRM_ID && assignment.scope !== 'ticker'

const getSector = ({ lines }: CompanyState): string | undefined =>
  GOODS_BY_ID.get(lines.toSorted((a, b) => b.share - a.share)[0]?.goodId ?? '')?.sector

/** Companies in the background that this person could bring. */
function getCandidates(state: GameState, { assignment }: StaffMember): CompanyId[] {
  const { byId } = getMarket(state)
  const known = new Set([
    ...state.scouting.declined,
    ...state.scouting.finds.map(({ companyId }) => companyId),
    ...state.stakes.map(({ companyId }) => companyId),
  ])
  return Object.entries(state.companies).flatMap(([id, company]) => {
    if (byId.has(id) || known.has(id) || getControl(state.companies, id) !== 'other') return []
    if (assignment.scope === 'sector' && getSector(company) !== assignment.sector) return []
    return [id]
  })
}

type ReadDemand = ReturnType<typeof getDemand>

/** Everything that speaks for or against one company. All of it is true. */
interface Dossier {
  id: CompanyId
  company: CompanyState
  asked: number
  /** How fast sales grow right now, per year, as a log. Everyone can see it. */
  growth: number
  /** What customers would buy compared with today's sales, as a log. */
  room: number
  /** What it will be worth compared with the price asked, if nothing unusual happens. */
  outcome: number
}

/**
 * Runs the company ahead with the normal growth rules, while the rest of the world
 * stands still. So whatever makes companies better or worse counts here by itself.
 */
export function lookAhead(
  state: GameState,
  id: CompanyId,
  company: CompanyState,
  readDemand: ReadDemand,
  years: number = SCOUT_HORIZON_YEARS,
): number {
  let { lossDays } = company
  const checkDays = 21
  for (let day = 1; day <= years * DAYS_PER_YEAR; day++) {
    company = growCompany(company, readDemand(company, id))
    if (day % checkDays !== 0) continue
    const isLosing = getLastingProfit(state, company) < 0
    lossDays = Math.max(0, lossDays + (isLosing ? checkDays : -checkDays))
    if (lossDays >= BANKRUPTCY_LOSS_DAYS) return 0
  }
  return getPrivateWorth(state, company)
}

function createDossier(state: GameState, id: CompanyId, readDemand: ReadDemand): Dossier | null {
  const company = state.companies[id]
  if (!company) return null
  const demand = readDemand(company, id)
  const { pace } = getPace(company, demand)
  const asked = getAskedPrice(state, company, pace)
  if (!(asked > 0)) return null
  return {
    id,
    company,
    asked,
    growth: pace,
    room: Math.log(demand / company.revenueAnnual),
    outcome: lookAhead(state, id, company, readDemand) / asked,
  }
}

/** Sales that shoot up look great, but often the team cannot keep up. */
const getHype = ({ growth }: Dossier): number => SCOUT_HYPE_SCALE * Math.max(0, growth)

/**
 * What an analyst says about a company. The strongest one is picked. To let them
 * notice something new, such as a patent, add an entry. Entries can go at any time.
 */
interface Argument {
  id: string
  text: string
  /** Above 0 if it applies. Compared with the others. */
  read: (dossier: Dossier, skill: number) => number
}

export const ARGUMENTS: readonly Argument[] = [
  {
    id: 'hype',
    text: 'Its sales are shooting up. I would not wait.',
    read: (dossier, skill) => getHype(dossier) * readCurve(TEMPTATION, skill),
  },
  {
    id: 'room',
    text: 'More customers want its products than it can serve today.',
    read: ({ room }) => room,
  },
  {
    id: 'leader',
    text: 'It is led by someone unusually good.',
    read: ({ company }) => ((company.leader?.skill ?? 0) - 60) / 60,
  },
  {
    id: 'scale',
    text: 'It pays off its fixed costs now. From here on, more of every sale is profit.',
    read: ({ company }) =>
      (company.fixedCostsAnnual ?? 0) / (company.revenueAnnual * company.netMargin) - 0.3,
  },
  { id: 'price', text: 'The owners ask little for what it earns.', read: () => 0.05 },
]

const getArgumentId = (dossier: Dossier, skill: number): string =>
  ARGUMENTS.map(({ id, read }) => ({ id, strength: read(dossier, skill) })).reduce((best, next) =>
    next.strength > best.strength ? next : best,
  ).id

/** One analyst picks the best of the companies they came across, or none. */
function search(state: GameState, analyst: StaffMember, readDemand: ReadDemand): GameState {
  const { scouting } = state
  let { rngState } = scouting
  const left = getCandidates(state, analyst)
  const options: Option<Dossier>[] = []
  for (let i = 0; i < SCOUT_SAMPLE && left.length > 0; i++) {
    const roll = nextUniform(rngState)
    rngState = roll.rngState
    const [id] = left.splice(Math.floor(roll.value * left.length), 1)
    const dossier = id === undefined ? null : createDossier(state, id, readDemand)
    if (!dossier) continue
    options.push({
      choice: dossier,
      value: dossier.outcome - 1 - SCOUT_HURDLE,
      scale: 1,
      temptation: getHype(dossier),
    })
  }
  const skill = getScoutSkill(analyst)
  const decision = decide(rngState, options, skill)
  const next: GameState = { ...state, scouting: { ...scouting, rngState: decision.rngState } }
  if (!decision.picked) return next

  const { choice, estimate } = decision.picked
  const find: Find = {
    id: scouting.nextId,
    companyId: choice.id,
    analystId: analyst.id,
    analystName: analyst.name,
    skill,
    asked: choice.asked,
    estimate: estimate + 1 + SCOUT_HURDLE,
    argumentId: getArgumentId(choice, skill),
    foundTick: state.tick,
    endTick: state.tick + FIND_OPEN_DAYS * TICKS_PER_DAY,
  }
  return record(
    {
      ...next,
      scouting: { ...next.scouting, nextId: find.id + 1, finds: [...scouting.finds, find] },
    },
    { kind: 'gemFound', subjectId: analyst.id, label: choice.company.name },
  )
}

/** The most that the firm can put into a find now, in dollars. */
export function getMaxStake(state: GameState, { asked }: Find): number {
  const { firm } = state.accounts
  return Math.max(
    0,
    Math.min(firm.cash, asked * MAX_STAKE_SHARE, getAccountWorth(state, firm) * MAX_STAKE_OF_WORTH),
  )
}

/** Amounts to pick from, the smallest first. Empty if the firm has too little money. */
export function getStakeOptions(state: GameState, find: Find): { amount: number; share: number }[] {
  const most = getMaxStake(state, find)
  const amounts = STAKE_OPTIONS.map((part) => Math.floor((most * part) / 10) * 10)
  return [...new Set(amounts)]
    .filter((amount) => amount >= MIN_STAKE)
    .map((amount) => ({ amount, share: amount / find.asked }))
}

/** Finds that the player can still act on. */
const isOpen = (state: GameState, { companyId, endTick }: Find): boolean =>
  endTick > state.tick &&
  Object.hasOwn(state.companies, companyId) &&
  !getMarket(state).byId.has(companyId)

/** Once per market day: old finds go, and analysts who are done looking around report. */
export function runScouting(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const { scouting } = state
  const scouts = state.staff.filter(canScout)
  const finds = scouting.finds.filter((find) => isOpen(state, find))
  if (scouts.length === 0 && finds.length === scouting.finds.length) return state

  // People who left or do something else now start over when they come back.
  const searches: Record<string, number> = {}
  const due: StaffMember[] = []
  let { rngState } = scouting
  for (const scout of scouts) {
    const readyTick = scouting.searches[scout.id]
    if (readyTick !== undefined && (readyTick > state.tick || !isWorking(scout))) {
      searches[scout.id] = readyTick
      continue
    }
    if (readyTick !== undefined) due.push(scout)
    // Not exactly the same time for everyone, or they would all report on one day.
    const roll = nextUniform(rngState)
    rngState = roll.rngState
    const days = Math.round(SCOUT_INTERVAL_DAYS * (0.75 + 0.5 * roll.value))
    searches[scout.id] = state.tick + days * TICKS_PER_DAY
  }
  const declined = scouting.declined.filter((id) => Object.hasOwn(state.companies, id))
  const next: GameState = {
    ...state,
    scouting: { ...scouting, rngState, finds, declined, searches },
  }
  if (due.length === 0) return next
  const readDemand = getDemand(state)
  return due.reduce((current, scout) => search(current, scout, readDemand), next)
}
