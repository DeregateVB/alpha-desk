import { DELIVERY_SHARES } from '../src/data/deliveries'
import { TEAM_SPEND_CHOICES, TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { RULE_PRESETS, RULE_TEMPLATES } from '../src/data/automation'
import { COURSES } from '../src/data/courses'
import { EQUIPMENT } from '../src/data/equipment'
import { MERGERS } from '../src/data/mergers'
import { EVENT_CHOICES } from '../src/data/eventChoices'
import { EYE_SOURCES } from '../src/data/eyes'
import { GEAR_WISHES } from '../src/data/gearShopping'
import { ASSETS } from '../src/data/assets'
import { CLIENT_PROMISES } from '../src/data/regulars'
import { OFFICES } from '../src/data/offices'
import { ROLES } from '../src/data/roles'
import { ROOMS } from '../src/data/rooms'
import { TEAM_PLACES } from '../src/data/teams'
import { TEAM_WISHES } from '../src/data/wishes'
import * as act from '../src/engine/actions'
import type { ActionResult } from '../src/engine/actions'
import { getJobSeekers } from '../src/engine/recruits'
import { getMarket } from '../src/engine/listings'
import { closeCompany } from '../src/engine/stockMarket'
import { getModifiers } from '../src/engine/modifiers'
import { migrateSave } from '../src/engine/save'
import { getOwnBranches } from '../src/engine/skillTree'
import { runTick, STAGES } from '../src/engine/tick'
import { getAccountWorth, getFirmWorth } from '../src/engine/worth'
import type { GameState, StaffMember, StaffRole } from '../src/types/game'
import { dollars } from './format'
import { readRules } from './rules'
import { getStationId, loadStation, STATION_HOURS } from './stations'
import { startFirm } from './firmJourney'
import { getTestPlayer, TEST_PLAYERS } from './testPlayers'

/**
 * Presses every button of the trading firm in a random order while the game runs, also in moments
 * that no player would pick, and looks after every step whether `GAME_RULES` still hold. It also
 * adds up which part of the game made or cost money, how often things happen, and whether a saved
 * game plays on in the same way. It never says what is good, only what cannot be right.
 */

export interface RobotJob {
  /** Empty: a new firm. */
  stationId: string
  seed: number
  minutes: number
  /** Buttons per market day. */
  pace: number
}

interface Sum { times: number; total: number; most: number; least: number }
export interface RobotResult {
  job: RobotJob
  wrong: Record<string, { times: number; first: string }>
  money: Record<string, Sum>
  buttons: Record<string, Sum & { done: number; errors: Record<string, number> }>
  seen: Record<string, number>
}

const DAYS_PER_MINUTE = 60
const SAVES_EVERY = 45

type Luck = () => number
const makeLuck = (seed: number): Luck => {
  let a = (seed * 2654435761) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Press = (state: GameState, pick: <T>(list: readonly T[]) => T | undefined, luck: Luck) => ActionResult | null
const withOne = (use: (state: GameState, member: StaffMember, pick: <T>(list: readonly T[]) => T | undefined, luck: Luck) => ActionResult | null): Press =>
  (state, pick, luck) => {
    const member = pick(state.staff)
    return member ? use(state, member, pick, luck) : null
  }
const sectors = [...new Set(ASSETS.map(({ sector }) => sector))]

/** A new button of the trading firm needs one line here. Those that end something come up less often. */
export const BUTTONS: Readonly<Record<string, { often: number; press: Press }>> = {
  hireStaff: { often: 4, press: (s, pick) => { const p = pick(getJobSeekers(s)); return p ? act.hireStaff(s, p.person.id) : null } },
  fireStaff: { often: 1.5, press: withOne((s, m) => act.fireStaff(s, m.id)) },
  moveStaff: { often: 2, press: withOne((s, m, pick) => act.moveStaff(s, m.id, pick(['firm', 'fund', 'team-1']) ?? 'firm')) },
  suggestFocus: { often: 2, press: withOne((s, m, pick) => act.suggestFocus(s, m.id, pick([null, { scope: 'macro' as const }, { scope: 'sector' as const, sector: pick(sectors) ?? '' }, { scope: 'ticker' as const, assetId: pick(ASSETS)?.id ?? '' }]) ?? null)) },
  setTraderBudget: { often: 1, press: withOne((s, m, _p, luck) => act.setTraderBudget(s, m.id, luck() < 0.2 ? 0 : luck())) },
  setTraderStretch: { often: 1, press: withOne((s, m, _p, luck) => act.setTraderStretch(s, m.id, luck() < 0.5)) },
  setBreakAt: { often: 1, press: withOne((s, m, _p, luck) => act.setBreakAt(s, luck() < 0.2 ? null : m.id, 0.5 + luck() / 2)) },
  setJobSetting: { often: 2, press: withOne((s, m, _p, luck) => act.setJobSetting(s, m.id, luck() * 2 - 1)) },
  toggleStaffRest: { often: 2, press: withOne((s, m) => act.toggleStaffRest(s, m.id)) },
  toggleItem: { often: 2, press: withOne((s, m, pick) => { const i = pick(m.items); return i ? act.toggleItem(s, m.id, i) : null }) },
  setStudent: { often: 2, press: withOne((s, m, pick) => act.setStudent(s, m.id, pick([...s.staff.map(({ id }) => id), null]) ?? null)) },
  takeCourse: { often: 2, press: withOne((s, m, pick) => { const c = pick(COURSES); const k = pick(ROLES[m.role].skills); return c && k ? act.takeCourse(s, m.id, c.id, k) : null }) },
  learnSkill: { often: 3, press: withOne((s, m, pick) => { const b = pick(getOwnBranches(m)); return b ? act.learnSkill(s, m.id, b.id) : null }) },
  resetSkillBranch: { often: 1, press: withOne((s, m, pick) => { const b = pick(getOwnBranches(m)); return b ? act.resetSkillBranch(s, m.id, b.id) : null }) },
  setSkillPlan: { often: 1, press: withOne((s, m, _p, luck) => act.setSkillPlan(s, m.id, luck() < 0.3 ? [] : getOwnBranches(m).map(({ id }) => id))) },
  startTrial: { often: 3, press: (s, pick) => { const p = pick(getJobSeekers(s)); return p ? act.startTrial(s, p.person.id) : null } },
  keepFromTrial: { often: 0.6, press: (s) => act.keepFromTrial(s) },
  swapFromTrial: { often: 1, press: withOne((s, m) => act.swapFromTrial(s, m.id)) },
  endTrial: { often: 0.6, press: (s) => act.endTrial(s) },
  setTrialInvites: { often: 0.3, press: (s, pick) => act.setTrialInvites(s, pick([null, 'anyone' as const, 'trader' as const, 'analyst' as const]) ?? null) },
  upgradeOffice: { often: 1, press: (s) => act.upgradeOffice(s) },
  moveOffice: { often: 1, press: (s, pick) => act.moveOffice(s, pick(OFFICES)?.id ?? '') },
  downgradeOffice: { often: 0.7, press: (s) => act.downgradeOffice(s) },
  takeRescueLoan: { often: 0.3, press: (s) => act.takeRescueLoan(s) },
  buyEquipment: { often: 3, press: (s, pick) => { const e = pick(EQUIPMENT); return e ? act.buyEquipment(s, e.id, pick([undefined, ...(e.kinds ?? []).map(({ id }) => id)])) : null } },
  leaveEquipmentKind: { often: 0.5, press: (s, pick) => { const e = pick(s.office.owned); return e ? act.leaveEquipmentKind(s, e.itemId) : null } },
  toggleEquipmentInstalled: { often: 1, press: (s, pick) => { const e = pick(s.office.owned); return e ? act.toggleEquipmentInstalled(s, e.itemId) : null } },
  sellEquipment: { often: 1, press: (s, pick) => { const e = pick(s.office.owned); return e ? act.sellEquipment(s, e.itemId) : null } },
  setGearShopping: { often: 0.5, press: (s, pick, luck) => act.setGearShopping(s, luck() < 0.3 ? null : { share: 0.1, wishId: pick(GEAR_WISHES)?.id ?? '' }) },
  buildRoom: { often: 1, press: (s, pick, luck) => { const r = pick(ROOMS); return r ? act.buildRoom(s, Math.floor(luck() * 12), r.id) : null } },
  swapRooms: { often: 1, press: (s, _p, luck) => act.swapRooms(s, Math.floor(luck() * 12), Math.floor(luck() * 12)) },
  buyEye: { often: 1, press: (s, pick) => act.buyEye(s, pick(EYE_SOURCES)?.id ?? '') },
  watchIndustry: { often: 1, press: (s, pick) => act.watchIndustry(s, pick(EYE_SOURCES)?.id ?? '', pick(sectors) ?? '') },
  stopWatching: { often: 0.5, press: (s, pick) => act.stopWatching(s, pick(EYE_SOURCES)?.id ?? '', pick(sectors) ?? '') },
  investInFind: { often: 1, press: (s, pick, luck) => { const f = pick(s.scouting.finds); return f ? act.investInFind(s, f.id, f.asked * luck() * 0.12) : null } },
  sellStake: { often: 0.5, press: (s, pick) => { const k = pick(s.stakes); return k ? act.sellStake(s, k.companyId, k.accountId) : null } },
  openFund: { often: 1, press: (s) => act.openFund(s, 'Robot fund') },
  closeFund: { often: 0.25, press: (s) => act.closeFund(s) },
  acceptClient: { often: 4, press: (s, pick) => { const o = pick(s.clients.offers); const m = pick(s.staff); return o && m ? act.acceptClient(s, o.id, m.id, pick(CLIENT_PROMISES)?.id) : null } },
  endClientJob: { often: 0.5, press: (s, pick) => { const j = pick(s.clients.jobs); return j ? act.endClientJob(s, j.id) : null } },
  setServes: { often: 0.5, press: withOne((s, m, _p, luck) => act.setServes(s, m.id, luck() < 0.5)) },
  setDealShare: { often: 0.5, press: withOne((s, m, _p, luck) => act.setDealShare(s, m.id, luck())) },
  setClientPlan: { often: 1, press: (s, pick, luck) => { const k = pick(s.clients.known); return k ? act.setClientPlan(s, k.id, { staffId: pick(s.staff)?.id ?? null, isOn: luck() < 0.6, promise: pick(CLIENT_PROMISES)?.id ?? 'usual' }) : null } },
  partWithClient: { often: 0.2, press: (s, pick) => { const k = pick(s.clients.known); return k ? act.partWithClient(s, k.id) : null } },
  askOver: { often: 2, press: (s, pick) => { const m = pick(s.rivals.list.flatMap(({ firm }) => firm.staff)); return m ? act.askOver(s, m.id) : null } },
  openTeam: { often: 2, press: (s, pick) => { const p = pick(TEAM_PLACES); const c = pick([...s.staff.map(({ id }) => id), ...getJobSeekers(s).map(({ person }) => person.id)]); return p && c ? act.openTeam(s, p.id, 'Robots', c) : null } },
  appointChief: { often: 1, press: (s, pick) => { const t = pick(s.teams.list); const c = pick([...s.staff.map(({ id }) => id), ...getJobSeekers(s).map(({ person }) => person.id)]); return t && c ? act.appointChief(s, t.id, c) : null } },
  setTeamWish: { often: 0.5, press: (s, pick) => { const t = pick(s.teams.list); return t ? act.setTeamWish(s, t.id, pick([null, ...TEAM_WISHES.map(({ id }) => id)]) ?? null) : null } },
  setTeamShare: { often: 0.5, press: (s, pick, luck) => { const t = pick(s.teams.list); return t ? act.setTeamShare(s, t.id, luck() * 0.5) : null } },
  takeFromTeam: { often: 1, press: withOne((s, m) => act.takeFromTeam(s, m.id)) },
  giveToTeam: { often: 1.5, press: withOne((s, m, pick) => { const t = pick(s.teams.list); return t ? act.giveToTeam(s, m.id, t.id) : null }) },
  setTeamHiring: { often: 0.5, press: (s, pick, luck) => { const t = pick(s.teams.list); return t ? act.setTeamHiring(s, t.id, { ...(luck() < 0.3 && { isByPlayer: true as const }), spendShare: pick(TEAM_SPEND_CHOICES) ?? 0.05, mostPeople: 1 + Math.floor(luck() * 6) }) : null } },
  hireToTeam: { often: 2, press: (s, pick) => { const t = pick(s.teams.list); const c = pick(getJobSeekers(s)); return t && c ? act.hireToTeam(s, c.person.id, t.id) : null } },
  reassignChief: { often: 0.5, press: (s, pick) => { const t = pick(s.teams.list); return t ? act.reassignChief(s, t.id, pick([null, ...s.teams.list.map(({ id }) => id)]) ?? null) : null } },
  refreshRecruits: { often: 0.5, press: (s) => act.refreshRecruits(s) },
  holdRecruit: { often: 1, press: (s, pick) => { const r = pick(s.recruits.pool); return r ? act.holdRecruit(s, r.person.id) : null } },
  pinRecruit: { often: 1, press: (s, pick, luck) => { const r = pick(s.recruits.pool); return r ? act.pinRecruit(s, r.person.id, luck() < 0.7) : null } },
  scoutRecruits: { often: 0.5, press: (s, pick) => act.scoutRecruits(s, pick([null, ...(Object.keys(ROLES) as StaffRole[])]) ?? null) },
  closeTeam: { often: 0.3, press: (s, pick) => { const t = pick(s.teams.list); return t ? act.closeTeam(s, t.id) : null } },
  supportGoal: { often: 1.5, press: withOne((s, m, pick) => act.supportGoal(s, m.id, pick([null, 'back' as const, 'aside' as const]) ?? null)) },
  addRulePreset: { often: 0.5, press: (s, pick) => act.addRulePreset(s, pick(RULE_PRESETS)?.id ?? '') },
  setRuleMainOnly: { often: 0.5, press: (s, pick, luck) => { const r = pick(s.automation.rules); return r ? act.setRuleMainOnly(s, r.id, luck() < 0.5) : null } },
  setDeliveryShare: { often: 0.5, press: (s, pick) => act.setDeliveryShare(s, pick(DELIVERY_SHARES) ?? 0) },
  addAutomationRule: { often: 1, press: (s, pick) => act.addAutomationRule(s, pick(RULE_TEMPLATES)?.id ?? '') },
  toggleAutomationRule: { often: 1, press: (s, pick) => act.toggleAutomationRule(s, pick(s.automation.rules)?.id ?? '') },
  aimRule: { often: 1, press: (s, pick) => act.updateAutomationRule(s, pick(s.automation.rules)?.id ?? '', { target: { scope: 'trader', traderId: pick(s.staff)?.id ?? 'nobody' } }) },
  setRuleFixed: { often: 0.5, press: (s, pick, luck) => act.setRuleFixed(s, pick(s.automation.rules)?.id ?? '', luck() < 0.5) },
  deleteAutomationRule: { often: 0.4, press: (s, pick) => act.deleteAutomationRule(s, pick(s.automation.rules)?.id ?? '') },
  setReserve: { often: 0.5, press: (s, _p, luck) => act.setReserve(s, 'firm', { unit: 'percent', size: luck() < 0.5 ? 0 : luck() * 0.5 }) },
  setReinvesting: { often: 0.3, press: (s, _p, luck) => act.setReinvesting(s, 'firm', luck() < 0.5) },
  answerEvent: { often: 2, press: (s, pick) => act.answerEvent(s, 'firm', pick([null, ...EVENT_CHOICES.flatMap(({ options }) => options.map(({ id }) => id))]) ?? null) },
}

function withMerger(state: GameState, buyerId: string, targetId: string, pay: 'cash' | 'shares'): ActionResult {
  const price = 1.2 * (state.assets[targetId]?.price ?? 0)
  const amount = pay === 'cash' ? price : price / (state.assets[buyerId]?.price ?? 1)
  const merger = { reasonId: MERGERS[0]?.id ?? '', buyerId, targetId, pay, amount, closesTick: state.tick + 3 * TICKS_PER_DAY }
  return { ok: true, state: { ...state, mergers: [...state.mergers, merger] } }
}

/** What the world may do to the firm in a bad moment. These come up far more often than in a real game. */
const BLOWS: typeof BUTTONS = {
  bankruptcy: { often: 1, press: (s, pick) => { const id = pick([...Object.keys(s.accounts.firm.holdings), ...s.stakes.map(({ companyId }) => companyId), ...s.scouting.finds.map(({ companyId }) => companyId), ...s.deals.held.map(({ subjectId }) => subjectId)]); return id && s.companies[id] ? { ok: true, state: closeCompany(s, id) } : null } },
  merger: { often: 1, press: (s, pick) => { const { stocks } = getMarket(s); const targetId = pick(Object.keys(s.accounts.firm.holdings).filter((id) => stocks.some((stock) => stock.id === id))); const buyerId = pick(stocks)?.id; return targetId && buyerId && targetId !== buyerId && !s.mergers.some((m) => [m.buyerId, m.targetId].some((id) => id === targetId || id === buyerId)) ? withMerger(s, buyerId, targetId, pick(['cash' as const, 'shares' as const]) ?? 'cash') : null } },
  brokeOvernight: { often: 0.3, press: (s) => ({ ok: true, state: { ...s, accounts: { ...s.accounts, firm: { ...s.accounts.firm, cash: 0 } } } }) },
}
const PRESSED = { ...BUTTONS, ...BLOWS }

const add = (sums: Record<string, Sum>, key: string, change: number): void => {
  const sum = (sums[key] ??= { times: 0, total: 0, most: 0, least: 0 })
  sum.times++
  sum.total += change
  sum.most = Math.max(sum.most, change)
  sum.least = Math.min(sum.least, change)
}

const getOthers = (state: GameState): number =>
  Object.values(state.accounts).reduce((sum, account) => (account.id === 'fund' || account.id.startsWith('client-') ? sum + getAccountWorth(state, account) : sum), 0)

/** What came up on this day, by kind. */
export function count(before: GameState, now: GameState, seen: Record<string, number>): void {
  const up = (key: string, n = 1) => { seen[key] = (seen[key] ?? 0) + n }
  const since = before.tick
  for (const entry of now.journal) if (entry.tick > since) up(`news ${entry.kind}`)
  for (const trade of now.desk.trades) if (trade.tick > since) { up(`trade ${trade.actionType}: ${trade.reason.replace(/[A-Z]{2,}|\d+/g, '#')}`); if (trade.cause) up('trade with cause'); if (trade.mistake) up(`mistake ${trade.mistake.isLearned}`); if (trade.critical) up('critical trade'); if (trade.thought?.memory) up('trade with memory'); if (trade.thought?.goalId) up(`trade for goal ${trade.thought.goalId}`); if (trade.thought?.chain) up('trade with chain') }
  for (const team of now.teams.list) for (const { tick, kind } of team.log) if (tick > since) up(`team ${kind}`)
  for (const rival of now.rivals.list) for (const { tick, kind } of rival.log) if (tick > since) up(`rival ${kind}`)
  for (const { past } of Object.values(now.lifeGoals.people)) for (const g of past) if (g.tick > since) up(`goal ${g.goalId} ${g.isReached ? 'reached' : 'missed'}`)
  for (const r of now.deals.results) if (r.tick > since) up(`deal ${r.kind} ${r.profit > 0 ? 'won' : 'lost'}`)
  const old = new Map(before.staff.map((m) => [m.id, m]))
  for (const m of now.staff) {
    const was = old.get(m.id)
    if (!was) continue
    for (const id of m.items) if (!was.items.includes(id)) up(`item ${id}`)
    if (m.level > was.level) up('level up', m.level - was.level)
    if (m.onBreak && !was.onBreak) up('break')
    if (m.burnedOut && !was.burnedOut) up('burnout')
    if (was.study && !m.study) up('course done')
    if (m.line && !was.line) up('line found')
    for (const id of m.now ?? []) if (!was.now?.includes(id)) up(`moment ${id}`)
  }
  for (const eye of Object.values(now.eyes)) if (eye.record.trades > 0) up('day with eye trades')
  if (now.engineering.tested > before.engineering.tested) up('rule tested')
  if (now.engineering.held.length > before.engineering.held.length) up('order held')
  if (now.inquiries.verdicts.some((v) => v.tick > since)) up('verdict')
  if (now.tips.tips.length > before.tips.tips.length) up('news tip')
  for (const v of now.clients.jobs) if (v.startTick > since) up(`client job ${v.typeId} promise ${v.promise ?? 'none'}${v.isTheirPick ? ' by manager' : ''}`)
}

export const planRobots = (minutes: number, seeds: number, pace: number): RobotJob[] =>
  Array.from({ length: seeds }, (_, i) => ['', ...STATION_HOURS.map((hours) => getStationId(hours, (i % 2) + 1))].map((stationId) => ({ stationId, seed: i + 1, minutes, pace }))).flat().reverse()

function isSame(a: unknown, b: unknown, path = ''): string | null {
  if (a === b) return null
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return a === undefined || b === undefined || a !== b ? (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a)) ? null : `${path} ${JSON.stringify(a)?.slice(0, 60)} / ${JSON.stringify(b)?.slice(0, 60)}`) : null
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const found = isSame((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${path}.${key}`)
    if (found) return found
  }
  return null
}

export function runRobot(job: RobotJob): RobotResult {
  const luck = makeLuck(job.seed * 31 + job.stationId.length + 7)
  const pick = <T>(list: readonly T[]): T | undefined => list[Math.floor(luck() * list.length)]
  const result: RobotResult = { job, wrong: {}, money: {}, buttons: {}, seen: {} }
  let state = job.stationId ? { ...loadStation(job.stationId), rngState: job.seed * 7919 } : startFirm(job.seed)
  // Every second game has money for everything, so that no button is only ever refused.
  if (job.pace > 0 && job.seed % 2 === 0) {
    const { firm } = state.accounts
    state = { ...state, accounts: { ...state.accounts, firm: { ...firm, cash: firm.cash + 10 * getFirmWorth(state) } } }
  }
  const names = Object.keys(PRESSED)
  const weights = names.map((name) => PRESSED[name]?.often ?? 0)
  const sumOfWeights = weights.reduce((a, b) => a + b, 0)
  const recent: string[] = []
  const blame = (text: string, day: number) => {
// `[rule] firm: what: who`. The names at the end are left out, so that the same mistake is one entry.
    const parts = text.split(': ')
    const key = parts.slice(0, /(firm|rival)$/.test(parts[0] ?? '') ? 2 : 1).join(': ')
    const entry = (result.wrong[key] ??= { times: 0, first: `${job.stationId || 'new'} seed ${job.seed} day ${day}: ${text.slice(0, 220)} | after ${recent.slice(-5).join(', ')}` })
    entry.times++
  }
  const player = getTestPlayer(job.pace > 0 ? 'min-maxer' : TEST_PLAYERS[job.seed % TEST_PLAYERS.length]?.id ?? 'relaxed')
  for (const text of readRules(state)) blame(text, 0)
  for (let day = 1; day <= job.minutes * DAYS_PER_MINUTE; day++) {
    const morning = state
    try { state = player.play(state) } catch (error) { blame(`crash of a player: ${(error as Error).stack?.slice(0, 200)}`, day) }
    for (let n = Math.floor(job.pace + luck()); n > 0; n--) {
      let at = luck() * sumOfWeights
      const name = names.find((_, i) => (at -= weights[i] ?? 0) < 0) ?? 'fireStaff'
      const before = state
      let done: ActionResult | null = null
      try { done = PRESSED[name]?.press(state, pick, luck) ?? null } catch (error) { blame(`crash of ${name}: ${(error as Error).stack?.slice(0, 300)}`, day) }
      if (!done) continue
      const button = (result.buttons[name] ??= { times: 0, total: 0, most: 0, least: 0, done: 0, errors: {} })
      if (!done.ok) { button.times++; button.errors[done.error.slice(0, 60)] = (button.errors[done.error.slice(0, 60)] ?? 0) + 1; continue }
      state = done.state
      recent.push(name)
      button.done++
      add(result.buttons, name, getFirmWorth(state) - getFirmWorth(before))
      const old = new Set(readRules(before, true).map((t) => t.split(':')[0]))
      for (const text of readRules(state, true)) if (!old.has(text.split(':')[0])) blame(`${text} <- ${name}`, day)
    }
    for (let i = 0; i < TICKS_PER_DAY; i++) {
      try {
        const mods = getModifiers(state)
        let next: GameState = { ...state, tick: state.tick + 1 }
        STAGES.forEach((stage, at) => {
          const after = stage(next, TICK_DT, mods)
          if (after.accounts !== next.accounts || after.assets !== next.assets || after.stakes !== next.stakes) {
            const change = getFirmWorth(after) - getFirmWorth(next)
            if (Math.abs(change) > 1e-6) add(result.money, `${at} firm`, change)
            const others = getOthers(after) - getOthers(next)
            if (Math.abs(others) > 1e-6) add(result.money, `${at} others`, others)
          }
          next = after
        })
        state = next
      } catch (error) {
        blame(`crash of the game: ${(error as Error).stack?.slice(0, 400)}`, day)
        state = runTick({ ...state, tick: state.tick + 1 }, 0)
      }
    }
    for (const text of readRules(state)) blame(text, day)
    count(morning, state, result.seen)
    if (day % SAVES_EVERY === 0) {
      const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
      if (!loaded) blame('a save does not load', day)
      else {
        const plain = JSON.parse(JSON.stringify(state)) as GameState
        const clean = ({ afk: _a, briefing: _b, ...rest }: GameState) => rest
        const now = isSame(clean(plain), clean(loaded))
        if (now) blame(`loading changes ${now.split('.').slice(1, 3).join('.').split(' ')[0]}: ${now}`, day)
        if (luck() < 0.3) {
          let away = act.startAfk(state)
          if (away.ok) {
            let s = away.state
            for (let i = 0; i < 400; i++) s = runTick(s, TICK_DT)
            away = act.endAfk(s)
            if (away.ok) { for (const text of readRules(away.state)) blame(`${text} <- AFK`, day); add(result.buttons as Record<string, Sum>, 'afk', getFirmWorth(away.state) - getFirmWorth(state)); state = away.state }
          }
        }
      }
    }
  }
  const size = Object.entries(state).map(([key, value]) => [key, JSON.stringify(value)?.length ?? 0] as const).sort((a, b) => b[1] - a[1]).slice(0, 5)
  result.seen[`SIZE ${job.stationId} ${size.map(([k, n]) => `${k} ${Math.round(n / 1000)}k`).join(' ')}`] = 1
  return result
}

/** The same thing in many games is one line. */
export function formatRobots(results: readonly RobotResult[], stageNames: readonly string[]): string {
  const wrong = new Map<string, { times: number; games: number; first: string }>()
  const money: Record<string, Sum> = {}
  const buttons: Record<string, Sum & { done: number; errors: Record<string, number> }> = {}
  const seen: Record<string, number> = {}
  const merge = (into: Record<string, Sum>, key: string, s: Sum) => {
    const sum = (into[key] ??= { times: 0, total: 0, most: 0, least: 0 })
    sum.times += s.times; sum.total += s.total; sum.most = Math.max(sum.most, s.most); sum.least = Math.min(sum.least, s.least)
  }
  for (const r of results) {
    for (const [key, { times, first }] of Object.entries(r.wrong)) {
      const w = wrong.get(key) ?? { times: 0, games: 0, first }
      wrong.set(key, { times: w.times + times, games: w.games + 1, first: w.first })
    }
    for (const [key, s] of Object.entries(r.money)) merge(money, key.replace(/^\d+/, (n) => stageNames[Number(n)] ?? n), s)
    for (const [key, s] of Object.entries(r.buttons)) {
      const known = buttons[key]
      merge(buttons, key, s)
      const b = buttons[key]
      if (!b) continue
      b.done = (known?.done ?? 0) + (s.done ?? 0)
      b.errors ??= {}
      for (const [e, n] of Object.entries(s.errors ?? {})) b.errors[e] = (b.errors[e] ?? 0) + n
    }
    for (const [key, n] of Object.entries(r.seen)) seen[key] = (seen[key] ?? 0) + n
  }
  const lines = ({ times, total, most, least }: Sum) => `${times}x, ${dollars(total)} in all, most ${dollars(most)}, least ${dollars(least)}`
  return [
    `## Wrong`, ...[...wrong].sort((a, b) => b[1].games - a[1].games).map(([key, w]) => `- ${key} (${w.games} games, ${w.times}x) ${w.first}`),
    `## Money by part of the game`, ...Object.entries(money).map(([key, s]) => `- ${key}: ${lines(s)}`),
    `## Buttons`, ...Object.entries(buttons).map(([key, b]) => `- ${key}: ${b.done ?? 0} done; ${lines(b)}; ${Object.entries(b.errors).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([e, n]) => `${n} "${e}"`).join(' ')}`),
    `## Seen`, Object.entries(seen).sort(([a], [b]) => a.localeCompare(b)).map(([key, n]) => `${key} ${n}`).join('; '),
  ].join('\n')
}
