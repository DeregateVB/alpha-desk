import {
  CHIEF_REVIEW_DAYS,
  FOUNDER_GAIN_SHARE,
  RIVAL_BROKE_SHARE,
  RIVAL_COUNT,
  RIVAL_GAP_DAYS,
  RIVAL_HIRE_RUNWAY_DAYS,
  RIVAL_HISTORY_LENGTH,
  RIVAL_LEAST_RUNWAY_DAYS,
  RIVAL_MEETS_KNOWN,
  RIVAL_NOTE_DAYS,
  RIVAL_OFFICE_CUSHION,
  RIVAL_SPEND_SHARE,
  STARTING_CASH,
  TEAM_LEAST_WORTH,
  TEAM_REPLACE_HURDLE,
  TEAM_STAR_SKILL,
  TICKS_PER_DAY,
} from '../data/config'
import { EQUIPMENT } from '../data/equipment'
import type { FeatureId } from '../data/features'
import type { GameState, JobHunter, Rival, RivalEvent, StaffCandidate, StaffMember, StaffRole } from '../types/game'
import { FIRM_ID, setAccount } from './accounts'
import { buyEquipment, setTraderBudget, takeCourse, upgradeOffice } from './actions'
import { pay } from './actions/shared'
import { giveAdvice } from './adviceStage'
import { getInterns } from './applicants'
import { dismiss, findCourses, getLeans, getMissingRole, meetPeople } from './chiefChoices'
import { runCourses } from './courses'
import { decide, type Leanings, type Reason } from './decision'
import { processDividends } from './dividends'
import { chooseFocus } from './focus'
import { chooseForJob, type Applicant } from './hiring'
import { awardItems } from './items'
import { record } from './journal'
import { updateStaffReports } from './staffReports'
import { updateKnowledge } from './knowledge'
import { runLifeGoals } from './lifeGoalStage'
import { createMind, explain } from './minds'
import { getModifiers } from './modifiers'
import { countSeatedStaff, getNextOfficeTier, getOwned, getOwnedLevel, getSlotUsage, getStaffSlots } from './office'
import { enter, leave } from './rivalFirm'
import { chooseStance, getLargestOffice, getStance } from './rivalStance'
import { addHunter, addToStory, createRival, getFounderCharacter, getFounderSkill, getRivalWorth, removeHunter } from './rivals'
import { createRolls, hashText, nextUniform } from './rng'
import { getUsualPlan } from './skillTree'
import { processStaff } from './staff'
import { createStaffMember } from './staffMember'
import { isFeatureOn, onlyOn, whenOn } from './switches'
import { getBestSkill, getPersonWorth } from './teams'
import type { TickStage } from './tick'
import { followNews } from './tips'
import { getUpkeepBreakdown, processUpkeep } from './upkeep'
import { getFirmWorth } from './worth'

/**
 * What happens in rival firms. Their people work in every tick, with the same stages as those of
 * the player. Once per market day the founder takes a part of new gains, and now and then looks at
 * the firm and does one thing, with the same actions that the player has.
 */

const partOf = (id: FeatureId, stage: TickStage): TickStage => whenOn(id, stage, (state) => state)

/**
 * What goes on by itself in any trading firm, in the order of `tick.ts`. It has only what traders
 * and analysts need. Once rivals hire people for a post, the stage of that post belongs here too.
 */
const WORK: readonly TickStage[] = [
  partOf('newsAnalysts', followNews),
  processDividends,
  partOf('ownFocus', chooseFocus),
  partOf('fieldKnowledge', updateKnowledge),
  partOf('analystTime', giveAdvice),
  processStaff,
  partOf('courses', runCourses),
  partOf('items', awardItems),
  partOf('lifeGoals', runLifeGoals),
  processUpkeep,
]

/** The world with the rival's firm in it, and what else changes while somebody looks at that firm. */
interface Visit {
  /** See `enter`. */
  view: GameState
  rival: Rival
  luck: { rngState: number; nextId: number }
  /** People who left the rival during this visit. */
  gone: StaffMember[]
  /** Everyone who looks for a job and could start here. */
  hunters: readonly JobHunter[]
}

const say = (visit: Visit, event: Omit<RivalEvent, 'tick'>): Visit => ({ ...visit, rival: addToStory(visit.rival, visit.view.tick, event) })

const getSkill = ({ view, rival }: Visit): number => getFounderSkill(view, rival)
const getNature = ({ view, rival }: Visit): Leanings => getFounderCharacter(view, rival)
const explainTo = (visit: Visit, reason: Reason | 'friend', usual: string): string =>
  reason === 'worth' || reason === 'friend' ? usual : explain(reason, getNature(visit), createMind())

const getCash = ({ view }: Visit): number => view.accounts.firm.cash
/** The most that the founder pays for one thing. */
const getLimit = (visit: Visit): number => getCash(visit) * RIVAL_SPEND_SHARE

// Money ---------------------------------------------------------------------------------

/** How many days the firm could go on without any gains, with so much more to pay per minute. */
const getRunway = (visit: Visit, more = 0): number => {
  const costs = getUpkeepBreakdown(visit.view).total + more
  return costs > 0 ? (getRivalWorth(visit.view, visit.view) / costs) * 60 : Infinity
}

/** Founders live on what their firm earns, as the player never has to. */
function payFounder(visit: Visit): Visit {
  const { view, rival } = visit
  const worth = getRivalWorth(view, view)
  const { firm } = view.accounts
  const paid = Math.min(Math.max(0, firm.cash), Math.max(0, worth - rival.best) * FOUNDER_GAIN_SHARE)
  if (paid <= 0) return visit
  return {
    ...visit,
    view: setAccount(view, { ...firm, cash: firm.cash - paid }),
    rival: { ...rival, best: worth - paid, paidToFounder: rival.paidToFounder + paid },
  }
}

// People --------------------------------------------------------------------------------

/** Everybody whom the founder can get for a job: people whom they meet, and people whom the player let go or did not take. */
function findApplicants(visit: Visit, role: StaffRole): { visit: Visit; applicants: Applicant<StaffCandidate>[] } {
  const limit = getLimit(visit)
  const { applicants, ...luck } = meetPeople(visit.luck, 'rival-person', role, limit)
  // Only a few of those who look around come by. Whoever worked for the player has a name already, so they come first.
  const roll = createRolls(`come-by-${visit.rival.id}-${visit.view.tick}`)
  const known = visit.hunters
    .filter(({ member, hireCost }) => member.role === role && hireCost <= limit)
    .map((hunter) => ({ ...hunter, order: hunter.tie === 'worked' ? 0 : roll() }))
    .sort((a, b) => a.order - b.order)
    .slice(0, RIVAL_MEETS_KNOWN)
    .map(({ member, hireCost }): Applicant<StaffCandidate> => {
      const person = { ...member, hireCost }
      return { person, skill: getPersonWorth(member, member.level), leans: getLeans(person, member.level > 1) }
    })
  return { visit: { ...visit, luck }, applicants: [...known, ...applicants].filter(({ person }) => getRunway(visit, person.salaryPerMinute) >= RIVAL_HIRE_RUNWAY_DAYS * getStance(visit.rival.stance).runway) }
}

/** Pays and seats somebody. Whoever had a job before keeps what they have learned. */
function join(visit: Visit, person: StaffCandidate): Visit {
  const paid = pay(visit.view, FIRM_ID, person.hireCost, '')
  if (!paid.ok) return visit
  const hunter = visit.hunters.find(({ member }) => member.id === person.id)
  const member: StaffMember = {
    ...(hunter ? { ...hunter.member, accountId: FIRM_ID } : createStaffMember(person)),
    skillPlan: getUsualPlan({ role: person.role, line: hunter?.member.line ?? null }),
  }
  const { rival } = visit
  return {
    ...visit,
    view: { ...paid.state, staff: [...paid.state.staff, member] },
    rival: hunter?.tie ? { ...rival, ties: { ...rival.ties, [person.id]: hunter.tie } } : rival,
    hunters: visit.hunters.filter((other) => other !== hunter),
  }
}

function letGo(visit: Visit, member: StaffMember): Visit {
  const { [member.id]: _tie, ...ties } = visit.rival.ties
  return { ...visit, view: dismiss(visit.view, member), gone: [...visit.gone, member], rival: { ...visit.rival, ties } }
}

function choose(visit: Visit, role: StaffRole, now?: StaffMember) {
  const found = findApplicants(visit, role)
  const vacancy = now
    ? { skill: getPersonWorth(now, now.level), hurdle: TEAM_REPLACE_HURDLE, isTaken: true }
    : { skill: TEAM_LEAST_WORTH, hurdle: 0, isTaken: false }
  const { rngState, picked, reason } = chooseForJob(found.visit.luck.rngState, vacancy, found.applicants, getSkill(visit), getNature(visit))
  return { visit: { ...found.visit, luck: { ...found.visit.luck, rngState } }, picked, reason }
}

// What a founder can do -----------------------------------------------------------------

/** Null: there is nothing to do here, and the next one gets a chance. */
type Move = (visit: Visit) => Visit | null

/** One of those who asked the player for their first job starts here, because the player took another one. */
const startWithIntern: Move = (visit) => {
  if (visit.view.staff.length > 0) return null
  const interns = visit.hunters.filter(({ member }) => getInterns(visit.view).some(({ id }) => id === member.id))
  const applicants = interns.map(({ member, hireCost }) => ({ person: { ...member, hireCost }, skill: getPersonWorth(member) }))
  const { rngState, picked, reason } = chooseForJob(visit.luck.rngState, { skill: 0, hurdle: 0, isTaken: false }, applicants, getSkill(visit), getNature(visit))
  const next = { ...visit, luck: { ...visit.luck, rngState } }
  return picked ? say(join(next, picked), { kind: 'joined', name: picked.name, reason: explainTo(visit, reason, 'We start small, so I start with you') }) : null
}

/** Somebody has to go before the money runs out. */
const saveMoney: Move = (visit) => {
  const { staff } = visit.view
  if (staff.length < 2 || getRunway(visit) >= RIVAL_LEAST_RUNWAY_DAYS) return null
  const options = staff.map((member) => ({ choice: member, value: 100 - getPersonWorth(member, member.level), scale: 20, isKnown: true }))
  const { rngState, picked } = decide(visit.luck.rngState, options, getSkill(visit))
  const next = { ...visit, luck: { ...visit.luck, rngState } }
  return picked ? say(letGo(next, picked.choice), { kind: 'letGo', name: picked.choice.name, reason: 'We cannot pay everybody any more' }) : next
}

const fillSeat: Move = (visit) => {
  if (countSeatedStaff(visit.view) >= getStaffSlots(visit.view)) return null
  const role = getMissingRole(visit.view.staff)
  if (!role) return null
  const { visit: next, picked, reason } = choose(visit, role)
  return picked ? say(join(next, picked), { kind: 'joined', name: picked.name, reason: explainTo(visit, reason, 'I think they are good') }) : next
}

/** Only with a full office, and with enough money left afterwards. */
const moveOffice: Move = (visit) => {
  const { view } = visit
  const next = getNextOfficeTier(view)
  if (!next || !getStance(visit.rival.stance).moves || view.office.tierId === getLargestOffice(getRivalWorth(view, view)) || countSeatedStaff(view) < getStaffSlots(view)) return null
  if (getCash(visit) < next.cost * (RIVAL_OFFICE_CUSHION - (getNature(visit).bold ?? 0))) return null
  const moved = upgradeOffice(view)
  return moved.ok ? say({ ...visit, view: moved.state }, { kind: 'moved', name: next.name }) : null
}

/** The cheapest thing that is missing. Whoever likes risks buys sooner. */
const buyGear: Move = (visit) => {
  const { view } = visit
  const limit = getLimit(visit) * (1 + (getNature(visit).bold ?? 0)) * 0.5 * getStance(visit.rival.stance).spending
  const slots = getSlotUsage(view)
  const offers = onlyOn('equipment', EQUIPMENT).flatMap((item) => {
    const level = getOwnedLevel(view, item.id)
    const next = item.levels[level]
    if (!next || next.cost > limit || (!getOwned(view, item.id) && item.slots > slots.total - slots.used)) return []
    return [{ item, cost: next.cost, level: level + 1 }]
  })
  const [first, ...others] = offers
  if (!first) return null
  const { item, level } = others.reduce((best, offer) => (offer.cost < best.cost ? offer : best), first)
  const bought = buyEquipment(view, item.id)
  return bought.ok ? say({ ...visit, view: bought.state }, { kind: 'gear', name: level > 1 ? `${item.name}, level ${level}` : item.name }) : null
}

const teach: Move = (visit) => {
  const { view } = visit
  const { rngState, picked } = decide(visit.luck.rngState, findCourses(view.staff, getLimit(visit) / 2), getSkill(visit), getNature(visit))
  if (!picked) return null
  const { member, courseId, skill, name } = picked.choice
  const sent = takeCourse(view, member.id, courseId, skill)
  if (!sent.ok) return null
  return say({ ...visit, view: sent.state, luck: { ...visit.luck, rngState } }, { kind: 'course', name: member.name, other: name, reason: explainTo(visit, picked.reason, 'It will help them with the job') })
}

/** Compares one person with others who could have the seat. */
const comparePerson: Move = (visit) => {
  const { rngState, value } = nextUniform(visit.luck.rngState)
  const here = visit.view.staff.filter(({ study }) => !study)
  const member = here[Math.floor(value * here.length)]
  if (!member) return null
  const { visit: next, picked, reason } = choose({ ...visit, luck: { ...visit.luck, rngState } }, member.role, member)
  if (!picked) return next
  return say(join(letGo(next, member), picked), { kind: 'replaced', name: picked.name, other: member.name, reason: explainTo(visit, reason, 'I think they are better') })
}

/**
 * What a founder thinks of, in this order. They do the first thing that there is to do. Another
 * idea is one more entry.
 */
const MOVES: readonly Move[] = [startWithIntern, saveMoney, fillSeat, moveOffice, buyGear, teach, comparePerson]

/** Before anything else: how dear money is to them, and what that means for their traders. */
function readTheTimes(visit: Visit): Visit {
  if (!isFeatureOn('rivalStance') || visit.view.staff.length === 0) return visit
  // Luck of its own, so that the founder's other choices stay as they are.
  const luck = hashText(`stance-${visit.view.seed}-${visit.rival.id}-${visit.view.tick}`)
  const { stance } = chooseStance(visit.view, luck, getSkill(visit), getNature(visit))
  const { budgetShare } = getStance(stance)
  const view = visit.view.staff
    .filter(({ role, mandate }) => role === 'trader' && mandate.budgetShare !== budgetShare)
    .reduce((next, { id }) => {
      const result = setTraderBudget(next, id, budgetShare)
      return result.ok ? result.state : next
    }, visit.view)
  const read = { ...visit, view, rival: { ...visit.rival, stance } }
  if (stance === (visit.rival.stance ?? 'usual')) return read
  return say(read, { kind: stance === 'careful' ? 'careful' : stance === 'bold' ? 'emboldened' : 'eased', name: visit.rival.founderName })
}

function lookAround(before: Visit): Visit {
  const visit = readTheTimes(before)
  for (const move of MOVES) {
    const next = move(visit)
    if (next) return next
  }
  return visit
}

// Once per market day -------------------------------------------------------------------

/** People who gave up on a job with the player, because they found nothing for too long. */
function noteTurnedDown(state: GameState): GameState {
  if (!isFeatureOn('recruits')) return state
  return state.recruits.pool
    .filter(({ leavesTick }) => leavesTick <= state.tick)
    .reduce((next, { person }) => addHunter(next, createStaffMember(person), 'turnedDown', person.hireCost), state)
}

/** The interns whom the player did not take. One of them always stays, for a firm that has to start again. */
function getFreeInterns(state: GameState): JobHunter[] {
  if (state.staff.length === 0) return []
  const taken = new Set([...state.staff, ...state.rivals.list.flatMap(({ firm }) => firm.staff)].map(({ id }) => id))
  const free = getInterns(state).filter(({ id }) => !taken.has(id))
  return free.length < 2 ? [] : free.map((intern) => ({ member: createStaffMember(intern), hireCost: intern.hireCost, tie: 'turnedDown', untilTick: state.tick }))
}

function noteStars(visit: Visit): Visit {
  const stars = visit.view.staff.filter((member) => getBestSkill(member) >= TEAM_STAR_SKILL && !visit.rival.starIds.includes(member.id))
  return stars.reduce((next, { id, name }) => say({ ...next, rival: { ...next.rival, starIds: [...next.rival.starIds, id] } }, { kind: 'star', name }), visit)
}

function noteHistory(visit: Visit, state: GameState): Visit {
  const { view, rival } = visit
  const last = rival.history.at(-1)
  if (last && view.tick - last.tick < RIVAL_NOTE_DAYS * TICKS_PER_DAY) return visit
  const now = { tick: view.tick, worth: getRivalWorth(view, view), players: getFirmWorth(state) }
  const all = [...rival.history, now]
  // A full list keeps the whole story, with every second note.
  const history = all.length > RIVAL_HISTORY_LENGTH ? all.filter((_, i) => i % 2 === 0 || i === all.length - 1) : all
  return { ...visit, rival: { ...rival, history } }
}

/** A founder without shares and without money gives up. */
const isBroke = ({ accounts: { firm } }: GameState): boolean =>
  Object.keys(firm.holdings).length === 0 && firm.cash - firm.upkeep.unpaid < STARTING_CASH * RIVAL_BROKE_SHARE

const HOW: Readonly<Record<NonNullable<JobHunter['tie']>, string>> = {
  turnedDown: 'whom you did not take',
  worked: 'who worked for you',
}

/** What the player hears about it. */
function tellPlayer(state: GameState, before: Rival, after: Rival): GameState {
  const hired = after.firm.staff.flatMap((member) => {
    const tie = after.ties[member.id]
    return tie && !before.ties[member.id] ? [{ member, tie }] : []
  })
  const told = hired.reduce((next, { member, tie }) => record(next, { kind: 'rivalHired', subjectId: member.id, label: `${member.name}, ${HOW[tie]}, starts at ${after.name}` }), state)
  return after.starIds.filter((id) => !before.starIds.includes(id)).reduce((next, id) => {
    const star = after.firm.staff.find((member) => member.id === id)
    return star ? record(next, { kind: 'rivalStar', subjectId: id, label: `${star.name} has become a star at ${after.name}` }) : next
  }, told)
}

const keepReports = whenOn('reportCards', updateStaffReports, (state) => state)

/** One day of a founder. */
function runFounder(state: GameState, rival: Rival): GameState {
  const isDue = rival.nextTick <= state.tick
  const start: Visit = {
    view: enter(state, rival.firm),
    rival: isDue ? { ...rival, nextTick: state.tick + CHIEF_REVIEW_DAYS * TICKS_PER_DAY } : rival,
    luck: state.rivals,
    gone: [],
    hunters: isDue ? [...state.rivals.hunters, ...getFreeInterns(state)] : [],
  }
  const paid = payFounder(start)
  const done = noteHistory(noteStars(isDue ? lookAround(paid) : paid), state)
  // The reports come after everything else of the day, as for the player.
  const { state: world, firm } = leave(state, keepReports(done.view))
  const after = { ...done.rival, firm }
  const { rngState, nextId } = done.luck
  const list = world.rivals.list.map((other) => (other.id === rival.id ? after : other))
  const saved = { ...world, rivals: { ...world.rivals, rngState, nextId, list } }
  const hired = firm.staff.reduce((next, { id }) => removeHunter(next, id), saved)
  const told = tellPlayer(done.gone.reduce((next, member) => addHunter(next, member), hired), rival, after)
  return isBroke(done.view) ? close(told, after) : told
}

/** Everybody there looks for a new job, and some time later another firm opens. */
function close(state: GameState, { id, name, founderName, firm }: Rival): GameState {
  const { rivals } = state
  const closed = {
    ...state,
    rivals: { ...rivals, list: rivals.list.filter((rival) => rival.id !== id), nextOpeningTick: state.tick + RIVAL_GAP_DAYS * TICKS_PER_DAY },
  }
  const told = record(closed, { kind: 'rivalClosed', subjectId: String(id), label: `${name} has run out of money. ${founderName} gives up` })
  return firm.staff.reduce((next, member) => addHunter(next, member), told)
}

function openNext(state: GameState): GameState {
  const { rivals } = state
  if (rivals.list.length >= RIVAL_COUNT || rivals.nextOpeningTick > state.tick) return state
  const rival = createRival(state.seed, rivals.nextId, state.tick)
  const opened = { ...state, rivals: { ...rivals, nextId: rivals.nextId + 1, list: [...rivals.list, rival] } }
  return record(opened, { kind: 'rivalOpened', subjectId: String(rival.id), label: `${rival.founderName} opens ${rival.name} next door` })
}

function runDay(state: GameState): GameState {
  const { hunters } = state.rivals
  const left = hunters.filter(({ untilTick }) => untilTick > state.tick)
  const current = left.length < hunters.length ? { ...state, rivals: { ...state.rivals, hunters: left } } : state
  const ready = openNext(noteTurnedDown(current))
  return ready.rivals.list.reduce(runFounder, ready)
}

/** Everybody at a rival works for one tick. */
function work(state: GameState, dt: number, index: number): GameState {
  const rival = state.rivals.list[index]
  if (!rival || rival.firm.staff.length === 0) return state
  const view = enter(state, rival.firm)
  const mods = getModifiers(view)
  const done = leave(state, WORK.reduce((next, stage) => stage(next, dt, mods), view))
  const list = state.rivals.list.map((other, i) => (i === index ? { ...rival, firm: done.firm } : other))
  return { ...done.state, rivals: { ...state.rivals, list } }
}

export function runRivals(state: GameState, dt: number): GameState {
  let next = state
  for (let i = 0; i < state.rivals.list.length; i++) next = work(next, dt, i)
  return state.tick % TICKS_PER_DAY === 0 ? runDay(next) : next
}
