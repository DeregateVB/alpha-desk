import {
  BOARD_HURDLE,
  BOARD_PATIENCE,
  BOARD_REVIEW_TICKS,
  BOARD_SKILL,
  BOARD_TRIAL_TICKS,
  BOARD_TROUBLE,
  BOARD_TROUBLE_TICKS,
  BOSS_FREE_MOST,
  BOSS_FREE_TICKS,
  BOSS_GAP_DAYS,
  BOSS_LOG_LENGTH,
  BOSS_REVIEW_TICKS,
  BOSS_SAVES_STEP,
  BOSS_SETTLE_TICKS,
  DAYS_PER_YEAR,
  MOVE_HURDLE,
  OUTSIDE_OFFERS_PER_YEAR,
  OUTSIDE_OFFERS_SKILL,
  TEAM_HURDLE,
  TICKS_PER_DAY,
} from '../data/config'
import { BOSS_POSTS, CEO_POST } from '../data/bosses'
import type {
  Boss,
  BossCandidate,
  BossChange,
  BossPost,
  BossReason,
  BossTeam,
  CompanyId,
  CompanyState,
  FreeBoss,
  GameModifiers,
  GameState,
} from '../types/game'
import {
  asCeo,
  createName,
  findBoss,
  getBossNature,
  getBossPay,
  getPostSkill,
  getSavedShare,
  getTrouble,
  getUsualProfit,
} from './bosses'
import { decide, type Reason } from './decision'
import { chooseForJob, type Applicant } from './hiring'
import { record } from './journal'
import { getMarket } from './listings'
import { getControl } from './ownership'
import { createRolls, hashText } from './rng'

/**
 * Who runs the listed companies, once per market day. Boards judge a CEO by what everyone can
 * see, and a CEO picks the team. Both use `chooseForJob`. People go from one company to another:
 * whoever loses a job looks for the next one, and whoever is hired away leaves a gap behind.
 */

/** People that whoever looks for somebody meets, by where they come from. */
const MET = { new: 2, free: 2, poached: 1 } as const

/** Everything that changes while the companies are looked at one after the other. */
interface Work {
  state: GameState
  companies: Record<CompanyId, CompanyState>
  free: FreeBoss[]
  nextId: number
  /** Listed companies on their own that have people. */
  ids: CompanyId[]
  news: { id: CompanyId; label: string }[]
}

/** A company as it is now, together with its people. */
type Staffed = CompanyState & { bosses: BossTeam }

const getStaffed = ({ companies }: Work, id: CompanyId): Staffed | null => {
  const company = companies[id]
  return company?.bosses ? (company as Staffed) : null
}

function setTeam(work: Work, id: CompanyId, change: Partial<BossTeam>, logged?: BossChange): void {
  const company = getStaffed(work, id)
  if (!company) return
  const log = logged ? [logged, ...company.bosses.log].slice(0, BOSS_LOG_LENGTH) : company.bosses.log
  const bosses = { ...company.bosses, ...change, log }
  // Everything else reads the CEO as the leader of the company.
  const leader = { skill: bosses.ceo.skill, boldness: bosses.ceo.boldness }
  work.companies[id] = { ...company, bosses, leader }
}

const leaveWith = (boss: Boss, { name, revenueAnnual }: CompanyState): Boss => ({
  ...boss,
  from: { name, salesAnnual: Math.round(revenueAnnual) },
})

function setFree(work: Work, boss: Boss, postId: string, company: CompanyState): void {
  const untilTick = work.state.tick + BOSS_FREE_TICKS
  work.free = [{ boss: leaveWith(boss, company), postId, untilTick }, ...work.free].slice(0, BOSS_FREE_MOST)
}

/** Whether somebody would leave their company for this one. Loyal people rarely do. */
function wouldMove(rngState: number, boss: Boss, pay: number, payNow: number): boolean {
  const value = Math.log(pay / payNow) - MOVE_HURDLE
  return decide(rngState, [{ choice: true, value, scale: 1, isKnown: true, leans: { loyal: -1, bold: 0.5 } }], boss.skill, getBossNature(boss)).picked !== null
}

/** People who are interested in a job: unknown ones, some who look for work, and some who have a job elsewhere. */
function findCandidates(work: Work, id: CompanyId, company: CompanyState, postId: string, roll: () => number, chooser?: Boss): BossCandidate[] {
  const { state } = work
  const seed = () => Math.floor(roll() * 4294967296)
  const found: BossCandidate[] = []
  for (let i = 0; i < MET.new; i++) {
    found.push({ boss: findBoss(seed(), `b${work.nextId++}`, state.tick).boss, source: 'new' })
  }
  // Anybody may lead a company, but nobody asks a head of sales to do research.
  const free = work.free.filter((entry) => postId === CEO_POST || entry.postId === postId)
  for (let i = 0; i < MET.free && free.length > 0; i++) {
    const [entry] = free.splice(Math.floor(roll() * free.length), 1)
    if (entry) found.push({ boss: entry.postId !== postId ? asCeo(entry.boss) : entry.boss, source: 'free' })
  }
  for (let i = 0; i < MET.poached; i++) {
    const anyId = work.ids[Math.floor(roll() * work.ids.length)]
    // Whoever came from another company asks people there first, half of the time.
    const oldId = roll() < 0.5 && chooser?.from ? work.ids.find((other) => work.companies[other]?.name === chooser.from?.name) : undefined
    const otherId = oldId ?? anyId
    const luck = [roll(), seed()] as const
    const other = otherId === undefined || otherId === id ? null : getStaffed(work, otherId)
    if (otherId === undefined || !other) continue
    const posts = postId === CEO_POST ? [CEO_POST, ...Object.keys(other.bosses.team)] : [postId]
    const theirPost = posts[Math.floor(luck[0] * posts.length)] ?? CEO_POST
    const boss = theirPost === CEO_POST ? other.bosses.ceo : other.bosses.team[theirPost]
    // Nobody leaves right after they came.
    if (!boss || state.tick - boss.sinceTick < BOARD_TRIAL_TICKS) continue
    if (!wouldMove(luck[1], boss, getBossPay(company, postId), getBossPay(other, theirPost))) continue
    found.push({ boss: leaveWith(theirPost !== postId ? asCeo(boss) : boss, other), source: 'poached', employer: { id: otherId, postId: theirPost } })
  }
  return found
}

const toApplicant = (candidate: BossCandidate, company: CompanyState, chooser: Boss | null): Applicant<BossCandidate> => {
  const { boss, source } = candidate
  return {
    person: candidate,
    skill: boss.skill,
    fame: boss.from ? boss.from.salesAnnual / Math.max(1, company.revenueAnnual) : 0,
    isFriend: chooser?.from !== undefined && boss.from?.name === chooser.from.name,
    isKnown: source === 'inside',
  }
}

/** Takes somebody out of wherever they are now. */
function takeAway(work: Work, { boss, source, employer }: BossCandidate, hirer: string): void {
  if (source === 'free') work.free = work.free.filter((entry) => entry.boss.id !== boss.id)
  if (source === 'poached' && employer) leave(work, employer.id, employer.postId, hirer)
}

/** Somebody goes to a better job. */
function leave(work: Work, id: CompanyId, postId: string, hirer: string): void {
  const company = getStaffed(work, id)
  if (!company) return
  const { ceo, team } = company.bosses
  const { tick } = work.state
  if (postId !== CEO_POST) {
    const { [postId]: gone, ...others } = team
    if (!gone) return
    const change: BossChange = { tick, postId, name: null, before: gone.name, reason: 'left', source: null, other: hirer }
    setTeam(work, id, { team: others }, change)
    return
  }
  // Somebody has to run it from the next morning on: the best of the team, or whoever can be found.
  const [next] = Object.entries(team)
    .map(([job, boss]) => [job, asCeo(boss)] as const)
    .sort(([, a], [, b]) => b.skill - a.skill)
  const candidate: BossCandidate = next
    ? { boss: next[1], source: 'inside', employer: { id, postId: next[0] } }
    : { boss: findBoss(hashText(`after-${ceo.id}-${tick}`), `b${work.nextId++}`, tick).boss, source: 'new' }
  startCeo(work, id, candidate, 'left')
  work.news.push({ id, label: `CEO ${ceo.name} goes to ${hirer}. ${candidate.boss.name} takes over` })
}

/** Better offers also come from companies that nobody here deals with. The best people get the most. */
function followOutsideOffers(work: Work, id: CompanyId, { bosses }: Staffed, roll: () => number): void {
  for (const [postId, boss] of [[CEO_POST, bosses.ceo] as const, ...Object.entries(bosses.team)]) {
    const chance = (OUTSIDE_OFFERS_PER_YEAR / DAYS_PER_YEAR) * (boss.skill / USUAL_SKILL) ** OUTSIDE_OFFERS_SKILL
    if (roll() >= chance || work.state.tick - boss.sinceTick < BOARD_TRIAL_TICKS) continue
    leave(work, id, postId, 'a company abroad')
    // One a day is enough, and whoever is left may have another job by now.
    return
  }
}

/** `reason` says why the last one is gone. The new one looks at the team soon. */
function startCeo(work: Work, id: CompanyId, { boss, source, employer }: BossCandidate, reason: BossReason): void {
  const company = getStaffed(work, id)
  if (!company) return
  const { ceo, team: before } = company.bosses
  const { tick } = work.state
  const team = { ...before }
  if (source === 'inside' && employer) delete team[employer.postId]
  const change: BossChange = { tick, postId: CEO_POST, name: boss.name, before: ceo.name, reason, source, ...(boss.from && source !== 'inside' && { other: boss.from.name }) }
  setTeam(
    work,
    id,
    {
      ceo: { ...boss, sinceTick: tick },
      team,
      startSales: company.revenueAnnual,
      boardTick: tick + BOARD_REVIEW_TICKS,
      reviewTick: tick + BOSS_SETTLE_TICKS,
    },
    change,
  )
}

const REASONS: Partial<Record<Reason | 'friend', BossReason>> = { temptation: 'famous', friend: 'friend', loyal: 'fresh', bold: 'fresh' }
const USUAL_SKILL = 50

/** The board compares the CEO with others. The worse things look, the less it asks of the next one. */
function reviewCeo(work: Work, id: CompanyId, company: Staffed, roll: () => number): void {
  const { state } = work
  const { ceo, team } = company.bosses
  const trouble = getTrouble(state, id, company)
  const insiders = Object.entries(team).map(([postId, boss]): BossCandidate => ({ boss: asCeo(boss), source: 'inside', employer: { id, postId } }))
  const candidates = [...insiders, ...findCandidates(work, id, company, CEO_POST, roll)]
  const { picked, reason } = chooseForJob(
    Math.floor(roll() * 4294967296),
    { skill: ceo.skill, hurdle: BOARD_HURDLE - BOARD_PATIENCE * trouble.amount, isTaken: true },
    candidates.map((candidate) => toApplicant(candidate, company, null)),
    BOARD_SKILL,
  )
  if (!picked) {
    setTeam(work, id, { boardTick: state.tick + BOARD_REVIEW_TICKS })
    return
  }
  takeAway(work, picked, company.name)
  setFree(work, ceo, CEO_POST, company)
  const why = trouble.amount > BOARD_TROUBLE ? trouble.reason : (REASONS[reason] ?? 'better')
  startCeo(work, id, picked, why)
  work.news.push({ id, label: `${picked.boss.name} replaces ${ceo.name} as CEO${NEWS_REASONS[why] ?? ''}` })
}

const NEWS_REASONS: Partial<Record<BossReason, string>> = {
  losses: ' after losses',
  strain: ' after growing too fast',
  shrinking: ', because sales were falling',
}

/** The CEO looks at these jobs, one after the other. */
function fillPosts(work: Work, id: CompanyId, posts: readonly BossPost[], roll: () => number): void {
  const { tick } = work.state
  for (const { id: postId } of posts) {
    const company = getStaffed(work, id)
    if (!company) return
    const { ceo, team } = company.bosses
    const current = team[postId]
    const candidates = findCandidates(work, id, company, postId, roll, ceo)
    const { picked, reason } = chooseForJob(
      Math.floor(roll() * 4294967296),
      { skill: getPostSkill(company.bosses, postId), hurdle: current ? TEAM_HURDLE : 0, isTaken: current !== undefined },
      candidates.map((candidate) => toApplicant(candidate, company, ceo)),
      ceo.skill,
      getBossNature(ceo),
    )
    if (!picked) continue
    takeAway(work, picked, company.name)
    if (current) setFree(work, current, postId, company)
    const { boss, source } = picked
    const change: BossChange = {
      tick,
      postId,
      name: boss.name,
      before: current?.name ?? null,
      reason: REASONS[reason] ?? (current ? 'better' : 'found'),
      source,
      ...(boss.from && { other: boss.from.name }),
    }
    setTeam(work, id, { team: { ...team, [postId]: { ...boss, sinceTick: tick } } }, change)
  }
}

/** The first people that anybody hears of. Whoever led the company until now goes on. */
function createTeam(work: Work, id: CompanyId, company: CompanyState): void {
  const { leader, origin, revenueAnnual } = company
  if (!leader) return
  const { tick, seed } = work.state
  const personId = `b${work.nextId++}`
  // Founders run their company until somebody else takes over.
  const name = origin && !leader.isLater ? origin.founder : createName(personId, seed)
  const wait = hashText(`${id}-${seed}`) % BOARD_REVIEW_TICKS
  const bosses: BossTeam = {
    ceo: { id: personId, name, skill: leader.skill, boldness: leader.boldness, sinceTick: tick },
    team: {},
    startSales: revenueAnnual,
    boardTick: tick + BOARD_TRIAL_TICKS + wait,
    reviewTick: tick,
    saves: 0,
    log: [],
  }
  work.companies[id] = { ...company, bosses }
}

/** What heads of finance save, compared with the usual one, where most of the profit is made. */
function shareSavings(work: Work): void {
  let sum = 0
  let whole = 0
  for (const id of work.ids) {
    const company = getStaffed(work, id)
    if (!company) continue
    const profit = getUsualProfit(company)
    sum += profit * getPostSkill(company.bosses, 'finance')
    whole += profit
  }
  if (!(whole > 0)) return
  for (const id of work.ids) {
    const company = getStaffed(work, id)
    if (!company) continue
    const saves = getSavedShare(getPostSkill(company.bosses, 'finance'), sum / whole)
    // A company that changes is worked out anew, so small steps wait.
    if (Math.abs(saves - company.bosses.saves) > BOSS_SAVES_STEP) setTeam(work, id, { saves })
  }
}

/** Everyone who runs a company that is no longer there, or no longer on its own, looks for a job. */
export function releaseBosses(state: GameState, id: CompanyId): GameState {
  const company = state.companies[id]
  if (!company?.bosses) return state
  const work: Work = { state, companies: { ...state.companies }, ...state.bosses, ids: [], news: [] }
  const { bosses, ...rest } = company
  setFree(work, bosses.ceo, CEO_POST, company)
  for (const [postId, boss] of Object.entries(bosses.team)) setFree(work, boss, postId, company)
  work.companies[id] = rest
  return { ...state, companies: work.companies, bosses: { free: work.free, nextId: work.nextId } }
}

export function runBosses(before: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (before.tick % TICKS_PER_DAY !== 0) return before
  const { byId } = getMarket(before)
  const isOwn = (id: CompanyId, { management, factory }: CompanyState) =>
    byId.has(id) && !management && !factory && getControl(before.companies, id) === 'other'
  const state = Object.entries(before.companies).reduce(
    (next, [id, company]) => (company.bosses && !isOwn(id, company) ? releaseBosses(next, id) : next),
    before,
  )
  const { tick, seed } = state
  const work: Work = {
    state,
    companies: { ...state.companies },
    free: state.bosses.free.filter(({ untilTick }) => untilTick > tick),
    nextId: state.bosses.nextId,
    ids: [],
    news: [],
  }
  for (const [id, company] of Object.entries(state.companies)) {
    if (!isOwn(id, company)) continue
    if (!company.bosses) createTeam(work, id, company)
    const staffed = getStaffed(work, id)
    if (!staffed) continue
    work.ids.push(id)
    // They stood still while they were switched off, and somebody else led the company.
    if (staffed.leader?.skill !== staffed.bosses.ceo.skill) setTeam(work, id, {})
  }
  for (const [index, id] of work.ids.entries()) {
    const before = getStaffed(work, id)
    if (!before) continue
    // Luck of its own, so that nobody else's changes with the number of people.
    const roll = createRolls(`bosses-${seed}-${tick}-${id}`)
    followOutsideOffers(work, id, before, roll)
    const company = getStaffed(work, id) ?? before
    const { ceo, boardTick, reviewTick } = company.bosses
    const isTrial = tick - ceo.sinceTick < BOARD_TRIAL_TICKS
    const isAlarm = tick % BOARD_TROUBLE_TICKS === 0 && getTrouble(state, id, company).amount > BOARD_TROUBLE
    if (!isTrial && (tick >= boardTick || isAlarm)) reviewCeo(work, id, company, roll)
    else if (tick >= reviewTick) {
      fillPosts(work, id, BOSS_POSTS, roll)
      setTeam(work, id, { reviewTick: tick + BOSS_REVIEW_TICKS })
    } else if ((tick / TICKS_PER_DAY + index) % BOSS_GAP_DAYS === 0) {
      // An open job costs something every day, so nobody waits with it.
      fillPosts(work, id, BOSS_POSTS.filter((post) => !company.bosses.team[post.id]), roll)
    }
  }
  shareSavings(work)
  return work.news.reduce<GameState>(
    (next, { id, label }) => record(next, { kind: 'leaderChanged', subjectId: id, label, targetId: id }),
    { ...state, companies: work.companies, bosses: { free: work.free, nextId: work.nextId } },
  )
}
