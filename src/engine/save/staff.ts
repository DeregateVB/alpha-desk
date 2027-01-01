import { RETIRED_ARCHETYPES } from '../../data/traders'
import { SITUATIONS } from '../../data/situations'
import { ASSET_SECTORS } from '../../data/assets'
import { DEAL_SHARE, INSIGHT_FULL_DAYS, MAX_STAT, MAX_STAFF_LEVEL, MIN_SKILL, POTENTIAL_FULL_DAYS } from '../../data/config'
import { COURSES_BY_ID } from '../../data/courses'
import { ROLES } from '../../data/roles'
import { ARCHETYPES_BY_ID, CANDIDATES_BY_ID } from '../../data/staff'
import type {
  Accounts,
  FocusState,
  InsightState,
  JobRecord,
  KnowledgeState,
  Recruit,
  RecruitsState,
  SituationId,
  StaffCandidate,
  StaffMandate,
  StaffMember,
  StaffRole,
  StaffSkills,
  StaffSupport,
  StudyState,
  TrialsState,
} from '../../types/game'
import { cleanLessons } from '../experience'
import { cleanItems, FEAT_IDS } from '../items'
import type { Market } from '../listings'
import { createRecruits } from '../recruits'
import { readLine } from '../skillLines'
import { createStaffMember, getBreakError, getSettingError, isValidAssignment } from '../staffMember'
import { readTraits } from '../traits'
import { toAccountId } from './accounts'
import { fitsTree, hydratePerks, hydratePotential, readPlan } from './people'
import { complete, isRecord, toNumber, toRecord, toShare } from './raw'
import type { RawRecord } from './raw'
import { readRoomEffect } from './rooms'

/** The people in the office, and what is known about them. */

/** The skills of the role, and no others. */
function hydrateSkills(raw: unknown, role: StaffRole, defaults: StaffSkills): StaffSkills {
  const saved = toRecord(raw)
  const skills: StaffSkills = {}
  for (const skill of ROLES[role].skills) {
    const value = toNumber(saved[skill], defaults[skill] ?? MIN_SKILL)
    skills[skill] = Math.min(MAX_STAT, Math.max(MIN_SKILL, value))
  }
  return skills
}

/**
 * The person as they were when hired. People who are not in the registry, such
 * as generated ones, are described by the save alone.
 */
const toArchetypeId = (id: unknown): string => RETIRED_ARCHETYPES[String(id)] ?? String(id)

/** Whoever changed the job is no longer what the fixed list says. */
function getCandidate(saved: RawRecord): StaffCandidate | null {
  const { id, name } = saved
  if (typeof id !== 'string') return null
  const archetypeId = toArchetypeId(saved.archetypeId)
  const archetype = ARCHETYPES_BY_ID.get(archetypeId)
  const known = CANDIDATES_BY_ID.get(id)
  // Somebody of the fixed list who was promoted keeps the new type.
  if (known && !isRecord(saved.otherJob)) return archetype && archetype.role === known.role ? { ...known, archetypeId } : known
  if (!archetype || typeof name !== 'string') return null
  const { role } = archetype
  return { id, name, role, archetypeId: archetype.id, skills: {}, hireCost: 0, salaryPerMinute: 0 }
}

/** Undefined for nothing, because most people have no perk that waits for a moment. */
function readNow(raw: unknown): StaffMember['now'] {
  const now = (Array.isArray(raw) ? raw : []).filter((id): id is SituationId => typeof id === 'string' && Object.hasOwn(SITUATIONS, id))
  return now.length > 0 ? now : undefined
}

/** Undefined for somebody without support, and for anything that is no number. */
function readSupport(raw: unknown): StaffSupport | undefined {
  if (!isRecord(raw)) return undefined
  const { output, tiring } = raw
  return complete<StaffSupport>({ output: toNumber(output, 1, 0), tiring: toNumber(tiring, 1, 0) })
}

export function hydrateMandate(raw: unknown, usualShare: number): StaffMandate {
  const { budgetShare, stretch, breakAt, setting, serves, dealShare } = toRecord(raw)
  return {
    budgetShare: toShare(budgetShare, usualShare),
    ...(typeof stretch === 'boolean' && { stretch }),
    ...(typeof serves === 'boolean' && { serves }),
    ...(typeof dealShare === 'number' && { dealShare: toShare(dealShare, DEAL_SHARE) }),
    ...(typeof breakAt === 'number' && !getBreakError(breakAt) && { breakAt }),
    ...(typeof setting === 'number' && !getSettingError(setting) && { setting }),
  }
}

/** A course that is gone from the game, or for something that this job does not need, is dropped. */
function hydrateStudy(raw: unknown, roles: readonly StaffRole[]): StudyState | undefined {
  const { courseId, skill, endsTick } = toRecord(raw)
  const known = roles.flatMap((role) => ROLES[role].skills).find((id) => id === skill)
  if (typeof courseId !== 'string' || !COURSES_BY_ID.has(courseId) || !known) return undefined
  return { courseId, skill: known, endsTick: toNumber(endsTick, 0, 0) }
}

/** Somebody who does not work here, or not for good. Null for people nobody can hire. */
function hydrateCandidate(raw: unknown): StaffCandidate | null {
  const saved = toRecord(raw)
  const candidate = getCandidate(saved)
  if (!candidate) return null
  return complete<StaffCandidate>({
    id: candidate.id,
    name: candidate.name,
    role: candidate.role,
    archetypeId: candidate.archetypeId,
    skills: hydrateSkills(saved.skills, candidate.role, {}),
    hireCost: toNumber(saved.hireCost, 0, 0),
    salaryPerMinute: toNumber(saved.salaryPerMinute, 0, 0),
    potential: hydratePotential(saved.potential),
    traits: readTraits(saved.traits, candidate),
  })
}

/** Somebody on trial who is gone from the staff had no trial. */
export function hydrateTrials(raw: unknown, tick: number, fresh: TrialsState, staff: readonly StaffMember[]): TrialsState {
  const { rngState, current, triedIds, invites } = toRecord(raw)
  const { person, leavesTick, startTick, endsTick, paid } = toRecord(current)
  const candidate = hydrateCandidate(person)
  return {
    rngState: toNumber(rngState, fresh.rngState) >>> 0,
    current:
      candidate && staff.some(({ id }) => id === candidate.id)
        ? {
            person: candidate,
            leavesTick: typeof leavesTick === 'number' ? toNumber(leavesTick, tick, 0) : null,
            startTick: Math.min(tick, toNumber(startTick, tick, 0)),
            endsTick: toNumber(endsTick, tick, 0),
            paid: toNumber(paid, 0, 0),
          }
        : null,
    triedIds: (Array.isArray(triedIds) ? triedIds : []).filter((id) => typeof id === 'string'),
    invites: invites === 'anyone' || Object.hasOwn(ROLES, String(invites)) ? (invites as TrialsState['invites']) : null,
  }
}

/** A save from before recruits gets a full pool. Drops people nobody can hire. */
export function hydrateRecruits(raw: unknown, tick: number, seed: number): RecruitsState {
  if (!isRecord(raw)) return createRecruits(seed, tick)
  const pool = new Map<string, Recruit>()
  for (const entry of Array.isArray(raw.pool) ? raw.pool : []) {
    const { person, leavesTick, isHeld, isPinned } = toRecord(entry)
    const candidate = hydrateCandidate(person)
    if (!candidate || CANDIDATES_BY_ID.has(candidate.id)) continue
    pool.set(candidate.id, { person: candidate, leavesTick: toNumber(leavesTick, tick, 0), ...(isHeld === true && { isHeld }), ...(isPinned === true && { isPinned }) })
  }
  return {
    rngState: toNumber(raw.rngState, seed) >>> 0,
    // Without the counter, the tick is a number that no earlier recruit can have reached.
    nextNumber: Math.floor(toNumber(raw.nextNumber, tick + 1, 1)),
    nextArrivalTick: toNumber(raw.nextArrivalTick, tick, 0),
    pool: [...pool.values()],
    ...(typeof raw.nextRefreshTick === 'number' && Number.isFinite(raw.nextRefreshTick) && { nextRefreshTick: raw.nextRefreshTick }),
    ...(typeof raw.scoutFor === 'string' && Object.hasOwn(ROLES, raw.scoutFor) && { scoutFor: raw.scoutFor as StaffRole }),
  }
}

/** What belongs to a job, for the one they have and the one they had. */
function hydrateJob(saved: RawRecord, { role, archetypeId, skills }: Pick<StaffCandidate, 'role' | 'archetypeId' | 'skills'>): JobRecord {
  const level = Math.min(MAX_STAFF_LEVEL, Math.floor(toNumber(saved.level, 1, 1)))
  const line = readLine(saved.line)
  return complete<JobRecord>({
    role,
    archetypeId,
    skills: hydrateSkills(saved.skills, role, skills),
    potential: hydratePotential(saved.potential),
    ...cleanItems(saved.items, hydratePerks(saved.perks).filter((id) => fitsTree(id, role)), role, level),
    line,
    skillPlan: readPlan(saved.skillPlan, { id: typeof saved.id === 'string' ? saved.id : undefined, role, line, perks: hydratePerks(saved.perks) }),
    level,
    xp: toNumber(saved.xp, 0, 0),
    giftedPoints: toNumber(saved.giftedPoints, 0, 0) || undefined,
  })
}

function hydrateOtherJob(raw: unknown): JobRecord | undefined {
  const archetype = isRecord(raw) ? ARCHETYPES_BY_ID.get(toArchetypeId(raw.archetypeId)) : undefined
  return isRecord(raw) && archetype ? hydrateJob(raw, { role: archetype.role, archetypeId: archetype.id, skills: {} }) : undefined
}

/** Drops entries that describe nobody, and repeats of the same person. */
export function hydrateStaff(raw: unknown, accounts: Accounts, market: Market): StaffMember[] {
  const staff = new Map<string, StaffMember>()
  for (const entry of Array.isArray(raw) ? raw : []) {
    const saved = toRecord(entry)
    const candidate = getCandidate(saved)
    if (!candidate || staff.has(candidate.id)) continue
    const fresh = createStaffMember(candidate)
    const record = toRecord(saved.record)
    const otherJob = hydrateOtherJob(saved.otherJob)
    staff.set(fresh.id, complete<StaffMember>({
      id: fresh.id,
      name: fresh.name,
      accountId: toAccountId(saved.accountId, accounts),
      ...hydrateJob(saved, fresh),
      giftedPoints: toNumber(saved.giftedPoints, 0, 0) || undefined,
      otherJob,
      traits: readTraits(saved.traits, candidate),
      feats: hydrateFeats(saved.feats),
      study: hydrateStudy(saved.study, [fresh.role, ...(otherJob ? [otherJob.role] : [])]),
      courses: Array.isArray(saved.courses) ? saved.courses.filter((id): id is string => typeof id === 'string' && COURSES_BY_ID.has(id)) : undefined,
      studentId: typeof saved.studentId === 'string' ? saved.studentId : null,
      salaryPerMinute: toNumber(saved.salaryPerMinute, fresh.salaryPerMinute, 0),
      morale: toShare(saved.morale, fresh.morale),
      burnout: toShare(saved.burnout, 0),
      resting: saved.resting === true,
      burnedOut: saved.burnedOut === true,
      onBreak: saved.onBreak === true || undefined,
      support: readSupport(saved.support),
      now: readNow(saved.now),
      room: readRoomEffect(saved.room),
      assignment: isValidAssignment(saved.assignment, market) ? saved.assignment : fresh.assignment,
      mandate: hydrateMandate(saved.mandate, fresh.mandate.budgetShare),
      record: {
        grossAlpha: toNumber(record.grossAlpha, 0),
        tradingCosts: toNumber(record.tradingCosts, 0, 0),
        closedTrades: toNumber(record.closedTrades, 0, 0),
        goodTrades: toNumber(record.goodTrades, 0, 0),
        salary: toNumber(record.salary, 0, 0),
        ...(toNumber(record.dividends, 0, 0) > 0 && { dividends: toNumber(record.dividends, 0, 0) }),
      },
    }))
  }
  return cleanLessons([...staff.values()])
}

export function hydrateFeats(raw: unknown): StaffMember['feats'] {
  const saved = toRecord(raw)
  return Object.fromEntries(
    FEAT_IDS.filter((id) => id in saved).map((id) => [id, toNumber(saved[id], 0, 0)]),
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
export function hydrateInsight(raw: unknown, fresh: InsightState, staff: readonly StaffMember[]): InsightState {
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

export function hydrateKnowledge(raw: unknown, staff: StaffMember[]): KnowledgeState {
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

export function hydrateFocus(raw: unknown, tick: number, fresh: FocusState, staff: StaffMember[], market: Market): FocusState {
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
