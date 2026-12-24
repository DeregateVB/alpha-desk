import { COURSES_BY_ID } from '../data/courses'
import { isValidContractLimit } from './materials'
import { SKILL_STEPS } from '../data/skillTrees'
import { CONTRIBUTIONS } from '../data/contributions'
import { ASSET_SECTORS, ETFS } from '../data/assets'
import {
  BIG_ORDER_LOG,
  AUTOMATION_LOG_LENGTH,
  CLIENT_RESULTS_KEPT,
  DEFAULT_BUDGET_SHARE,
  DESK_LOG_LENGTH,
  LOOK_DAYS,
  FUND_REPORTS_KEPT,
  DEV_GAME_SPEEDS,
  HISTORY_LENGTH,
  MAX_AUTOMATION_RULES,
  MAX_QUALITY,
  MAX_SKILL,
  MAX_STAFF_LEVEL,
  INSIGHT_FULL_DAYS,
  MIN_SKILL,
  POTENTIAL_FULL_DAYS,
  SECTION_AREA,
  STAKE_HISTORY_LENGTH,
  TICKS_PER_DAY,
} from '../data/config'
import { CLIENT_TYPES_BY_ID } from '../data/clients'
import { EQUIPMENT_BY_ID } from '../data/equipment'
import { findOption, getEventChoice } from '../data/eventChoices'
import { WORLDS } from '../data/tabs'
import { FIRM_MILESTONES, FIRM_STAGES } from '../data/firmStages'
import { GOODS_BY_ID } from '../data/goods'
import { INDUSTRIES, INDUSTRIES_BY_ID } from '../data/industries'
import { STARTUP_CUSTOMERS, STARTUP_PLACES, STARTUP_TOOLS } from '../data/startup'
import { OFFICE_TIERS } from '../data/offices'
import { PERKS_BY_ID } from '../data/perks'
import { MISTAKES } from '../data/mistakes'
import { PROOFS } from '../data/proof'
import { REGIMES_BY_ID } from '../data/regimes'
import { ROLES } from '../data/roles'
import { SECTORS } from '../data/sectors'
import { VISIT_KINDS } from '../data/groupVisits'
import { KEY_POSTS, KEY_POSTS_BY_ID } from '../data/keyPeople'
import { MANAGEMENT_POSTS } from '../data/management'
import { MINES_BY_ID } from '../data/mines'
import { REGIONS, REGIONS_BY_ID } from '../data/regions'
import { LEANING_WORDS, WISHES_BY_ID } from '../data/wishes'
import { SITE_TIERS_BY_ID } from '../data/sites'
import { SITE_UPGRADES_BY_ID } from '../data/siteUpgrades'
import { ARCHETYPES_BY_ID, CANDIDATES_BY_ID } from '../data/staff'
import { WORKER_TIERS } from '../data/workers'
import type {
  Learner,
  SkillPlan,
  CashReserve,
  GoalArg,
  SavingsGoal,
  ExtraMoneyState,
  BrandState,
  ActiveEvent,
  AccountId,
  AccountState,
  Accounts,
  AssetId,
  AssetState,
  AutomationLogEntry,
  AutomationRule,
  AutomationState,
  ClientJob,
  ClientOffer,
  ClientResult,
  ClientsState,
  FocusState,
  FirmPathState,
  CompanyId,
  CompanyLeader,
  CompanyState,
  DepartmentState,
  Constituent,
  BigOrder,
  BigOrderResult,
  BigOrdersState,
  SeatPair,
  Talent,
  GroupVisit,
  VisitTaskId,
  TalentsState,
  Contribution,
  ContributionKind,
  DeskLook,
  DeskPosition,
  DeskState,
  DeskTrade,
  Mistake,
  MistakesState,
  TradeThought,
  FundReport,
  FundState,
  EventChoicesState,
  EventsState,
  KeyPerson,
  ManagementState,
  MineClaim,
  SupplyContract,
  FactorySite,
  SiteTier,
  RegionState,
  Mind,
  Fleet,
  FreightContract,
  Find,
  InsightState,
  FactoryState,
  PlantTeam,
  GameSpeed,
  KnowledgeState,
  GameState,
  GoodQuality,
  GoodState,
  GoodsState,
  Holding,
  AfkState,
  BriefingState,
  JournalEntry,
  JournalKind,
  NewsTip,
  OpenEventChoice,
  TipsState,
  UpcomingEvent,
  ListingsState,
  MacroState,
  OfficeState,
  OwnedEquipment,
  ProductLine,
  Recruit,
  RecruitsState,
  RuleSettings,
  ScoutingState,
  RiskState,
  StaffCandidate,
  StaffMandate,
  StaffMember,
  HelpEffect,
  InfluenceLink,
  ProofCount,
  ProofState,
  StaffReportsState,
  WaitingCall,
  WorkCall,
  WorkReport,
  StaffPotential,
  StaffRole,
  StudyState,
  StaffSkills,
  StartupOrder,
  StartupPerson,
  StartupResult,
  StartupState,
  TradeStop,
  Stake,
  StockListing,
  Workforce,
} from '../types/game'
import { createBriefing } from './briefing'
import {
  createAccount,
  createFirmAccount,
  FIRM_ID,
  FUND_ID,
  getClientAccountId,
  isClientAccount,
} from './accounts'
import { getSettingsError, isTriggerType, pickSettings, renumber } from './automationRule'
import { createCompanies } from './company'
import { createBrand } from './brand'
import { DEPARTMENTS } from './departments'
import { cleanLessons } from './experience'
import { createEventChoices } from './eventChoiceStage'
import { getEventDefinition, isValidTarget } from './events'
import { createFactory, getBranches } from './factory'
import { CEO_ROLE } from './management'
import { cleanItems, FEAT_IDS } from './items'
import { trimJournal } from './journal'
import { MANAGER_SLOT } from './keyPeople'
import { catchUp } from './firmPath'
import { createMind } from './minds'
import { hasManager } from './plants'
import { createFund } from './fund'
import { clampGoodPrice, createGoods } from './goods'
import { getMarket, isKnownAsset, type Market } from './listings'
import { createMacroState } from './macro'
import { clampPrice, computeEtfPrice } from './market'
import { dropBrokenOwners } from './ownership'
import { getFreeHolding, SHARE_ROUNDING } from './positions'
import { createRecruits } from './recruits'
import { getReserveError } from './reserve'
import { isGoalKind } from './savings'
import { getUsualSpending, LEADER_ROLE } from './regions'
import { saveStorage } from './saveStorage'
import { readLine } from './skillLines'
import { cleanPlan, getSkillTree, getUsualPlan } from './skillTree'
import { createStaffMember, getBreakError, isValidAssignment } from './staffMember'
import { createInitialState, SAVE_VERSION } from './state'
import { createWorkers } from './workforce'
import { getAccountWorth } from './worth'
import { knowEveryone } from './insight'
import { readTraits } from './traits'

export const SAVE_KEY = 'alpha-desk:save'
/** An unreadable save is copied here before a new game can overwrite it. */
export const BACKUP_KEY = 'alpha-desk:save-backup'

type RawRecord = Record<string, unknown>

/**
 * `MIGRATIONS[n]` turns a version n save into version n + 1. Only needed when
 * existing data changes shape: new slices get defaults from `hydrate`.
 */
const MIGRATIONS: Readonly<Record<number, (save: RawRecord) => RawRecord>> = {
  // Version 2 adds staff and running costs. Nobody could be hired before it.
  1: (save) => ({
    ...save,
    saveVersion: 2,
    staff: [],
    upkeep: { unpaid: 0, paidFromDividends: 0, paidFromCash: 0 },
  }),
  // Version 3 adds offices and equipment. Everyone starts in the first office.
  // A team larger than it seats stays, but cannot grow.
  2: (save) => {
    const { equipment: _unused, ...rest } = save
    return {
      ...rest,
      saveVersion: 3,
      office: { tierId: 'home-office', owned: [], installedIds: [] },
    }
  },
  // Version 4 adds automation. The placeholder list before it was never filled.
  3: (save) => {
    const { automationRules: _unused, ...rest } = save
    return {
      ...rest,
      saveVersion: 4,
      automation: { rules: [], log: [], checkProgress: 0, dividendCash: 0 },
    }
  },
  // Version 5 moves the one pot of money into the trading firm's account, so
  // that later businesses can have their own. DRIP and dividends move along.
  4: (save) => {
    const { cash, holdings, upkeep, stats, ...rest } = save
    const { dividendCash, ...automation } = toRecord(save.automation)
    const assets: RawRecord = {}
    const accruedDividends: RawRecord = {}
    const drip: RawRecord = {}
    for (const [id, value] of Object.entries(toRecord(save.assets))) {
      const { accruedDividend, dripEnabled, ...asset } = toRecord(value)
      assets[id] = asset
      accruedDividends[id] = accruedDividend
      drip[id] = dripEnabled
    }
    const firm = {
      cash,
      holdings,
      accruedDividends,
      drip,
      sweepableDividends: dividendCash,
      upkeep,
      stats,
    }
    return { ...rest, saveVersion: 5, assets, automation, accounts: { firm } }
  },
  // Version 6 gives every plant its own team. The one team of a factory moves to the
  // plant with the most lines, except for those who serve the whole company.
  5: (save) => {
    const companies: RawRecord = {}
    for (const [id, value] of Object.entries(toRecord(save.companies))) {
      const company = toRecord(value)
      companies[id] = isRecord(company.factory)
        ? { ...company, factory: moveTeamToPlant(company.factory) }
        : value
    }
    return { ...save, saveVersion: 6, companies }
  },
  // Version 7 has one switch for all dividends of an account, and everyone has a skill plan.
  // Whoever had none and has learned nothing yet gets the usual one.
  6: (save) => {
    const accounts: RawRecord = {}
    for (const [id, value] of Object.entries(toRecord(save.accounts))) {
      const { drip, ...account } = toRecord(value)
      const choices = toRecord(drip)
      const held = Object.keys(toRecord(account.holdings))
      const reinvested = held.filter((assetId) => choices[assetId] === true)
      accounts[id] = { ...account, reinvestsDividends: reinvested.length * 2 > held.length }
    }
    const { staff, companies, ...rest } = save
    return {
      ...rest,
      saveVersion: 7,
      accounts,
      staff: dropUnusedPlans(staff),
      companies: dropUnusedPlans(companies),
    }
  },
  // Version 8 leaves skill points to the player at first. Whoever still has the plan that
  // everybody got before is asked about it, and what they have learned stays. CEOs and people
  // hired by leaders go on by themselves.
  7: (save) => {
    const companies: RawRecord = {}
    for (const [id, value] of Object.entries(toRecord(save.companies))) {
      const company = toRecord(value)
      companies[id] = isRecord(company.factory) ? { ...company, factory: dropUsualPlans(company.factory) } : value
    }
    // A plan for a whole role is the player's own choice.
    const chosen = toRecord(save.skillPlans)
    const staff = (Array.isArray(save.staff) ? save.staff : []).map((member) =>
      Array.isArray(chosen[String(toRecord(member).role)]) ? member : dropUsualPlans(member),
    )
    return { ...save, saveVersion: 8, staff, companies }
  },
  // Version 9 lets clients bring what the firm can handle. Before, some offered many times that.
  8: (save) => ({
    ...save,
    saveVersion: 9,
    clients: isRecord(save.clients) ? { ...save.clients, offers: [], nextArrivalTick: 0 } : save.clients,
  }),
}

/** Looks for people at any depth, because a company has them in many places. */
function dropUnusedPlans(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(dropUnusedPlans)
  if (!isRecord(value)) return value
  const { skillPlan, perks } = value
  const isUnused =
    Array.isArray(skillPlan) && skillPlan.length === 0 && Array.isArray(perks) && !perks.some((id) => STEP_IDS.has(id))
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !(isUnused && key === 'skillPlan'))
      .map(([key, entry]) => [key, dropUnusedPlans(entry)]),
  )
}

/** The first branches of the job in this order, with or without the skill line, is what nobody chose. */
function dropUsualPlans(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(dropUsualPlans)
  if (!isRecord(value)) return value
  const entries = Object.entries(value).map(([key, entry]) => [key, dropUsualPlans(entry)])
  const { role, perks, line, skillPlan } = value
  if (typeof role !== 'string' || !Array.isArray(perks)) return Object.fromEntries(entries)
  const usual = [null, readLine(line)].map((known) => getUsualPlan({ role, line: known }).join())
  const isUsual = !Array.isArray(skillPlan) || usual.includes(skillPlan.join())
  return { ...Object.fromEntries(entries), ...(isUsual && { skillPlan: [] }) }
}

const STEP_IDS: ReadonlySet<unknown> = new Set(SKILL_STEPS.map(({ id }) => id))

function moveTeamToPlant({ manager, keyPeople, ...factory }: RawRecord): RawRecord {
  const { floor, hiring, ...others } = toRecord(keyPeople)
  const sites = (Array.isArray(factory.sites) ? factory.sites : []).map(toRecord)
  const most = Math.max(...sites.map(({ lines }) => toNumber(lines, 0)))
  const main = sites.find(({ lines }) => toNumber(lines, 0) === most)
  const team = { manager, keyPeople: { floor, hiring } }
  return {
    ...factory,
    keyPeople: others,
    sites: sites.map((site) => (site === main ? { ...site, team } : site)),
  }
}

const isRecord = (value: unknown): value is RawRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const toRecord = (value: unknown): RawRecord => (isRecord(value) ? value : {})

const toNumber = (value: unknown, fallback: number, min = -Infinity): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback

const toShare = (value: unknown, fallback: number) => Math.min(1, toNumber(value, fallback, 0))

/** Every field of `T` has to be named, and an optional one may be undefined. */
type Complete<T> = { [K in Exclude<keyof T, never>]: T[K] }

/**
 * Builds everything that has optional fields or defaults. A field that was added to the
 * type but not here is a type error, or loading a game would lose it without a word.
 * Fields that are undefined are left out, as in a save.
 */
function complete<T extends object>(fields: Complete<T>): T {
  const entries = Object.entries(fields).filter(([, value]) => value !== undefined)
  return Object.fromEntries(entries) as T
}

/** The skills of the role, and no others. */
function hydrateSkills(raw: unknown, role: StaffRole, defaults: StaffSkills): StaffSkills {
  const saved = toRecord(raw)
  const skills: StaffSkills = {}
  for (const skill of ROLES[role].skills) {
    const value = toNumber(saved[skill], defaults[skill] ?? MIN_SKILL)
    skills[skill] = Math.min(MAX_SKILL, Math.max(MIN_SKILL, value))
  }
  return skills
}

/**
 * The person as they were when hired. People who are not in the registry, such
 * as generated ones, are described by the save alone.
 */
function getCandidate(saved: RawRecord): StaffCandidate | null {
  const { id, name, archetypeId } = saved
  if (typeof id !== 'string') return null
  const known = CANDIDATES_BY_ID.get(id)
  if (known) return known
  const archetype = ARCHETYPES_BY_ID.get(String(archetypeId))
  if (!archetype || typeof name !== 'string') return null
  const { role } = archetype
  return { id, name, role, archetypeId: archetype.id, skills: {}, hireCost: 0, salaryPerMinute: 0 }
}

function hydrateMandate(raw: unknown, usualShare: number): StaffMandate {
  const { budgetShare, stretch, breakAt } = toRecord(raw)
  return {
    budgetShare: toShare(budgetShare, usualShare),
    ...(typeof stretch === 'boolean' && { stretch }),
    ...(typeof breakAt === 'number' && !getBreakError(breakAt) && { breakAt }),
  }
}

/** A course that is gone from the game, or for something that this job does not need, is dropped. */
function hydrateStudy(raw: unknown, role: StaffRole): StudyState | undefined {
  const { courseId, skill, endsTick } = toRecord(raw)
  const known = ROLES[role].skills.find((id) => id === skill)
  if (typeof courseId !== 'string' || !COURSES_BY_ID.has(courseId) || !known) return undefined
  return { courseId, skill: known, endsTick: toNumber(endsTick, 0, 0) }
}

/** People from before potentials existed keep growing without a limit. */
function hydratePotential(raw: unknown): StaffPotential | null {
  const { limit, guessAt } = toRecord(raw)
  if (typeof limit !== 'number' || !Number.isFinite(limit)) return null
  return {
    limit: Math.min(MAX_SKILL, Math.max(MIN_SKILL, limit)),
    guessAt: toShare(guessAt, 0.5),
  }
}

/** A save from before recruits gets a full pool. Drops people nobody can hire. */
function hydrateRecruits(raw: unknown, tick: number, seed: number): RecruitsState {
  if (!isRecord(raw)) return createRecruits(seed, tick)
  const pool = new Map<string, Recruit>()
  for (const entry of Array.isArray(raw.pool) ? raw.pool : []) {
    const { person, leavesTick } = toRecord(entry)
    const saved = toRecord(person)
    const candidate = getCandidate(saved)
    if (!candidate || CANDIDATES_BY_ID.has(candidate.id)) continue
    pool.set(candidate.id, {
      person: complete<StaffCandidate>({
        id: candidate.id,
        name: candidate.name,
        role: candidate.role,
        archetypeId: candidate.archetypeId,
        skills: hydrateSkills(saved.skills, candidate.role, {}),
        hireCost: toNumber(saved.hireCost, 0, 0),
        salaryPerMinute: toNumber(saved.salaryPerMinute, 0, 0),
        potential: hydratePotential(saved.potential),
        traits: readTraits(saved.traits, candidate),
      }),
      leavesTick: toNumber(leavesTick, tick, 0),
    })
  }
  return {
    rngState: toNumber(raw.rngState, seed) >>> 0,
    // Without the counter, the tick is a number that no earlier recruit can have reached.
    nextNumber: Math.floor(toNumber(raw.nextNumber, tick + 1, 1)),
    nextArrivalTick: toNumber(raw.nextArrivalTick, tick, 0),
    pool: [...pool.values()],
  }
}

/** Drops entries that describe nobody, and repeats of the same person. */
function hydrateStaff(raw: unknown, accounts: Accounts, market: Market): StaffMember[] {
  const staff = new Map<string, StaffMember>()
  for (const entry of Array.isArray(raw) ? raw : []) {
    const saved = toRecord(entry)
    const candidate = getCandidate(saved)
    if (!candidate || staff.has(candidate.id)) continue
    const fresh = createStaffMember(candidate)
    const record = toRecord(saved.record)
    const level = Math.min(MAX_STAFF_LEVEL, Math.floor(toNumber(saved.level, 1, 1)))
    staff.set(fresh.id, complete<StaffMember>({
      id: fresh.id,
      name: fresh.name,
      role: fresh.role,
      archetypeId: fresh.archetypeId,
      accountId: toAccountId(saved.accountId, accounts),
      skills: hydrateSkills(saved.skills, fresh.role, fresh.skills),
      potential: hydratePotential(saved.potential),
      traits: readTraits(saved.traits, candidate),
      ...cleanItems(saved.items, hydratePerks(saved.perks).filter((id) => fitsTree(id, fresh.role)), fresh.role, level),
      feats: hydrateFeats(saved.feats),
      line: readLine(saved.line),
      skillPlan: readPlan(saved.skillPlan, { role: fresh.role, line: readLine(saved.line) }),
      level,
      xp: toNumber(saved.xp, 0, 0),
      study: hydrateStudy(saved.study, fresh.role),
      courses: Array.isArray(saved.courses) ? saved.courses.filter((id): id is string => typeof id === 'string' && COURSES_BY_ID.has(id)) : undefined,
      studentId: typeof saved.studentId === 'string' ? saved.studentId : null,
      salaryPerMinute: toNumber(saved.salaryPerMinute, fresh.salaryPerMinute, 0),
      morale: toShare(saved.morale, fresh.morale),
      burnout: toShare(saved.burnout, 0),
      resting: saved.resting === true,
      burnedOut: saved.burnedOut === true,
      onBreak: saved.onBreak === true || undefined,
      assignment: isValidAssignment(saved.assignment, market) ? saved.assignment : fresh.assignment,
      mandate: hydrateMandate(saved.mandate, fresh.mandate.budgetShare),
      record: {
        grossAlpha: toNumber(record.grossAlpha, 0),
        tradingCosts: toNumber(record.tradingCosts, 0, 0),
        closedTrades: toNumber(record.closedTrades, 0, 0),
        goodTrades: toNumber(record.goodTrades, 0, 0),
        salary: toNumber(record.salary, 0, 0),
      },
    }))
  }
  return cleanLessons([...staff.values()])
}

/** A step that has moved to the tree of another job gives its points back, so it must not count either. */
const fitsTree = (id: string, role: string): boolean =>
  !STEP_IDS.has(id) || getSkillTree(role).branches.some(({ steps }) => steps.some((step) => step.id === id))

const hydratePerks = (raw: unknown): string[] =>
  [...new Set(Array.isArray(raw) ? raw : [])].filter(
    (id): id is string => typeof id === 'string' && PERKS_BY_ID.has(id),
  )

function hydrateFeats(raw: unknown): StaffMember['feats'] {
  const saved = toRecord(raw)
  return Object.fromEntries(
    FEAT_IDS.filter((id) => id in saved).map((id) => [id, toNumber(saved[id], 0, 0)]),
  )
}

/** Empty when the player wants to decide. Missing for people from before everyone had a plan. */
const readPlan = (raw: unknown, person: Pick<Learner, 'role' | 'line'>): SkillPlan =>
  Array.isArray(raw) ? cleanPlan(raw, person) : getUsualPlan(person)

function hydrateSkillPlans(raw: unknown): GameState['skillPlans'] {
  const saved = toRecord(raw)
  const plans: GameState['skillPlans'] = {}
  for (const { id } of Object.values(ROLES)) {
    const raw = saved[id]
    if (!Array.isArray(raw)) continue
    const plan = cleanPlan(raw, { role: id })
    // An empty one is a choice too. One whose branches are all gone is not.
    if (plan.length > 0 || raw.length === 0) plans[id] = plan
  }
  return plans
}

const isHelpEffect = (value: unknown): value is HelpEffect =>
  value === 'found' || value === 'convinced' || value === 'agreed'

const isContributionKind = (value: unknown): value is ContributionKind =>
  typeof value === 'string' && Object.hasOwn(CONTRIBUTIONS, value)

const hydrateParts = (raw: unknown): Contribution[] =>
  (Array.isArray(raw) ? raw : []).flatMap((entry): Contribution[] => {
    const { kind, personId, personName, effect, money } = toRecord(entry)
    if (!isContributionKind(kind) || typeof personId !== 'string') return []
    return [
      {
        kind,
        personId,
        personName: typeof personName === 'string' ? personName : personId,
        effect: isHelpEffect(effect) ? effect : null,
        money: typeof money === 'number' && Number.isFinite(money) ? money : null,
      },
    ]
  })

/** Drops what people did who are gone, and repeats. */
function hydrateInfluence(raw: unknown, staff: readonly StaffMember[]): InfluenceLink[] {
  const links = new Map<string, InfluenceLink>()
  for (const entry of Array.isArray(raw) ? raw : []) {
    const { kind, fromId, toId, times, decisive, money } = toRecord(entry)
    const from = staff.find(({ id }) => id === fromId)
    const to = staff.find(({ id }) => id === toId)
    if (!isContributionKind(kind) || !from || !to) continue
    links.set(`${kind}:${from.id}:${to.id}`, {
      kind,
      fromId: from.id,
      toId: to.id,
      times: toNumber(times, 0, 0),
      decisive: toNumber(decisive, 0, 0),
      money: toNumber(money, 0),
    })
  }
  return [...links.values()]
}

/** Drops what is about people and perks that are gone. */
function hydrateProof(raw: unknown, tick: number, staff: readonly StaffMember[]): ProofState {
  const saved = toRecord(raw)
  const readCount = (value: unknown): ProofCount | null => {
    const { times, recent } = toRecord(value)
    const ticks = Object.entries(toRecord(recent)).filter(
      (entry): entry is [string, number] => Number.isFinite(entry[1]),
    )
    const count = toNumber(times, 0, 0)
    if (count === 0 || ticks.length === 0) return null
    return { times: count, recent: Object.fromEntries(ticks.map(([id, at]) => [id, Math.min(tick, at)])) }
  }
  return Object.fromEntries(
    staff.flatMap(({ id }) => {
      const perks = Object.entries(toRecord(saved[id])).flatMap(([perkId, entry]) => {
        const counts = Object.entries(toRecord(entry)).flatMap(([proofId, value]) => {
          const count = Object.hasOwn(PROOFS, proofId) ? readCount(value) : null
          return count ? [[proofId, count]] : []
        })
        return PERKS_BY_ID.has(perkId) && counts.length > 0 ? [[perkId, Object.fromEntries(counts)]] : []
      })
      return perks.length > 0 ? [[id, Object.fromEntries(perks)]] : []
    }),
  )
}

function hydrateStaffReports(raw: unknown, accounts: Accounts, staff: readonly StaffMember[], { byId }: Market): StaffReportsState {
  const saved = toRecord(raw)
  const people = toRecord(saved.people)
  const readCall = (value: unknown): WorkCall | null => {
    const { assetId, money, tick } = toRecord(value)
    // The company may be gone. Its label still says which one it was.
    return typeof assetId === 'string' ? { assetId, money: toNumber(money, 0), tick: toNumber(tick, 0, 0) } : null
  }
  return {
    people: Object.fromEntries(
      staff.flatMap((member) => {
        if (!Object.hasOwn(people, member.id)) return []
        const report = toRecord(people[member.id])
        const recent = toRecord(report.recent)
        const seen = toRecord(report.seen)
        return [[member.id, complete<WorkReport>({
          saved: toNumber(report.saved, 0),
          right: toNumber(report.right, 0, 0),
          wrong: toNumber(report.wrong, 0, 0),
          best: readCall(report.best),
          worst: readCall(report.worst),
          found: toNumber(report.found, 0, 0),
          recent: { brought: toNumber(recent.brought, 0), paid: toNumber(recent.paid, 0, 0), days: toNumber(recent.days, 0, 0) },
          seen: {
            accountId: typeof seen.accountId === 'string' ? seen.accountId : member.accountId,
            brought: toNumber(seen.brought, 0),
            paid: toNumber(seen.paid, 0, 0),
          },
        })]]
      }),
    ),
    waiting: (Array.isArray(saved.waiting) ? saved.waiting : []).flatMap((entry): WaitingCall[] => {
      const { personId, accountId, assetId, side, price, amount, costs, endsTick } = toRecord(entry)
      if (typeof personId !== 'string' || typeof accountId !== 'string' || !accounts[accountId]) return []
      if (typeof assetId !== 'string' || !byId.has(assetId) || toNumber(price, 0, 0) <= 0) return []
      return [{
        personId,
        accountId,
        assetId,
        side: side === 1 ? 1 : -1,
        price: toNumber(price, 0, 0),
        amount: toNumber(amount, 0, 0),
        costs: toNumber(costs, 0),
        endsTick: toNumber(endsTick, 0, 0),
      }]
    }),
    invited: Object.fromEntries(
      Object.entries(toRecord(saved.invited)).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
    ),
  }
}

/** Drops what people learned who are gone, and kinds of mistakes that no longer exist. */
function hydrateMistakes(raw: unknown, staff: readonly StaffMember[]): MistakesState {
  const saved = toRecord(raw)
  return Object.fromEntries(
    staff.flatMap(({ id }) => {
      const learned = Object.entries(toRecord(saved[id])).flatMap(([matter, times]): [string, number][] => {
        const count = Object.hasOwn(MISTAKES, matter) ? toNumber(times, 0, 0) : 0
        return count > 0 ? [[matter, count]] : []
      })
      return learned.length > 0 ? [[id, Object.fromEntries(learned)]] : []
    }),
  )
}

function hydrateMistake(raw: unknown): Mistake | null {
  const { matter, isLearned } = toRecord(raw)
  return typeof matter === 'string' && Object.hasOwn(MISTAKES, matter) ? { matter, isLearned: isLearned === true } : null
}

/** Null if it is not complete, because half a thought would tell something wrong. */
function hydrateThought(raw: unknown): TradeThought | null {
  const { price, signals, expected, believed, tempted, trap, nature, read, knows, sure, chain } = toRecord(raw)
  const numbers = [price, expected, believed, tempted].map((value) => toNumber(value, NaN))
  const [at, truth, guess, fooled] = numbers
  if (at === undefined || truth === undefined || guess === undefined || fooled === undefined) return null
  if (!numbers.every(Number.isFinite)) return null
  const { links, isSold } = toRecord(chain)
  const goods = (Array.isArray(links) ? links : []).flatMap((link) => {
    const { goodId, isDearer } = toRecord(link)
    return typeof goodId === 'string' ? [{ goodId, isDearer: isDearer === true }] : []
  })
  const readMoves = (moves: unknown) =>
    Object.fromEntries(
      Object.entries(toRecord(moves)).filter((entry): entry is [string, number] => Number.isFinite(entry[1])),
    )
  return {
    price: at,
    signals: readMoves(signals),
    expected: truth,
    believed: guess,
    tempted: fooled,
    trap: typeof trap === 'string' ? trap : null,
    ...(typeof read === 'object' && read !== null && {
      read: readMoves(read),
      knows: Math.min(1, toNumber(knows, 0, 0)),
      sure: Math.min(1, toNumber(sure, 0, 0)),
    }),
    ...(typeof nature === 'string' && nature in LEANING_WORDS && { nature: nature as keyof typeof LEANING_WORDS }),
    ...(goods.length > 0 && { chain: { links: goods, isSold: isSold === true } }),
  }
}

/** Drops positions without a trader or without the shares: those are the player's. */
function hydrateDesk(
  raw: unknown,
  tick: number,
  staff: StaffMember[],
  accounts: Accounts,
  listings: ListingsState,
): DeskState {
  const saved = toRecord(raw)
  const toPastTick = (value: unknown) => Math.min(tick, toNumber(value, tick, 0))

  const { byId } = getMarket({ listings })
  const positions: DeskPosition[] = []
  for (const entry of Array.isArray(saved.positions) ? saved.positions : []) {
    const { traderId, accountId, assetId, research, ...rest } = toRecord(entry)
    const thought = hydrateThought(rest.thought)
    const account = Object.values(accounts).find(({ id }) => id === accountId)
    const shares = toNumber(rest.shares, 0, 0)
    if (!account || typeof assetId !== 'string' || !byId.has(assetId) || shares === 0) continue
    if (typeof traderId !== 'string' || !staff.some(({ id }) => id === traderId)) continue
    if (positions.some((p) => p.traderId === traderId && p.assetId === assetId && p.accountId === accountId)) continue
    const free = getFreeHolding({ desk: { positions } }, account, assetId)
    if (!free || free.shares < shares - SHARE_ROUNDING) continue
    const { analystId, share, effect } = toRecord(research)
    positions.push({
      traderId,
      accountId: account.id,
      assetId,
      shares,
      costBasis: toNumber(rest.costBasis, free.costBasis * (shares / free.shares), 0),
      costs: toNumber(rest.costs, 0, 0),
      openedTick: toPastTick(rest.openedTick),
      research: typeof analystId === 'string' ? { analystId, share: toShare(share, 0), ...(isHelpEffect(effect) && { effect }) } : null,
      ...(thought && { thought }),
    })
  }

  const trades = (Array.isArray(saved.trades) ? saved.trades : []).flatMap((entry): DeskTrade[] => {
    const { traderId, traderName, assetId, actionType, reason, profit, critical, contact, parts, costs, cause, ...rest } = toRecord(entry)
    const thought = hydrateThought(rest.thought)
    const opened = hydrateThought(rest.opened)
    const mistake = hydrateMistake(rest.mistake)
    if (typeof traderId !== 'string' || typeof assetId !== 'string') return []
    if (!isKnownAsset({ listings }, assetId) || (actionType !== 'buy' && actionType !== 'sell')) return []
    return [
      {
        tick: toPastTick(rest.tick),
        traderId,
        traderName: typeof traderName === 'string' ? traderName : traderId,
        assetId,
        actionType,
        shares: toNumber(rest.shares, 0, 0),
        total: toNumber(rest.total, 0, 0),
        reason: typeof reason === 'string' ? reason : '',
        profit: typeof profit === 'number' ? profit : null,
        ...(typeof critical === 'number' && { critical }),
        ...(typeof contact === 'number' && { contact }),
        parts: hydrateParts(parts),
        ...(typeof costs === 'number' && { costs }),
        ...(typeof cause === 'string' && { cause }),
        ...(thought && { thought }),
        ...(mistake && { mistake }),
        ...(opened && { opened: { ...opened, tick: toPastTick(toRecord(rest.opened).tick) } }),
      },
    ]
  })
  const looks: Record<string, DeskLook> = {}
  for (const { id } of staff) {
    const { subject, untilTick } = toRecord(toRecord(saved.looks)[id])
    if (typeof untilTick !== 'number') continue
    const { assetId, action } = toRecord(subject)
    const isKnown = typeof assetId === 'string' && byId.has(assetId) && (action === 'buy' || action === 'sell')
    // Nobody studies anything for longer than that, whatever the save says.
    const latest = tick + 2 * LOOK_DAYS * TICKS_PER_DAY
    looks[id] = { subject: isKnown ? { assetId, action } : null, untilTick: Math.min(latest, toNumber(untilTick, tick, 0)) }
  }
  return { looks, positions, trades: trades.slice(0, DESK_LOG_LENGTH) }
}

/** Drops unknown items and repeats. Installed items that do not fit go to storage. */
function hydrateOffice(raw: unknown, defaults: OfficeState): OfficeState {
  const saved = toRecord(raw)
  const housekeeping = toRecord(saved.housekeeping)
  const usual = defaults.housekeeping
  const tier = OFFICE_TIERS.find((t) => t.id === saved.tierId) ?? OFFICE_TIERS[0]

  const owned = new Map<string, OwnedEquipment>()
  for (const entry of Array.isArray(saved.owned) ? saved.owned : []) {
    const { itemId, level } = toRecord(entry)
    const item = EQUIPMENT_BY_ID.get(String(itemId))
    if (!item || owned.has(item.id)) continue
    owned.set(item.id, {
      itemId: item.id,
      level: Math.min(item.levels.length, Math.floor(toNumber(level, 1, 1))),
    })
  }

  const installed = new Set<string>()
  let used = 0
  for (const entry of Array.isArray(saved.installedIds) ? saved.installedIds : []) {
    const item = EQUIPMENT_BY_ID.get(String(entry))
    if (!item || !owned.has(item.id) || installed.has(item.id)) continue
    if (used + item.slots > tier.equipmentSlots) continue
    installed.add(item.id)
    used += item.slots
  }
  return {
    tierId: tier.id,
    owned: [...owned.values()],
    installedIds: [...installed],
    housekeeping: {
      cleanliness: toShare(housekeeping.cleanliness, usual.cleanliness),
      cleaners: Math.floor(toNumber(housekeeping.cleaners, 0, 0)),
      rngState: toNumber(housekeeping.rngState, usual.rngState) >>> 0,
    },
    seats: hydrateSeats(saved.seats),
  }
}

/** Nobody sits in two places. Pairs with people who are gone end on the next day. */
function hydrateSeats(raw: unknown): SeatPair[] {
  const seated = new Set<unknown>()
  return (Array.isArray(raw) ? raw : []).flatMap((entry): SeatPair[] => {
    const { ids, sinceTick } = toRecord(entry)
    const [a, b] = Array.isArray(ids) ? ids : []
    if (typeof a !== 'string' || typeof b !== 'string' || a === b) return []
    if (seated.has(a) || seated.has(b)) return []
    seated.add(a).add(b)
    return [{ ids: [a, b], sinceTick: toNumber(sinceTick, 0, 0) }]
  })
}

/** Stops of unknown accounts or assets are dropped. */
function hydrateRisk(
  raw: unknown,
  accounts: Accounts,
  staff: readonly StaffMember[],
  { byId }: Market,
): RiskState {
  const { stops, refused } = toRecord(raw)
  const counts = toRecord(refused)
  return {
    refused: Object.fromEntries(
      staff.filter(({ id }) => Object.hasOwn(counts, id)).map(({ id }) => [id, toNumber(counts[id], 0, 0)]),
    ),
    stops: (Array.isArray(stops) ? stops : []).flatMap((entry): TradeStop[] => {
      const { accountId, assetId, officerId, price, endsTick } = toRecord(entry)
      if (typeof accountId !== 'string' || !accounts[accountId]) return []
      if (typeof assetId !== 'string' || !byId.has(assetId)) return []
      // A stop holds until it ends, also when the officer has left.
      if (typeof officerId !== 'string') return []
      return [
        { accountId, assetId, officerId, price: toNumber(price, 0, 0), endsTick: toNumber(endsTick, 0, 0) },
      ]
    }),
  }
}

/** A save without a usable market cycle starts one at its current tick. */
function hydrateMacro(raw: unknown, tick: number): MacroState {
  const saved = toRecord(raw)
  const regime = REGIMES_BY_ID.get(String(saved.regimeId))
  if (!regime) return createMacroState(tick)
  const latest = tick + regime.maxDays * TICKS_PER_DAY
  return {
    regimeId: regime.id,
    startedTick: Math.min(tick, toNumber(saved.startedTick, tick, 0)),
    shiftTick: Math.min(latest, toNumber(saved.shiftTick, latest, tick)),
  }
}

/** Drops rules that no longer make sense, such as one for an unknown asset. */
function hydrateAutomation(
  raw: unknown,
  tick: number,
  accounts: Accounts,
  listings: ListingsState,
): AutomationState {
  const saved = toRecord(raw)
  const toPastTick = (value: unknown) =>
    typeof value === 'number' && value >= 0 ? Math.min(tick, value) : null

  const rules = new Map<string, AutomationRule>()
  for (const entry of Array.isArray(saved.rules) ? saved.rules : []) {
    const rule = toRecord(entry)
    // Checked right below, before anything reads it.
    const settings = pickSettings(rule as unknown as RuleSettings)
    if (typeof rule.id !== 'string' || rules.has(rule.id) || getSettingsError(settings, getMarket({ listings }))) {
      continue
    }
    if (rules.size >= MAX_AUTOMATION_RULES) break
    rules.set(rule.id, {
      ...settings,
      id: rule.id,
      accountId: toAccountId(rule.accountId, accounts),
      enabled: rule.enabled === true,
      priority: toNumber(rule.priority, Infinity),
      lastTriggeredTick: toPastTick(rule.lastTriggeredTick),
      // Can lie ahead of now, when the rule acted on a forecast.
      lastRegimeTick: typeof rule.lastRegimeTick === 'number' ? rule.lastRegimeTick : null,
      runs: toNumber(rule.runs, 0, 0),
    })
  }

  const log = (Array.isArray(saved.log) ? saved.log : []).flatMap((entry): AutomationLogEntry[] => {
    const { tick: at, ruleId, triggerType, actionType, assetId, ...rest } = toRecord(entry)
    const isKnown =
      typeof ruleId === 'string' &&
      isTriggerType(triggerType) &&
      (actionType === 'buy' || actionType === 'sell') &&
      typeof assetId === 'string' &&
      isKnownAsset({ listings }, assetId)
    if (!isKnown) return []
    return [
      {
        tick: toNumber(at, 0, 0),
        ruleId,
        triggerType,
        actionType,
        assetId,
        shares: toNumber(rest.shares, 0, 0),
        total: toNumber(rest.total, 0, 0),
        costs: toNumber(rest.costs, 0, 0),
        early: rest.early === true,
        ...(typeof rest.traderName === 'string' && { traderName: rest.traderName }),
      },
    ]
  })

  return {
    rules: renumber([...rules.values()].sort((a, b) => a.priority - b.priority)),
    log: log.slice(0, AUTOMATION_LOG_LENGTH),
    checkProgress: toNumber(saved.checkProgress, 0, 0),
  }
}

/** Anything saved before accounts existed belongs to the trading firm. */
const toAccountId = (value: unknown, accounts: Accounts): AccountId =>
  typeof value === 'string' && Object.hasOwn(accounts, value) ? value : FIRM_ID

function hydrateReserve(raw: unknown, fresh: CashReserve): CashReserve {
  const { unit, size } = toRecord(raw)
  if ((unit !== 'percent' && unit !== 'money') || typeof size !== 'number') return fresh
  const reserve: CashReserve = { unit, size }
  return getReserveError(reserve) ? fresh : reserve
}

const hydrateSavings = (raw: unknown, accounts: Accounts): GameState['savings'] =>
  Object.fromEntries(
    Object.entries(toRecord(raw))
      .filter(([accountId]) => Object.hasOwn(accounts, accountId))
      .map(([accountId, plan]) => [accountId, { goals: hydrateGoals(toRecord(plan).goals) }]),
  )

const hydrateGoals = (raw: unknown): SavingsGoal[] => (Array.isArray(raw) ? raw : []).flatMap(hydrateGoal)

function hydrateGoal(raw: unknown, index: number): SavingsGoal[] {
  const { kind, args, isAutomatic } = toRecord(raw)
  if (typeof kind !== 'string' || !isGoalKind(kind) || !Array.isArray(args)) return []
  const isArg = (arg: unknown): arg is GoalArg => typeof arg === 'string' || Number.isFinite(arg)
  if (!args.every(isArg)) return []
  return [complete<SavingsGoal>({ id: index + 1, kind, args, isAutomatic: isAutomatic === true })]
}

function hydrateAccount(
  raw: unknown,
  fresh: AccountState,
  assets: Readonly<Record<AssetId, AssetState>>,
): AccountState {
  const saved = toRecord(raw)
  const rawHoldings = toRecord(saved.holdings)
  const rawAccrued = toRecord(saved.accruedDividends)
  const upkeep = toRecord(saved.upkeep)
  const stats = toRecord(saved.stats)

  const holdings: Record<AssetId, Holding> = {}
  const accruedDividends: Record<AssetId, number> = {}
  for (const id of Object.keys(assets)) {
    const holding = toRecord(rawHoldings[id])
    const shares = toNumber(holding.shares, 0, 0)
    if (shares > 0) {
      const value = shares * (assets[id]?.price ?? 0)
      holdings[id] = { shares, costBasis: toNumber(holding.costBasis, value, 0) }
    }
    const accrued = toNumber(rawAccrued[id], 0, 0)
    if (accrued > 0) accruedDividends[id] = accrued
  }

  return {
    id: fresh.id,
    name: typeof saved.name === 'string' ? saved.name : fresh.name,
    cash: toNumber(saved.cash, fresh.cash),
    reserve: hydrateReserve(saved.reserve, fresh.reserve),
    holdings,
    accruedDividends,
    reinvestsDividends: saved.reinvestsDividends === true,
    sweepableDividends: toNumber(saved.sweepableDividends, 0, 0),
    upkeep: {
      unpaid: toNumber(upkeep.unpaid, 0, 0),
      paidFromDividends: toNumber(upkeep.paidFromDividends, 0, 0),
      paidFromCash: toNumber(upkeep.paidFromCash, 0, 0),
    },
    stats: {
      totalDividends: toNumber(stats.totalDividends, 0),
      totalFees: toNumber(stats.totalFees, 0),
      realizedPnl: toNumber(stats.realizedPnl, 0),
    },
  }
}

function hydrateAccounts(raw: unknown, assets: Readonly<Record<AssetId, AssetState>>): Accounts {
  const saved = toRecord(raw)
  const accounts: Accounts = { firm: hydrateAccount(saved.firm, createFirmAccount(), assets) }
  for (const [id, account] of Object.entries(saved)) {
    if (id === FIRM_ID || !isRecord(account)) continue
    accounts[id] = hydrateAccount(account, createAccount(id, id, 0), assets)
  }
  return accounts
}

/**
 * Stocks that joined and left during this game. A listing that is not sound is
 * dropped, and its company goes on without a stock.
 */
function hydrateListings(raw: unknown): ListingsState {
  const saved = toRecord(raw)
  const removed: ListingsState['removed'] = {}
  for (const [id, entry] of Object.entries(toRecord(saved.removed))) {
    const { ticker, name } = toRecord(entry)
    removed[id] = {
      ticker: typeof ticker === 'string' ? ticker : id,
      name: typeof name === 'string' ? name : id,
    }
  }

  const added: StockListing[] = []
  for (const entry of Array.isArray(saved.added) ? saved.added : []) {
    // Checked right here, before anything reads it.
    const listing = toRecord(entry) as unknown as StockListing
    if (!isSoundListing(listing)) continue
    if (getMarket({ listings: { added, removed, funds: {} } }).byId.has(listing.id)) continue
    added.push(listing)
  }

  const { byId } = getMarket({ listings: { added, removed, funds: {} } })
  const funds: ListingsState['funds'] = {}
  for (const { id } of ETFS) {
    const entries = toRecord(saved.funds)[id]
    if (!Array.isArray(entries)) continue
    const constituents = entries.flatMap((entry): Constituent[] => {
      const { assetId, weight } = toRecord(entry)
      if (typeof assetId !== 'string' || byId.get(assetId)?.kind !== 'stock') return []
      return toNumber(weight, 0, 0) > 0 ? [{ assetId, weight: Number(weight) }] : []
    })
    // An empty fund is one that lost its last stock.
    if (constituents.length > 0 || entries.length === 0) funds[id] = constituents
  }
  return { added, removed, funds }
}

function isSoundListing(listing: StockListing): boolean {
  const { id, ticker, name, sector, product, price, beta, dividendYield } = listing
  const { basePrice, marketCapBn, priceEarnings, netMargin, volatility, floatShare = 1 } = listing
  return (
    [id, ticker, name, product].every((text) => typeof text === 'string' && text !== '') &&
    SECTORS.some((s) => s.id === sector) &&
    [price ?? basePrice, basePrice, marketCapBn, priceEarnings, netMargin, volatility, floatShare].every(
      (value) => Number.isFinite(value) && value > 0,
    ) &&
    floatShare <= 1 &&
    [beta, dividendYield].every((value) => Number.isFinite(value) && value >= 0)
  )
}

function hydrateAssets(raw: unknown, { assets: all, etfs, byId }: Market): Record<AssetId, AssetState> {
  const saved = toRecord(raw)
  const assets: Record<AssetId, AssetState> = {}
  for (const def of all) {
    const fallback = def.kind === 'stock' ? def.price : def.basePrice
    const asset = toRecord(saved[def.id])
    const price = clampPrice(def, toNumber(asset.price, fallback))
    const history = (Array.isArray(asset.history) ? asset.history : [])
      .filter((p): p is number => typeof p === 'number' && Number.isFinite(p) && p > 0)
      .slice(-HISTORY_LENGTH)
    const moves = Object.fromEntries(
      Object.entries(toRecord(asset.moves)).filter(([, move]) => Number.isFinite(move)),
    ) as AssetState['moves']
    assets[def.id] = { price, history: history.length > 0 ? history : [price], moves }
  }
  for (const def of etfs) {
    const asset = assets[def.id]
    // Only a fund that is new to this save has no price yet. The next tick works out all others.
    if (!asset || isRecord(saved[def.id])) continue
    asset.price = computeEtfPrice(def, assets, byId)
    asset.history = [asset.price]
  }
  return assets
}

function hydrateGoods(raw: unknown): GoodsState {
  const saved = toRecord(raw)
  const goods = createGoods()
  for (const [id, good] of Object.entries(goods)) {
    const { price, quality, buyers } = toRecord(saved[id])
    const { annual, shortage } = toRecord(buyers)
    goods[id] = complete<GoodState>({
      price: clampGoodPrice(toNumber(price, good.price)),
      quality: isRecord(quality) ? hydrateQuality(quality) : undefined,
      buyers:
        toNumber(annual, 0, 0) > 0
          ? { annual: toNumber(annual, 0, 0), shortage: toNumber(shortage, 0) }
          : good.buyers,
    })
  }
  return goods
}

function hydrateQuality({ usual, margin, record, pressure }: RawRecord): GoodQuality {
  return {
    usual: Math.min(MAX_QUALITY, toNumber(usual, 1, 1)),
    margin: Math.min(1, toNumber(margin, 0, 0)),
    record: Math.min(MAX_QUALITY, Math.floor(toNumber(record, 1, 1))),
    pressure: (Array.isArray(pressure) ? pressure : [])
      .slice(0, MAX_QUALITY)
      .map((value) => Math.min(1, toNumber(value, 0, -1))),
  }
}

/** Drops products that no longer exist. A company left without any keeps its default. */
function hydrateLines(raw: unknown, fallback: ProductLine[]): ProductLine[] {
  const toLevel = (value: unknown, or: number) =>
    Math.min(MAX_QUALITY, Math.floor(toNumber(value, or, 1)))
  const lines = (Array.isArray(raw) ? raw : []).flatMap((entry): ProductLine[] => {
    const { goodId, share, quality, aim, technology, suppliers, demandShare, netMargin } = toRecord(entry)
    if (typeof goodId !== 'string' || !GOODS_BY_ID.has(goodId)) return []
    return [
      complete<ProductLine>({
        goodId,
        share: toNumber(share, 0, 0),
        quality: toLevel(quality, 1),
        aim: Number.isFinite(aim) ? toLevel(aim, 1) : undefined,
        technology: toLevel(technology, 1),
        demandShare: Number.isFinite(demandShare) ? toNumber(demandShare, 0, 0) : undefined,
        netMargin: Number.isFinite(netMargin) ? Number(netMargin) : undefined,
        suppliers: Object.fromEntries(
          Object.entries(toRecord(suppliers)).filter(
            (link): link is [string, string] => typeof link[1] === 'string',
          ),
        ),
      }),
    ]
  })
  const total = lines.reduce((sum, { share }) => sum + share, 0)
  if (total <= 0) return fallback
  // Leaves sound shares exactly as they are.
  if (Math.abs(total - 1) < 1e-9) return lines
  return lines.map((line) => ({ ...line, share: line.share / total }))
}

/**
 * Every stock has a company. Others, such as one the player founded, are described
 * by the save alone.
 */
/**
 * A stock that an update added knows as much as most others by now. Otherwise the makers
 * of a new part would hold back everyone who needs it.
 */
function catchUpNewStocks(companies: Record<CompanyId, CompanyState>, saved: RawRecord): void {
  const known = Object.values(saved).flatMap((entry) =>
    hydrateLines(toRecord(entry).lines, []).map(({ technology }) => technology),
  )
  if (known.length === 0) return
  const usual = Math.max(1, Math.round(known.reduce((sum, level) => sum + level, 0) / known.length))
  for (const [id, company] of Object.entries(companies)) {
    if (Object.hasOwn(saved, id)) continue
    const lines = company.lines.map((line) => ({ ...line, quality: usual, technology: usual }))
    companies[id] = { ...company, lines }
  }
}

function hydrateCompanies(raw: unknown, { stocks }: Market): Record<CompanyId, CompanyState> {
  const saved = toRecord(raw)
  const companies = createCompanies(stocks)
  catchUpNewStocks(companies, saved)
  for (const [id, entry] of Object.entries(saved)) {
    const { name, ownerId, revenueAnnual, netMargin, demandAnnual, leader, strain, trust } = toRecord(entry)
    const { lines, workers, departments, lossDays, fixedCostsAnnual, factory } = toRecord(entry)
    const { management, groupIncome, mine, claims, contracts, contractLimit, contractsSaved, brand, visits } = toRecord(entry)
    const listed = Object.hasOwn(companies, id) ? companies[id] : undefined
    if (!listed && typeof name !== 'string') continue
    const revenue = toNumber(revenueAnnual, listed?.revenueAnnual ?? 0, 0)
    companies[id] = complete<CompanyState>({
      name: listed?.name ?? String(name),
      ownerId: typeof ownerId === 'string' ? ownerId : null,
      revenueAnnual: revenue,
      netMargin: toNumber(netMargin, listed?.netMargin ?? 0),
      demandAnnual: toNumber(demandAnnual, revenue, 0),
      leader: isRecord(leader) ? hydrateLeader(leader) : null,
      strain: toNumber(strain, 0, 0),
      trust: Math.min(1, toNumber(trust, 1, 0)),
      lines: hydrateLines(lines, listed?.lines ?? []),
      workers: isRecord(workers) ? hydrateWorkers(workers) : null,
      departments: hydrateDepartments(departments, isRecord(factory) && hasManager(hydrateFactory(factory))),
      lossDays: Math.floor(toNumber(lossDays, 0, 0)),
      fixedCostsAnnual: toNumber(fixedCostsAnnual, 0, 0) || undefined,
      factory: isRecord(factory) ? hydrateFactory(factory) : undefined,
      management: hydrateManagement(management),
      groupIncome: isRecord(groupIncome)
        ? {
            profit: toNumber(groupIncome.profit, 0),
            supply: toNumber(groupIncome.supply, 0),
            contracts: toNumber(groupIncome.contracts, 0),
            swing: toNumber(groupIncome.swing, 0),
          }
        : undefined,
      mine:
        isRecord(mine) && typeof mine.typeId === 'string'
          ? { typeId: mine.typeId, left: mine.left === null ? null : toNumber(mine.left, 0, 0) }
          : undefined,
      brand: isRecord(brand) ? hydrateBrand(brand) : undefined,
      claims: Array.isArray(claims) ? hydrateClaims(claims) : undefined,
      contracts: Array.isArray(contracts) ? hydrateContracts(contracts) : undefined,
      contractLimit:
        contractLimit === null || (typeof contractLimit === 'number' && isValidContractLimit(contractLimit))
          ? contractLimit
          : undefined,
      contractsSaved: toNumber(contractsSaved, 0) || undefined,
      visits: Array.isArray(visits) ? hydrateVisits(visits) : undefined,
      eventAnswer: hydrateEventAnswer(toRecord(entry).eventAnswer),
    })
  }
  return dropBrokenOwners(companies)
}

/** Drops sites of an unknown size. A permit that is under way arrives as planned. */
function hydrateFactory(saved: RawRecord): FactoryState {
  const fresh = createFactory(INDUSTRIES_BY_ID.get(String(saved.industryId)) ?? INDUSTRIES[0])
  const sites = (Array.isArray(saved.sites) ? saved.sites : []).flatMap((entry): FactorySite[] => {
    const { id, tierId, regionId, productId, status, permitTick, area, sections, lines, usedTo, building, upgrades, team } =
      toRecord(entry)
    const tier = SITE_TIERS_BY_ID.get(String(tierId))
    if (typeof id !== 'number' || !tier) return []
    if (status !== 'applied' && status !== 'permitted' && status !== 'building' && status !== 'open') return []
    return [
      {
        id,
        tierId: tier.id,
        ...(typeof regionId === 'string' && REGIONS_BY_ID.has(regionId) && { regionId }),
        ...(typeof productId === 'string' && { productId }),
        status,
        permitTick: toNumber(permitTick, 0, 0),
        ...hydrateSections(tier, status, permitTick, area, sections),
        lines: Math.floor(toNumber(lines, 0, 0)),
        // Nobody loses a plant that was built before its people mattered.
        usedTo: Math.floor(
          toNumber(usedTo, toNumber(lines, 0, 0) + (Array.isArray(building) ? building.length : 0), 0),
        ),
        building: (Array.isArray(building) ? building : []).filter(Number.isFinite),
        upgrades: [...new Set(Array.isArray(upgrades) ? upgrades : [])].filter(
          (upgrade): upgrade is string => SITE_UPGRADES_BY_ID.has(upgrade as string),
        ),
        team: hydrateTeam(team),
      },
    ]
  })
  return complete<FactoryState>({
    industryId: fresh.industryId,
    sites,
    keyPeople: hydrateKeyPeople(saved.keyPeople, KEY_POSTS.filter(({ scope }) => scope === 'company')),
    regions: hydrateRegions(saved.regions),
    loan: toNumber(saved.loan, fresh.loan, 0),
    mood: Math.min(1, toNumber(saved.mood, fresh.mood, 0)),
    cleanliness: Math.min(1, toNumber(saved.cleanliness, fresh.cleanliness, 0)),
    cleaners: Math.floor(toNumber(saved.cleaners, 0, 0)),
    leaving: toNumber(saved.leaving, 0, 0),
    freight: hydrateFreight(saved.freight),
    fleet: hydrateFleet(saved.fleet),
    pace: toNumber(saved.pace, fresh.pace, 0),
    bigOrders: hydrateBigOrders(saved.bigOrders, sites),
    talents: hydrateTalents(saved.talents),
  })
}

/** Before sections, a site was built in one piece. One that was under way still is. */
function hydrateSections(
  tier: SiteTier,
  status: FactorySite['status'],
  permitTick: unknown,
  area: unknown,
  sections: unknown,
): Pick<FactorySite, 'area' | 'sections'> {
  if (Array.isArray(sections)) {
    return {
      area: Math.min(tier.area, toNumber(area, 0, 0)),
      sections: sections.filter(Number.isFinite).slice(0, tier.area / SECTION_AREA),
    }
  }
  if (status !== 'building') return {}
  const readyTick = toNumber(permitTick, 0, 0)
  return { area: 0, sections: Array.from({ length: tier.area / SECTION_AREA }, () => readyTick) }
}

function hydrateRegions(raw: unknown): FactoryState['regions'] {
  const saved = toRecord(raw)
  return Object.fromEntries(
    REGIONS.filter(({ id }) => Object.hasOwn(saved, id)).map((region): [string, RegionState] => {
      const { id } = region
      const { leader, reviewTick, rngState, spending } = toRecord(saved[id])
      return [
        id,
        complete<RegionState>({
          leader: hydrateKeyPerson(leader, LEADER_ROLE),
          reviewTick: toNumber(reviewTick, 0, 0),
          rngState: typeof rngState === 'number' ? toNumber(rngState, 1, 0) >>> 0 : null,
          spending: Math.min(1, toNumber(spending, getUsualSpending(region), 0)),
        }),
      ]
    }),
  )
}

function hydrateTeam(raw: unknown): PlantTeam {
  const { manager, keyPeople } = toRecord(raw)
  return {
    manager: hydrateKeyPerson(manager, MANAGER_SLOT),
    keyPeople: hydrateKeyPeople(keyPeople, KEY_POSTS.filter(({ scope }) => scope === 'plant')),
  }
}

function hydrateFleet(raw: unknown): Fleet {
  const { trucks, limit } = toRecord(raw)
  return { trucks: toNumber(trucks, 0, 0), limit: Math.min(1, toNumber(limit, 0, 0)) }
}

/** An option that is gone ends right away. */
function hydrateEventAnswer(raw: unknown): CompanyState['eventAnswer'] {
  const { choiceId, optionId } = toRecord(raw)
  if (typeof choiceId !== 'string' || typeof optionId !== 'string') return undefined
  return findOption(choiceId, optionId) && { choiceId, optionId }
}

/** Drops kinds of visits that are gone. */
const hydrateVisits = (saved: unknown[]): GroupVisit[] =>
  saved.flatMap((entry): GroupVisit[] => {
    const { taskId, personId, name, fromName, untilTick, strength, saved: money, isOver } = toRecord(entry)
    if (typeof taskId !== 'string' || !Object.hasOwn(VISIT_KINDS, taskId)) return []
    if (typeof personId !== 'string' || typeof name !== 'string') return []
    return [
      complete<GroupVisit>({
        taskId: taskId as VisitTaskId,
        personId,
        name,
        fromName: typeof fromName === 'string' ? fromName : '',
        untilTick: toNumber(untilTick, 0, 0),
        strength: Math.min(VISIT_KINDS[taskId as VisitTaskId].most, toNumber(strength, 0, 0)),
        saved: toNumber(money, 0, 0),
        isOver: isOver === true,
      }),
    ]
  })

/** Whoever is made for a job that is gone stays an ordinary worker. */
function hydrateTalents(raw: unknown): TalentsState {
  const { rngState, people } = toRecord(raw)
  return complete<TalentsState>({
    rngState: typeof rngState === 'number' ? toNumber(rngState, 1, 0) >>> 0 : null,
    people: (Array.isArray(people) ? people : []).flatMap((entry): Talent[] => {
      const { id, name, skill, salaryAnnual, slot, foundBy, potential } = toRecord(entry)
      if (typeof id !== 'string' || typeof name !== 'string' || typeof slot !== 'string') return []
      if (slot !== MANAGER_SLOT && !KEY_POSTS_BY_ID.has(slot)) return []
      return [
        complete<Talent>({
          id,
          // They follow from the id.
          traits: undefined,
          potential: hydratePotential(potential),
          name,
          skill: Math.min(MAX_SKILL, toNumber(skill, MIN_SKILL, MIN_SKILL)),
          salaryAnnual: toNumber(salaryAnnual, 0, 0),
          slot,
          foundBy: typeof foundBy === 'string' ? foundBy : '',
        }),
      ]
    }),
  })
}

/** Drops orders of plants that are gone. */
function hydrateBigOrders(raw: unknown, sites: readonly FactorySite[]): BigOrdersState {
  const { rngState, running, done } = toRecord(raw)
  const toText = (value: unknown) => (typeof value === 'string' ? value : '')
  return complete<BigOrdersState>({
    rngState: typeof rngState === 'number' ? toNumber(rngState, 1, 0) >>> 0 : null,
    running: (Array.isArray(running) ? running : []).flatMap((entry): BigOrder[] => {
      const { siteId, customer, managerName, amount, made, byShift, profitShare, dueTick, hasShift, shiftLeader } =
        toRecord(entry)
      const size = toNumber(amount, 0, 0)
      if (size === 0 || !sites.some(({ id }) => id === siteId)) return []
      const { id, name } = toRecord(shiftLeader)
      return [
        complete<BigOrder>({
          siteId: Number(siteId),
          customer: toText(customer),
          managerName: toText(managerName),
          amount: size,
          made: Math.min(size, toNumber(made, 0, 0)),
          byShift: Math.min(size, toNumber(byShift, 0, 0)),
          profitShare: toNumber(profitShare, 0),
          dueTick: toNumber(dueTick, 0, 0),
          hasShift: hasShift === true,
          shiftLeader: typeof id === 'string' && typeof name === 'string' ? { id, name } : null,
        }),
      ]
    }),
    done: (Array.isArray(done) ? done : []).slice(0, BIG_ORDER_LOG).map((entry) => {
      const { tick, siteId, customer, managerName, isInTime, profit, parts } = toRecord(entry)
      return complete<BigOrderResult>({
        tick: toNumber(tick, 0, 0),
        siteId: toNumber(siteId, 0, 0),
        customer: toText(customer),
        managerName: toText(managerName),
        isInTime: isInTime === true,
        profit: toNumber(profit, 0),
        parts: hydrateParts(parts),
      })
    }),
  })
}

function hydrateFreight(raw: unknown): FreightContract[] {
  return (Array.isArray(raw) ? raw : []).flatMap((entry): FreightContract[] => {
    const { trucks, rate, endTick } = toRecord(entry)
    const count = Math.floor(toNumber(trucks, 0, 0))
    if (count === 0) return []
    return [{ trucks: count, rate: toNumber(rate, 1, 0), endTick: toNumber(endTick, 0, 0) }]
  })
}

/** Drops permits for places that no longer exist. */
function hydrateClaims(raw: unknown[]): MineClaim[] {
  return raw.flatMap((entry): MineClaim[] => {
    const { id, typeId, permitTick } = toRecord(entry)
    if (typeof id !== 'number' || typeof typeId !== 'string' || !MINES_BY_ID.has(typeId)) return []
    return [{ id, typeId, permitTick: toNumber(permitTick, 0, 0) }]
  })
}

function hydrateContracts(raw: unknown[]): SupplyContract[] {
  return raw.flatMap((entry): SupplyContract[] => {
    const { goodId, supplierId, volumeAnnual, price, endTick } = toRecord(entry)
    if (typeof goodId !== 'string' || typeof supplierId !== 'string') return []
    return [
      {
        goodId,
        supplierId,
        volumeAnnual: toNumber(volumeAnnual, 0, 0),
        price: toNumber(price, 1, 0),
        endTick: toNumber(endTick, 0, 0),
      },
    ]
  })
}

/** Without a sound CEO there is no team. */
function hydrateManagement(raw: unknown): ManagementState | undefined {
  const { ceo: savedCeo, team, reviewTick, rngState, paidMultiple, extraMoney } = toRecord(raw)
  const ceo = hydrateKeyPerson(savedCeo, CEO_ROLE)
  if (!ceo) return undefined
  return complete<ManagementState>({
    ceo,
    team: hydrateKeyPeople(team, MANAGEMENT_POSTS),
    reviewTick: toNumber(reviewTick, 0, 0),
    rngState: toNumber(rngState, 1, 0) >>> 0,
    paidMultiple: toNumber(paidMultiple, 0, 0) || undefined,
    extraMoney: isRecord(extraMoney) ? hydrateExtraMoney(extraMoney) : undefined,
  })
}

function hydrateExtraMoney({ share, fund, knowHow, lastUse }: RawRecord): ExtraMoneyState {
  const { useId, amount } = toRecord(lastUse)
  return {
    share: Math.min(1, toNumber(share, 0, 0)),
    fund: toNumber(fund, 0, 0),
    knowHow: toNumber(knowHow, 0, 0),
    lastUse: typeof useId === 'string' ? { useId, amount: toNumber(amount, 0, 0) } : null,
  }
}

/** Drops people whose job no longer exists. */
function hydrateKeyPeople(
  raw: unknown,
  posts: readonly { id: string }[],
): Record<string, KeyPerson> {
  const saved = toRecord(raw)
  const keyPeople: Record<string, KeyPerson> = {}
  for (const { id } of posts) {
    const person = Object.hasOwn(saved, id) ? hydrateKeyPerson(saved[id], id) : null
    if (person) keyPeople[id] = person
  }
  return keyPeople
}

/** People from before skill trees start at level 1. */
function hydrateKeyPerson(raw: unknown, role: string): KeyPerson | null {
  const { id, name, traits, potential, skill, salaryAnnual, level, xp, perks, line, skillPlan, mind, items, feats } = toRecord(raw)
  if (typeof id !== 'string' || typeof name !== 'string') return null
  const reached = Math.min(MAX_STAFF_LEVEL, Math.floor(toNumber(level, 1, 1)))
  return {
    id,
    name,
    skill: Math.min(MAX_SKILL, toNumber(skill, MIN_SKILL, MIN_SKILL)),
    salaryAnnual: toNumber(salaryAnnual, 0, 0),
    role,
    level: reached,
    xp: toNumber(xp, 0, 0),
    traits: readTraits(traits, { id, role }),
    potential: hydratePotential(potential),
    ...cleanItems(items, hydratePerks(perks), role, reached),
    feats: hydrateFeats(feats),
    line: readLine(line),
    skillPlan: readPlan(skillPlan, { role, line: readLine(line) }),
    ...(isRecord(mind) && { mind: hydrateMind(mind) }),
  }
}

function hydrateMind({ wishId, trust }: RawRecord): Mind {
  const fresh = createMind()
  return complete<Mind>({
    wishId: typeof wishId === 'string' && WISHES_BY_ID.has(wishId) ? wishId : null,
    trust: Math.min(1, toNumber(trust, fresh.trust, 0)),
  })
}

const hydrateLeader = ({ skill, boldness }: RawRecord): CompanyLeader => ({
  skill: Math.min(MAX_SKILL, toNumber(skill, MIN_SKILL, MIN_SKILL)),
  boldness: Math.min(1, toNumber(boldness, 0, 0)),
})

/** A stock without a sound report is seen as it is until the next one. */
function hydrateReports(raw: unknown, now: number, { stocks }: Market): GameState['reports'] {
  const saved = toRecord(raw)
  const reports: GameState['reports'] = {}
  for (const { id } of stocks) {
    const { tick, revenueAnnual, profitAnnual, growthAnnual } = toRecord(saved[id])
    const numbers = [tick, revenueAnnual, profitAnnual, growthAnnual]
    if (!numbers.every((n) => Number.isFinite(n)) || Number(tick) > now) continue
    reports[id] = {
      tick: Number(tick),
      revenueAnnual: Number(revenueAnnual),
      profitAnnual: Number(profitAnnual),
      growthAnnual: Number(growthAnnual),
    }
  }
  return reports
}

/** People of a tier that no longer exists count as newly hired. */
function hydrateWorkers(saved: RawRecord): Workforce {
  const workers = createWorkers(0)
  for (const [id, value] of Object.entries(saved)) {
    const tierId = Object.hasOwn(workers, id) ? id : WORKER_TIERS[0].id
    workers[tierId] = (workers[tierId] ?? 0) + Math.floor(toNumber(value, 0, 0))
  }
  return workers
}

function hydrateBrand({ level, usual, effort }: Record<string, unknown>): BrandState {
  const plain = createBrand()
  return {
    level: Math.min(100, toNumber(level, plain.level, 1)),
    usual: Math.min(100, toNumber(usual, plain.usual, 1)),
    effort: toNumber(effort, plain.effort, 0),
  }
}

/** A factory with a manager has every department, also those added after the save. */
function hydrateDepartments(raw: unknown, isComplete: boolean): CompanyState['departments'] {
  const saved = toRecord(raw)
  const departments: CompanyState['departments'] = {}
  for (const { id } of DEPARTMENTS) {
    if (!isRecord(saved[id]) && !isComplete) continue
    const { skill, budgetAnnual, fund, effort } = toRecord(saved[id])
    departments[id] = complete<DepartmentState>({
      skill: Math.min(MAX_SKILL, toNumber(skill, MIN_SKILL, MIN_SKILL)),
      budgetAnnual: toNumber(budgetAnnual, 0, 0),
      fund: toNumber(fund, 0, 0),
      effort: Number.isFinite(effort) ? toNumber(effort, 1, 0) : undefined,
    })
  }
  return departments
}

/** Drops events that are over, unknown or on an unknown target. */
function hydrateEvents(raw: unknown, tick: number, { stocks }: Market): EventsState {
  const saved = toRecord(raw)
  const active = (Array.isArray(saved.active) ? saved.active : []).flatMap((entry): ActiveEvent[] => {
    const { id, eventId, target, strength, startedTick, endTick } = toRecord(entry)
    const start = Math.min(tick, toNumber(startedTick, tick, 0))
    const end = toNumber(endTick, 0, 0)
    if (typeof id !== 'number' || typeof eventId !== 'string') return []
    if (!getEventDefinition(eventId) || !isValidTarget(target, stocks) || end <= tick) return []
    return [
      {
        id,
        eventId,
        target,
        strength: toNumber(strength, 1, 0),
        startedTick: start,
        endTick: end,
      },
    ]
  })
  const upcoming = (Array.isArray(saved.upcoming) ? saved.upcoming : []).flatMap(
    (entry): UpcomingEvent[] => {
      const { id, eventId, target, strength, startTick } = toRecord(entry)
      if (typeof id !== 'number' || typeof eventId !== 'string') return []
      if (!getEventDefinition(eventId) || !isValidTarget(target, stocks)) return []
      return [
        { id, eventId, target, strength: toNumber(strength, 1, 0), startTick: toNumber(startTick, tick, 0) },
      ]
    },
  )
  const lastId = Math.max(0, ...[...active, ...upcoming].map((event) => event.id))
  return { upcoming, active, nextId: Math.max(lastId + 1, toNumber(saved.nextId, 1, 1)) }
}

/** Questions and answers that are not in the game any more are dropped. */
function hydrateEventChoices(raw: unknown): EventChoicesState {
  const saved = toRecord(raw)
  const [open, nextTick] = [toRecord(saved.open), toRecord(saved.nextTick)]
  const choices = createEventChoices()
  for (const { id: world } of WORLDS) {
    if (nextTick[world] !== undefined) choices.nextTick[world] = toNumber(nextTick[world], 0, 0)
    const { eventId, choiceId, optionId, note, endTick, brought } = toRecord(open[world])
    if (typeof eventId !== 'string' || typeof choiceId !== 'string') continue
    if (getEventChoice(choiceId)?.world !== world) continue
    if (optionId !== null && (typeof optionId !== 'string' || !findOption(choiceId, optionId))) continue
    choices.open[world] = complete<OpenEventChoice>({
      eventId,
      choiceId,
      optionId,
      note: typeof note === 'string' ? note : null,
      endTick: toNumber(endTick, 0, 0),
      brought: toNumber(brought, 0),
    })
  }
  return choices
}

/** Tips of people who left and about unknown events are dropped. */
function hydrateTips(
  raw: unknown,
  tick: number,
  defaults: TipsState,
  staff: readonly StaffMember[],
  { stocks }: Market,
): TipsState {
  const saved = toRecord(raw)
  const team = new Set(staff.map(({ id }) => id))
  const tips = (Array.isArray(saved.tips) ? saved.tips : []).flatMap((entry): NewsTip[] => {
    const { analystId, storyId, eventId, target, strength, heardTick, dueTick, isPublic } =
      toRecord(entry)
    if (typeof analystId !== 'string' || !team.has(analystId)) return []
    if (typeof eventId !== 'string' || !getEventDefinition(eventId)) return []
    if (!isValidTarget(target, stocks)) return []
    return [
      {
        analystId,
        storyId: typeof storyId === 'number' ? storyId : null,
        eventId,
        target,
        strength: toNumber(strength, 1, 0),
        heardTick: Math.min(tick, toNumber(heardTick, tick, 0)),
        dueTick: toNumber(dueTick, 0, 0),
        isPublic: isPublic === true,
      },
    ]
  })
  const records: TipsState['records'] = {}
  for (const [id, entry] of Object.entries(toRecord(saved.records))) {
    const { right, wrong } = toRecord(entry)
    if (team.has(id)) records[id] = { right: toNumber(right, 0, 0), wrong: toNumber(wrong, 0, 0) }
  }
  return { rngState: toNumber(saved.rngState, defaults.rngState, 0), tips, records }
}

/** Kinds from a removed feature stay: readers pick the kinds they know. */
function hydrateJournal(raw: unknown): JournalEntry[] {
  return trimJournal(
    (Array.isArray(raw) ? raw : []).flatMap((entry): JournalEntry[] => {
      const { tick, kind, subjectId, label, targetId } = toRecord(entry)
      if (typeof kind !== 'string' || typeof subjectId !== 'string') return []
      return [
        {
          tick: toNumber(tick, 0, 0),
          kind: kind as JournalKind,
          subjectId,
          label: typeof label === 'string' ? label : subjectId,
          targetId: typeof targetId === 'string' ? targetId : null,
        },
      ]
    }),
  )
}

/**
 * Drops finds about companies that are gone. An argument that no longer exists stays,
 * and is shown without its text.
 */
/** Potential used to show within minutes, and with the first levels. Nobody forgets what they know. */
function getWatchedBefore(days: RawRecord, staff: readonly StaffMember[]): Record<string, number> {
  const shares = Object.entries(days).map(([id, value]) => [id, toNumber(value, 0, 0) / INSIGHT_FULL_DAYS] as const)
  const known = new Map(shares)
  for (const { id, level } of staff) known.set(id, Math.max(known.get(id) ?? 0, (level - 1) / 9))
  return Object.fromEntries([...known].map(([id, share]) => [id, Math.min(1, share) * POTENTIAL_FULL_DAYS]))
}

/** People who are gone are dropped by the next look at everyone. */
function hydrateInsight(raw: unknown, fresh: InsightState, staff: readonly StaffMember[]): InsightState {
  const { days, watched, opinions, rngState } = toRecord(raw)
  return {
    watched: isRecord(watched)
      ? Object.fromEntries(Object.entries(watched).map(([id, value]) => [id, toNumber(value, 0, 0)]))
      : getWatchedBefore(toRecord(days), staff),
    days: Object.fromEntries(
      Object.entries(toRecord(days)).map(([id, value]) => [id, toNumber(value, 0, 0)]),
    ),
    opinions: Object.fromEntries(
      Object.entries(toRecord(opinions)).flatMap(([id, entry]) => {
        const { by, worth, limit } = toRecord(entry)
        if (typeof by !== 'string') return []
        return [[id, { by, worth: toNumber(worth, 0), ...(typeof limit === 'number' && { limit: toNumber(limit, MIN_SKILL, MIN_SKILL) }) }]]
      }),
    ),
    rngState: toNumber(rngState, fresh.rngState) >>> 0,
  }
}

function hydrateScouting(
  raw: unknown,
  tick: number,
  fresh: ScoutingState,
  companies: GameState['companies'],
): ScoutingState {
  const saved = toRecord(raw)
  const isKnown = (id: unknown): id is CompanyId =>
    typeof id === 'string' && Object.hasOwn(companies, id)
  const finds = (Array.isArray(saved.finds) ? saved.finds : []).flatMap((entry): Find[] => {
    const { id, companyId, analystId, analystName, argumentId, ...rest } = toRecord(entry)
    const asked = toNumber(rest.asked, 0, 0)
    if (typeof id !== 'number' || !isKnown(companyId) || asked === 0) return []
    return [
      {
        id,
        companyId,
        analystId: String(analystId),
        analystName: typeof analystName === 'string' ? analystName : 'An analyst',
        skill: Math.min(MAX_SKILL, toNumber(rest.skill, MIN_SKILL, MIN_SKILL)),
        asked,
        estimate: toNumber(rest.estimate, 1, 0),
        argumentId: String(argumentId),
        foundTick: Math.min(tick, toNumber(rest.foundTick, tick, 0)),
        endTick: toNumber(rest.endTick, tick, 0),
      },
    ]
  })
  const lastId = Math.max(0, ...finds.map(({ id }) => id))
  return {
    rngState: toNumber(saved.rngState, fresh.rngState) >>> 0,
    nextId: Math.max(lastId + 1, toNumber(saved.nextId, 1, 1)),
    finds,
    declined: (Array.isArray(saved.declined) ? saved.declined : []).filter(isKnown),
    searches: Object.fromEntries(
      Object.entries(toRecord(saved.searches)).filter(
        (entry): entry is [string, number] => Number.isFinite(entry[1]),
      ),
    ),
  }
}

function hydrateKnowledge(raw: unknown, staff: StaffMember[]): KnowledgeState {
  const saved = toRecord(raw)
  return Object.fromEntries(
    staff.flatMap(({ id }) => {
      const fields = Object.entries(toRecord(saved[id])).flatMap(([field, value]) => {
        const days = toNumber(value, 0, 0)
        return ASSET_SECTORS.includes(field) && days > 0 ? [[field, days]] : []
      })
      return fields.length > 0 ? [[id, Object.fromEntries(fields)]] : []
    }),
  )
}

function hydrateFocus(raw: unknown, tick: number, fresh: FocusState, staff: StaffMember[], market: Market): FocusState {
  const saved = toRecord(raw)
  const known = new Set(staff.map(({ id }) => id))
  const plans: FocusState['plans'] = {}
  for (const [id, entry] of Object.entries(toRecord(saved.plans))) {
    if (!known.has(id)) continue
    const { wish, sinceTick, nextTick, reason } = toRecord(entry)
    plans[id] = {
      wish: isValidAssignment(wish, market) ? wish : null,
      sinceTick: Math.min(tick, toNumber(sinceTick, tick, 0)),
      nextTick: toNumber(nextTick, tick, 0),
      reason: typeof reason === 'string' ? reason : null,
    }
  }
  return { rngState: toNumber(saved.rngState, fresh.rngState) >>> 0, plans }
}

/** Keeps a stake in a company that is gone, because the next day settles it. */
function hydrateStakes(
  raw: unknown,
  tick: number,
  accounts: Accounts,
  companies: GameState['companies'],
): Stake[] {
  const stakes: Stake[] = []
  for (const entry of Array.isArray(raw) ? raw : []) {
    const { companyId, name, accountId, foundBy, history, ...rest } = toRecord(entry)
    const share = toShare(rest.share, 0)
    if (typeof companyId !== 'string' || share === 0) continue
    const owner = toAccountId(accountId, accounts)
    if (stakes.some((s) => s.companyId === companyId && s.accountId === owner)) continue
    stakes.push({
      companyId,
      name: typeof name === 'string' ? name : (companies[companyId]?.name ?? companyId),
      accountId: owner,
      share,
      paid: toNumber(rest.paid, 0, 0),
      boughtTick: Math.min(tick, toNumber(rest.boughtTick, tick, 0)),
      foundBy: typeof foundBy === 'string' ? foundBy : null,
      history: (Array.isArray(history) ? history : [])
        .filter((value): value is number => typeof value === 'number' && value >= 0)
        .slice(-STAKE_HISTORY_LENGTH),
    })
  }
  return stakes
}

/** A fund exists as long as its account does. Without its own data it starts a new record. */
function hydrateFund(
  raw: unknown,
  state: Pick<
    GameState,
    'tick' | 'accounts' | 'assets' | 'companies' | 'goods' | 'listings' | 'stakes'
  >,
): FundState | null {
  const account = state.accounts[FUND_ID]
  if (!account) return null
  const fresh = createFund(state, Math.max(1, getAccountWorth(state, account)))
  const saved = toRecord(raw)
  const units = toNumber(saved.units, 0, 0)
  if (units === 0) return fresh
  const toPastTick = (value: unknown) => Math.min(state.tick, toNumber(value, state.tick, 0))
  const quarter = toRecord(saved.quarter)
  const reports = (Array.isArray(saved.reports) ? saved.reports : []).map((entry): FundReport => {
    const report = toRecord(entry)
    return {
      tick: toPastTick(report.tick),
      gain: toNumber(report.gain, 0, -1),
      marketGain: toNumber(report.marketGain, 0, -1),
      fees: toNumber(report.fees, 0, 0),
      joined: toNumber(report.joined, 0, 0),
      left: toNumber(report.left, 0, 0),
    }
  })
  return {
    openedTick: toPastTick(saved.openedTick),
    units,
    unitsLeaving: Math.min(units, toNumber(saved.unitsLeaving, 0, 0)),
    highestUnitPrice: toNumber(saved.highestUnitPrice, 1, 0),
    feesOwed: toNumber(saved.feesOwed, 0, 0),
    feesPaid: toNumber(saved.feesPaid, 0, 0),
    quarter: {
      startTick: toPastTick(quarter.startTick),
      unitPrice: toNumber(quarter.unitPrice, 1, 0),
      marketPrice: toNumber(quarter.marketPrice, fresh.quarter.marketPrice, 0),
    },
    reports: reports.slice(0, FUND_REPORTS_KEPT),
  }
}

/** A save without a briefing starts one now, so that it does not compare with nothing. */
function hydrateBriefing(raw: unknown, state: Omit<GameState, 'briefing'>): BriefingState {
  const { isOpen, look } = toRecord(raw)
  if (!isRecord(look)) return createBriefing(state)
  const toNumbers = (value: unknown): Record<string, number> =>
    Object.fromEntries(
      Object.entries(toRecord(value)).filter(
        (entry): entry is [string, number] => Number.isFinite(entry[1]),
      ),
    )
  return {
    isOpen: isOpen === true,
    look: {
      tick: Math.min(state.tick, toNumber(look.tick, state.tick, 0)),
      figures: toNumbers(look.figures),
      people: toNumbers(look.people),
    },
  }
}

/** Whoever closed the game in AFK mode is still away until they say that they are back. */
function hydrateAfk(raw: unknown): AfkState {
  const { run, pace } = toRecord(raw)
  return {
    run: isRecord(run)
      ? {
          ticks: Math.floor(toNumber(run.ticks, 0, 0)),
          seconds: toNumber(run.seconds, 0, 0),
          earned: Object.fromEntries(
            Object.entries(toRecord(run.earned)).map(([id, amount]) => [id, toNumber(amount, 0, 0)]),
          ),
        }
      : null,
    pace: Object.fromEntries(
      Object.entries(toRecord(pace)).flatMap(([id, entry]) => {
        const { accountId, total, perDay } = toRecord(entry)
        return typeof accountId === 'string'
          ? [[id, { accountId, total: toNumber(total, 0), perDay: toNumber(perDay, 0) }]]
          : []
      }),
    ),
  }
}

/** Unknown stages and milestones are dropped. */
function hydrateFirmPath(raw: unknown): FirmPathState {
  const { stageId, milestones } = toRecord(raw)
  const reached = new Set(Array.isArray(milestones) ? milestones : [])
  return {
    stageId: (FIRM_STAGES.find(({ id }) => id === stageId) ?? FIRM_STAGES[0]).id,
    milestones: FIRM_MILESTONES.flatMap(({ id }) => (reached.has(id) ? [id] : [])),
  }
}

/** Jobs without their money or their trader are dropped. */
function hydrateClients(
  raw: unknown,
  tick: number,
  fresh: ClientsState,
  accounts: Accounts,
  staff: readonly StaffMember[],
  market: Market,
): ClientsState {
  const saved = toRecord(raw)
  const toSector = (value: unknown) =>
    isValidAssignment({ scope: 'sector', sector: value }, market) ? String(value) : null
  const readAll = <T>(list: unknown, read: (entry: RawRecord) => T | null): T[] =>
    (Array.isArray(list) ? list : []).flatMap((entry) => read(toRecord(entry)) ?? [])
  const isOffer = ({ id, typeId, money }: RawRecord) =>
    Number.isInteger(id) && CLIENT_TYPES_BY_ID.has(String(typeId)) && toNumber(money, 0, 0) > 0

  const offers = readAll(saved.offers, (entry): ClientOffer | null =>
    isOffer(entry)
      ? {
          id: Number(entry.id),
          typeId: String(entry.typeId),
          name: String(entry.name ?? ''),
          money: Number(entry.money),
          sector: toSector(entry.sector),
          leavesTick: toNumber(entry.leavesTick, tick, 0),
        }
      : null,
  )
  const jobs = readAll(saved.jobs, (entry): ClientJob | null => {
    const id = Number(entry.id)
    const accountId = getClientAccountId(id)
    const member = staff.find((m) => m.id === entry.staffId && m.accountId === accountId)
    if (!isOffer(entry) || !member || !Object.hasOwn(accounts, accountId)) return null
    const before = toRecord(entry.before)
    return {
      id,
      accountId,
      typeId: String(entry.typeId),
      name: String(entry.name ?? ''),
      money: Number(entry.money),
      sector: toSector(entry.sector),
      staffId: member.id,
      startTick: Math.min(tick, toNumber(entry.startTick, tick, 0)),
      endsTick: toNumber(entry.endsTick, tick, 0),
      marketPrice: toNumber(entry.marketPrice, 0, 0),
      before: {
        assignment: isValidAssignment(before.assignment, market) ? before.assignment : { scope: 'macro' },
        mandate: hydrateMandate(before.mandate, DEFAULT_BUDGET_SHARE),
      },
    }
  })
  const usedIds = [...offers, ...jobs].map(({ id }) => id)
  return {
    rngState: toNumber(saved.rngState, fresh.rngState) >>> 0,
    nextId: Math.max(Math.floor(toNumber(saved.nextId, 1, 1)), ...usedIds.map((id) => id + 1)),
    nextArrivalTick: toNumber(saved.nextArrivalTick, tick, 0),
    offers,
    jobs,
    served: toNumber(saved.served, 0, 0),
    disappointed: toNumber(saved.disappointed, 0, 0),
    earned: toNumber(saved.earned, 0, 0),
    bestGain: toNumber(saved.bestGain, 0, 0),
    results: readAll(saved.results, (entry): ClientResult | null => ({
      tick: Math.min(tick, toNumber(entry.tick, tick, 0)),
      name: String(entry.name ?? ''),
      staffName: String(entry.staffName ?? ''),
      money: toNumber(entry.money, 0, 0),
      gain: toNumber(entry.gain, 0, -1),
      pay: toNumber(entry.pay, 0, 0),
      ...(entry.isThanked === true && { isThanked: true as const }),
    })).slice(0, CLIENT_RESULTS_KEPT),
  }
}

/** Null without its money, its industry or anybody who works there. */
function hydrateStartup(raw: unknown, accounts: Accounts): StartupState | null {
  const saved = toRecord(raw)
  const industry = INDUSTRIES_BY_ID.get(String(saved.industryId))
  const accountId = String(saved.accountId)
  const toText = (value: unknown) => (typeof value === 'string' ? value : '')
  const people = (Array.isArray(saved.people) ? saved.people : []).flatMap((entry): StartupPerson[] => {
    const { id, name, skill, speed, care, share, learning, potential, order, done } = toRecord(entry)
    if (typeof id !== 'string' || typeof name !== 'string') return []
    return [
      complete<StartupPerson>({
        id,
        name,
        skill: Math.min(MAX_SKILL, toNumber(skill, MIN_SKILL, MIN_SKILL)),
        speed: toNumber(speed, 1, 0.1),
        care: toNumber(care, 0),
        share: toShare(share, 0.3),
        learning: learning === undefined ? undefined : toNumber(learning, 1, 0),
        potential: hydratePotential(potential),
        order: isRecord(order)
          ? complete<StartupOrder>({
              customer: toText(order.customer),
              item: toText(order.item),
              price: toNumber(order.price, 0, 0),
              chance: toShare(order.chance, 0.5),
              startTick: toNumber(order.startTick, 0, 0),
              readyTick: toNumber(order.readyTick, 0, 0),
              nextTick: toNumber(order.nextTick, 0, 0),
              isPaid: order.isPaid === true,
            })
          : null,
        done: toNumber(done, 0, 0),
      }),
    ]
  })
  if (!industry || people.length === 0 || !Object.hasOwn(accounts, accountId)) return null
  const branches = getBranches(industry)
  return complete<StartupState>({
    accountId,
    name: toText(saved.name),
    industryId: industry.id,
    productId: (branches.find(({ goodId }) => goodId === saved.productId) ?? branches[0]).goodId,
    placeId: (STARTUP_PLACES.find(({ id }) => id === saved.placeId) ?? STARTUP_PLACES[0]).id,
    customerId: (STARTUP_CUSTOMERS.find(({ id }) => id === saved.customerId) ?? STARTUP_CUSTOMERS[0]).id,
    toolIds: STARTUP_TOOLS.filter(({ id }) => Array.isArray(saved.toolIds) && saved.toolIds.includes(id)).map(({ id }) => id),
    people,
    known: toShare(saved.known, 0),
    rngState: toNumber(saved.rngState, 1, 0) >>> 0,
    results: (Array.isArray(saved.results) ? saved.results : []).filter(isRecord).map((entry) =>
      complete<StartupResult>({
        tick: toNumber(entry.tick, 0, 0),
        personName: toText(entry.personName),
        customer: toText(entry.customer),
        item: toText(entry.item),
        isGood: entry.isGood === true,
        profit: toNumber(entry.profit, 0, 0),
      }),
    ),
  })
}

/** Closes accounts of clients whose job is gone, and brings their traders back to the firm. */
function returnFromClients(state: GameState): GameState {
  const running = new Set(state.clients.jobs.map(({ accountId }) => accountId))
  const isLost = (id: AccountId) => isClientAccount(id) && !running.has(id)
  if (!Object.keys(state.accounts).some(isLost)) return state
  const { firm, ...others } = state.accounts
  return {
    ...state,
    accounts: { firm, ...Object.fromEntries(Object.entries(others).filter(([id]) => !isLost(id))) },
    staff: state.staff.map((m) => (isLost(m.accountId) ? { ...m, accountId: FIRM_ID } : m)),
    desk: {
      ...state.desk,
      positions: state.desk.positions.filter(({ accountId }) => !isLost(accountId)),
    },
  }
}

/** Stocks that are newer than a save bring their own buyers, or they would crowd out the others. */
function bringBuyers(goods: GoodsState, rawCompanies: unknown, { stocks }: Market): void {
  const saved = toRecord(rawCompanies)
  for (const { id, company } of stocks) {
    const good = goods[company.productId]
    if (Object.hasOwn(saved, id) || !good?.buyers) continue
    const annual = good.buyers.annual + company.revenueAnnual
    goods[company.productId] = { ...good, buyers: { ...good.buyers, annual } }
  }
}

/** Fills gaps with defaults and replaces invalid values. */
function hydrate(save: RawRecord): GameState {
  const defaults = createInitialState()
  const tick = Math.floor(toNumber(save.tick, 0, 0))
  const listings = hydrateListings(save.listings)
  const market = getMarket({ listings })
  const assets = hydrateAssets(save.assets, market)
  const accounts = hydrateAccounts(save.accounts, assets)
  const staff = hydrateStaff(save.staff, accounts, market)
  const goods = hydrateGoods(save.goods)
  bringBuyers(goods, save.companies, market)
  const companies = hydrateCompanies(save.companies, market)
  const stakes = hydrateStakes(save.stakes, tick, accounts, companies)
  const state = complete<Omit<GameState, 'briefing'>>({
    saveVersion: SAVE_VERSION,
    tick,
    rngState: toNumber(save.rngState, defaults.rngState) >>> 0,
    // Older saves get one now, and keep it from then on.
    seed: toNumber(save.seed, toNumber(save.rngState, defaults.seed)) >>> 0,
    speed: DEV_GAME_SPEEDS.includes(save.speed as GameSpeed) ? (save.speed as GameSpeed) : defaults.speed,
    listings,
    assets,
    goods,
    companies,
    reports: hydrateReports(save.reports, tick, market),
    accounts,
    staff,
    recruits: hydrateRecruits(save.recruits, tick, toNumber(save.rngState, defaults.rngState)),
    skillPlans: hydrateSkillPlans(save.skillPlans),
    breakAt: typeof save.breakAt === 'number' && !getBreakError(save.breakAt) ? save.breakAt : undefined,
    newLearnAlone: save.newLearnAlone === true,
    rescue: isRecord(save.rescue) ? { owed: toNumber(save.rescue.owed, 0, 0) } : null,
    fund: hydrateFund(save.fund, { tick, accounts, assets, companies, goods, listings, stakes }),
    desk: hydrateDesk(save.desk, tick, staff, accounts, listings),
    focus: hydrateFocus(save.focus, tick, defaults.focus, staff, market),
    knowledge: hydrateKnowledge(save.knowledge, staff),
    savings: hydrateSavings(save.savings, accounts),
    influence: hydrateInfluence(save.influence, staff),
    proof: hydrateProof(save.proof, tick, staff),
    staffReports: hydrateStaffReports(save.staffReports, accounts, staff, market),
    mistakes: hydrateMistakes(save.mistakes, staff),
    scouting: hydrateScouting(save.scouting, tick, defaults.scouting, companies),
    insight: hydrateInsight(save.insight, defaults.insight, staff),
    stakes,
    risk: hydrateRisk(save.risk, accounts, staff, market),
    office: hydrateOffice(save.office, defaults.office),
    macro: hydrateMacro(save.macro, tick),
    events: hydrateEvents(save.events, tick, market),
    eventChoices: hydrateEventChoices(save.eventChoices),
    moments: { rngState: toNumber(toRecord(save.moments).rngState, defaults.moments.rngState) >>> 0 },
    tips: hydrateTips(save.tips, tick, defaults.tips, staff, market),
    journal: hydrateJournal(save.journal),
    automation: hydrateAutomation(save.automation, tick, accounts, listings),
    afk: hydrateAfk(save.afk),
    firmPath: hydrateFirmPath(save.firmPath),
    clients: hydrateClients(save.clients, tick, defaults.clients, accounts, staff, market),
    startup: hydrateStartup(save.startup, accounts),
    hiddenRoads: Array.isArray(save.hiddenRoads) ? save.hiddenRoads.filter((id) => typeof id === 'string') : [],
  })
  const full = { ...state, briefing: hydrateBriefing(save.briefing, state) }
  const settled = returnFromClients(full)
  const checked = isRecord(save.insight) ? settled : knowEveryone(settled)
  // A firm from before the path gets what it has reached already, without any news of it.
  return isRecord(save.firmPath) ? checked : catchUp(checked)
}

/**
 * Turns parsed save data of any older version into a valid current state.
 * Returns null when the data is not a save, or is from a newer version.
 */
export function migrateSave(raw: unknown): GameState | null {
  if (!isRecord(raw)) return null
  let version = toNumber(raw.saveVersion, 0, 1)
  if (!Number.isInteger(version) || version < 1 || version > SAVE_VERSION) return null

  let save = raw
  while (version < SAVE_VERSION) {
    const migrate = MIGRATIONS[version]
    if (!migrate) return null
    save = migrate(save)
    version += 1
  }
  return hydrate(save)
}

/** Reads the text of a save. Returns null when there is nothing usable in it. */
export function parseSave(text: string): GameState | null {
  try {
    return migrateSave(JSON.parse(text))
  } catch {
    // Not JSON, or a migration failed.
    return null
  }
}

/** Returns false when storage is full or blocked. */
export function saveGame(state: GameState): boolean {
  try {
    saveStorage.write(SAVE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

/** Returns null when there is no usable save. */
export function loadGame(): GameState | null {
  let text: string | null
  try {
    text = saveStorage.read(SAVE_KEY)
  } catch {
    return null
  }
  if (text === null) return null

  const state = parseSave(text)
  if (state) return state
  try {
    saveStorage.write(BACKUP_KEY, text)
  } catch {
    // Storage is full. Nothing more can be done.
  }
  return null
}
