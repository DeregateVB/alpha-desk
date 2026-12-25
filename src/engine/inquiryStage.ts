import {
  BOSS_GUESS_SCALE,
  BOSS_NEW_DAYS,
  INQUIRY_CEO,
  INQUIRY_CHOICES,
  INQUIRY_DAYS,
  INQUIRY_IDLE_DAYS,
  INQUIRY_OLD_BOSS,
  INQUIRY_UNFOLLOWED,
  MAX_SKILL,
  MIN_SKILL,
  TICKS_PER_DAY,
  VERDICT_FRESH_DAYS,
  VERDICTS_MOST,
  VERDICTS_PER_DAY,
} from '../data/config'
import { BOSS_POSTS, CEO_POST } from '../data/bosses'
import type { BossGuess, GameModifiers, GameState, Inquiry, InquiryReason, StaffMember, StockDefinition, Verdict } from '../types/game'
import { getDigging } from './advice'
import { getStockCompany } from './company'
import { decide, judge } from './decision'
import { getBosses, getKnown, getSureness, weighVerdict } from './inquiries'
import { getMarket } from './listings'
import { getNature } from './person'
import { getScoutSkill } from './scouting'
import { covers, getOutput, isWorking } from './staffMember'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'
import { getInterest, getSizeLeans, likesSizes } from './tastes'
import { getWatchlist } from './watchlist'

/**
 * How analysts find out who runs a company well. In the time that they keep for work of their
 * own, they look into one company after the other. New people come first, because nobody has seen
 * their results yet, and so do companies that the traders follow. Traders have no time for it.
 */

interface Lead {
  def: StockDefinition
  reason: InquiryReason
  value: number
}

/** What there is to find out about each stock, for somebody whose colleagues know some of it. */
function getLeads(state: GameState, analyst: StaffMember): Lead[] {
  const colleagues = state.staff.filter(({ accountId }) => accountId === analyst.accountId)
  const ids = new Set(colleagues.map(({ id }) => id))
  const taken = new Set(Object.entries(state.inquiries.work).flatMap(([id, { assetId }]) => (id !== analyst.id && ids.has(id) ? [assetId] : [])))
  const verdicts = state.inquiries.verdicts.filter(({ analystId }) => ids.has(analystId))
  const followed = new Set(colleagues.filter((member) => canDo(member, 'trade')).flatMap((trader) => getWatchlist(state, trader).map(({ id }) => id)))
  for (const { traderId, assetId } of state.desk.positions) if (ids.has(traderId)) followed.add(assetId)

  return getMarket(state).stocks.flatMap((def): Lead[] => {
    if (!covers(analyst.assignment, def) || taken.has(def.id)) return []
    const company = getStockCompany(state, def)
    if (!company.bosses) return []
    const known = new Set(verdicts.filter(({ assetId }) => assetId === def.id).flatMap((verdict) => getKnown(verdict, company).map(([postId]) => postId)))
    const leads = getBosses(company.bosses).flatMap(([postId, { sinceTick }]) => {
      if (known.has(postId)) return []
      const news = Math.exp(-(state.tick - sinceTick) / TICKS_PER_DAY / BOSS_NEW_DAYS)
      const part = postId === CEO_POST ? INQUIRY_CEO : (1 - INQUIRY_CEO) / BOSS_POSTS.length
      return [{ postId, isNew: news > 0.5, value: part * (INQUIRY_OLD_BOSS + (1 - INQUIRY_OLD_BOSS) * news) }]
    })
    if (leads.length === 0) return []
    const isFollowed = followed.has(def.id)
    const news = leads.filter(({ isNew }) => isNew)
    const reason = news.some(({ postId }) => postId === CEO_POST) ? 'newCeo' : news.length > 0 ? 'newTeam' : isFollowed ? 'followed' : 'unknown'
    return [{ def, reason, value: leads.reduce((sum, { value }) => sum + value, 0) * (isFollowed ? 1 : INQUIRY_UNFOLLOWED) }]
  })
}

/** Null if there is nothing to find out. */
function chooseInquiry(state: GameState, rngState: number, analyst: StaffMember): { rngState: number; work: Inquiry | null } {
  const nature = getNature(analyst)
  const hasTaste = likesSizes(nature)
  const leads = getLeads(state, analyst)
    .map((lead) => ({ ...lead, interest: hasTaste ? lead.value * getInterest(state, nature, lead.def) : lead.value }))
    .sort((a, b) => b.interest - a.interest)
    .slice(0, INQUIRY_CHOICES)
  const options = leads.map((lead) => ({ choice: lead, value: lead.value, scale: leads[0]?.value ?? 1, ...(hasTaste && { leans: getSizeLeans(state, lead.def) }) }))
  const choice = decide(rngState, options, getScoutSkill(analyst), nature)
  const lead = choice.picked?.choice
  return { rngState: choice.rngState, work: lead ? { assetId: lead.def.id, reason: lead.reason, done: 0 } : null }
}

function finish(state: GameState, rngState: number, analyst: StaffMember, def: StockDefinition): { rngState: number; verdict: Verdict | null } {
  const { bosses } = getStockCompany(state, def)
  if (!bosses) return { rngState, verdict: null }
  const guesses: Record<string, BossGuess> = {}
  for (const [postId, { id, skill }] of getBosses(bosses)) {
    const guess = judge(rngState, skill, BOSS_GUESS_SCALE, getScoutSkill(analyst))
    rngState = guess.rngState
    guesses[postId] = { bossId: id, skill: Math.round(Math.min(MAX_SKILL, Math.max(MIN_SKILL, guess.estimate))) }
  }
  const verdict = { assetId: def.id, analystId: analyst.id, tick: state.tick, guesses, sure: getSureness(analyst) }
  return { rngState, verdict: weighVerdict(state, def, verdict) }
}

/** Drops what is of no use any more, and works some of the rest out again. */
function refresh(state: GameState, analysts: ReadonlySet<string>): Verdict[] {
  const { byId } = getMarket(state)
  const counts = new Map<string, number>()
  const kept = state.inquiries.verdicts.flatMap((verdict) => {
    const def = byId.get(verdict.assetId)
    const count = counts.get(verdict.analystId) ?? 0
    if (def?.kind !== 'stock' || !analysts.has(verdict.analystId) || count >= VERDICTS_MOST) return []
    if (getKnown(verdict, getStockCompany(state, def)).length === 0) return []
    counts.set(verdict.analystId, count + 1)
    return [{ def, verdict }]
  })
  const due = new Set(
    kept
      .map(({ verdict }) => verdict)
      .filter(({ movesTick }) => state.tick - movesTick >= VERDICT_FRESH_DAYS * TICKS_PER_DAY)
      .sort((a, b) => a.movesTick - b.movesTick)
      .slice(0, VERDICTS_PER_DAY),
  )
  return kept.map(({ def, verdict }) => (due.has(verdict) ? weighVerdict(state, def, verdict) : verdict))
}

/** Whoever may look into companies. */
export const canInquire = (member: StaffMember): boolean => canDo(member, 'inquire')

/** Once per market day. */
export function runInquiries(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0 || !isFeatureOn('bosses')) return state
  const analysts = state.staff.filter(canInquire)
  if (analysts.length === 0 && state.inquiries.verdicts.length === 0) return state
  const ids = new Set(analysts.map(({ id }) => id))
  let { rngState } = state.inquiries
  let verdicts = refresh(state, ids)
  const work: Record<string, Inquiry> = Object.fromEntries(Object.entries(state.inquiries.work).filter(([id]) => ids.has(id)))
  const { byId } = getMarket(state)
  for (const analyst of analysts.filter(isWorking)) {
    const now: GameState = { ...state, inquiries: { rngState, work, verdicts } }
    const own = work[analyst.id]
    const def = own && byId.get(own.assetId)
    if (own && def?.kind === 'stock' && covers(analyst.assignment, def)) {
      const done = own.done + (getDigging(state, analyst) * getOutput(analyst)) / INQUIRY_DAYS
      work[analyst.id] = { ...own, done }
      if (done < 1) continue
      const result = finish(now, rngState, analyst, def)
      rngState = result.rngState
      if (result.verdict) verdicts = [result.verdict, ...verdicts.filter(({ assetId, analystId }) => assetId !== def.id || analystId !== analyst.id)]
      delete work[analyst.id]
    } else {
      delete work[analyst.id]
      if ((state.tick / TICKS_PER_DAY) % INQUIRY_IDLE_DAYS !== 0) continue
      const next = chooseInquiry(now, rngState, analyst)
      rngState = next.rngState
      if (next.work) work[analyst.id] = next.work
    }
  }
  return { ...state, inquiries: { rngState, work, verdicts } }
}
