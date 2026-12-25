import {
  DEAL_MOST_OF_FLOAT,
  DEAL_REVIEW_DAYS,
  DEAL_SAMPLE,
  DEAL_TALK_DAYS,
  DEAL_TALKS,
  DEAL_TRUST_DAYS,
  DEAL_WORTH,
  EARLY_WORTH,
  INVITATION_DISCOUNT,
  LAST_WORD,
  LUCKY_CHANCE,
  LUCKY_LOSS,
  MAX_SKILL,
  MAX_STAKE_SHARE,
  MIN_DEAL,
  TICKS_PER_DAY,
} from '../data/config'
import type { AttentionPlan, DealKind, DealTalk, GameModifiers, GameState, StaffMember } from '../types/game'
import { hasAbility } from './abilities'
import { FIRM_ID, getAccount } from './accounts'
import { sellStake } from './actions/firm'
import { buyBlock, buyEarly, endDeal, endEarly, goOnAsShares, sellBlock } from './dealOrders'
import { getDealAttention, getDealmaker, getDealParts, getFindChance, getHaggling, getOpeningChance, getRivalChance, getTalkDays, getTalkId, isStake, SEARCHES, type Purse } from './deals'
import { decide, type Option } from './decision'
import { DEAL_OVER, ESCAPED, getSlip, priceOf } from './desk/trader'
import { canGoPublic } from './founding'
import { getDemand } from './growth'
import { reviewParts, type Candidate, type Parts } from './helping'
import { record } from './journal'
import { getMarket } from './listings'
import { rollMoment } from './moments'
import { getNature } from './person'
import { releasePositions } from './positions'
import { getInvestable } from './reserve'
import { nextUniform } from './rng'
import { getBlockOffer, getEarlyCandidates, getEarlyPrice, hasInvitation, hasRoomForMore, weighBlock, weighEarly, type Offer } from './sellers'
import { getOutlooks } from './signals'
import { getEffectiveness, isWorking } from './staffMember'
import { canDo } from './staffTasks'
import { findStake } from './stakes'
import { goPublic } from './stockMarket'
import { getFloat } from './supply'
import { quoteSell } from './trading'

/**
 * A dealmaker finds sellers, talks to them, buys or walks away, and sells again once the
 * time is over that they have promised to wait. Each of these steps can change alone.
 */

/** Why somebody got the last part of the time. */
export const DEAL_REASONS: Readonly<Record<string, string>> = { worth: 'Hopes for a better price' }

export const SEARCH_REASONS: Readonly<Record<string, string>> = { worth: 'Hopes for the next seller' }

/** Their purse, and what of it is there in cash now. */
function getMoney(state: GameState): { purse: Purse; cash: number } | null {
  const account = getAccount(state, FIRM_ID)
  const purse = account && getInvestable(state, account).purse
  return purse ? { purse, cash: Math.min(purse.free, getInvestable(state, account).forDeals) } : null
}

const roll = (state: GameState): { state: GameState; luck: number } => {
  const { rngState, value } = nextUniform(state.deals.rngState)
  return { state: { ...state, deals: { ...state.deals, rngState } }, luck: value }
}

/** Picks one of these, or nothing, and keeps the luck of the market out of it. */
function choose<T>(state: GameState, dealmaker: StaffMember, options: readonly Option<T>[]): { state: GameState; picked: T | null } {
  const { rngState, picked } = decide(state.deals.rngState, options, getEffectiveness(dealmaker) * MAX_SKILL, getNature(dealmaker))
  return { state: { ...state, deals: { ...state.deals, rngState } }, picked: picked?.choice ?? null }
}

const setTalks = (state: GameState, talks: DealTalk[]): GameState => ({ ...state, deals: { ...state.deals, talks } })

// What they have ------------------------------------------------------------------------

/** What happened to deals that the firm has. It looks at the result, so nothing else has to know that deals exist. */
function followDeals(start: GameState, dealmaker: StaffMember | undefined): GameState {
  const { byId } = getMarket(start)
  let state = start
  for (const held of start.deals.held) {
    const owner = state.staff.find(({ id }) => id === held.staffId)
    // Without the person, everything stays with the firm, and the deal is nobody's any more.
    if (!owner) state = { ...state, deals: { ...state.deals, held: state.deals.held.filter((deal) => deal !== held) } }
    else if (isStake(held)) {
      if (findStake(state, held.subjectId, FIRM_ID)) continue
      state = byId.has(held.subjectId) ? goOnAsShares(state, held, owner) : endEarly(state, held, 0)
    } else if (!state.desk.positions.some(({ traderId, assetId }) => traderId === owner.id && assetId === held.subjectId)) {
      // A takeover or a bankruptcy ended it, and the desk has settled that.
      const last = state.desk.trades.find(({ traderId, assetId, actionType }) => traderId === owner.id && assetId === held.subjectId && actionType === 'sell')
      state = endDeal(state, held, last?.profit ?? 0)
    }
  }
  if (!dealmaker) return state
  return sellWhatIsOver(bringPublic(state, dealmaker))
}

/** Knows whom to call, so that a company of which the firm owns a part gets to the stock market. */
function bringPublic(state: GameState, dealmaker: StaffMember): GameState {
  for (const held of state.deals.held) {
    if (!isStake(held)) continue
    const { subjectId, name } = held
    const { state: next, luck } = roll(state)
    state = next
    const company = state.companies[subjectId]
    if (luck >= getOpeningChance(dealmaker) || !company || !hasRoomForMore(state) || !canGoPublic(state, subjectId, company)) continue
    const listed = goPublic(state, subjectId)
    if (listed.ok) state = record(listed.state, { kind: 'dealListed', subjectId: dealmaker.id, label: `${name} is on the stock market, and you own a part of it` })
  }
  return state
}

function sellWhatIsOver(state: GameState): GameState {
  for (const position of state.desk.positions) {
    // Also what a second dealmaker has bought.
    const dealmaker = state.staff.find((member) => member.id === position.traderId && canDo(member, 'makeDeals'))
    if (!dealmaker) continue
    const held = state.deals.held.find(({ staffId, subjectId }) => staffId === dealmaker.id && subjectId === position.assetId)
    const worth = position.shares * priceOf(state, position.assetId)
    if (!held || held.untilTick <= state.tick) state = sellBlock(state, dealmaker, position, DEAL_OVER)
    else if (held.isLucky && worth < position.costBasis * (1 - LUCKY_LOSS)) state = sellBlock(state, dealmaker, position, ESCAPED)
  }
  for (const held of state.deals.held) {
    // Nobody buys a part of a company that loses money, so then they wait on.
    if (!isStake(held) || held.untilTick > state.tick) continue
    const sold = sellStake(state, held.subjectId)
    if (sold.ok) state = sold.state
  }
  return state
}

// Talks ---------------------------------------------------------------------------------

/** Whether there is still something to talk about. */
const isOpen = (state: GameState, { kind, subjectId }: DealTalk): boolean =>
  kind === 'block'
    ? getMarket(state).byId.has(subjectId)
    : Object.hasOwn(state.companies, subjectId) && !getMarket(state).byId.has(subjectId) && !findStake(state, subjectId, FIRM_ID)

function talk(state: GameState, dealmaker: StaffMember, mods: GameModifiers): GameState {
  const parts = getDealParts(state, dealmaker)
  const isHere = isWorking(dealmaker)
  for (const before of state.deals.talks) {
    const others = state.deals.talks.filter(({ id }) => id !== before.id)
    if (!isOpen(state, before)) {
      state = setTalks(state, others)
      continue
    }
    const units = isHere ? (parts[getTalkId(before.id)]?.units ?? 0) : 0
    const { state: rolled, luck } = roll(state)
    state = rolled
    if (luck < getRivalChance(units) && !(before.kind === 'early' && hasInvitation(dealmaker))) {
      state = setTalks(state, others)
      continue
    }
    // While they rest, the seller waits.
    const endsTick = isHere ? before.endsTick : before.endsTick + TICKS_PER_DAY
    const now = { ...before, endsTick, haggled: before.haggled + Math.max(0, getHaggling(dealmaker, units) - before.haggled) / DEAL_TRUST_DAYS }
    state = setTalks(state, state.deals.talks.map((other) => (other.id === now.id ? now : other)))
    if (isHere && now.endsTick <= state.tick) state = settle(setTalks(state, others), dealmaker, now, mods)
  }
  return state
}

/** Buys, or walks away. */
function settle(state: GameState, dealmaker: StaffMember, deal: DealTalk, mods: GameModifiers): GameState {
  const money = getMoney(state)
  const amount = money ? Math.min(money.purse.perDeal, money.cash) : 0
  if (amount < MIN_DEAL) return state
  if (deal.kind === 'block') {
    const def = getMarket(state).byId.get(deal.subjectId)
    if (def?.kind !== 'stock') return state
    const price = priceOf(state, def.id)
    const shares = Math.min(amount / (price * (1 - deal.discount - deal.haggled)), getFloat(def) * DEAL_MOST_OF_FLOAT)
    const option = weighBlock(true, deal, deal.haggled, getOutlooks(state, mods)(def), getSaleCosts(state, dealmaker, deal.subjectId, shares, mods))
    const { state: next, picked } = choose(state, dealmaker, [{ ...option, isKnown: true }])
    if (!picked) return next
    const { state: spoken, happens } = rollMoment(next, dealmaker.id, 'lastWord')
    const { state: rolled, luck } = roll(spoken)
    const discount = deal.discount + deal.haggled + (happens ? LAST_WORD : 0)
    return buyBlock(rolled, dealmaker, def, shares, { ...deal, discount }, hasAbility(dealmaker, 'luckyCoin') && luck < LUCKY_CHANCE)
  }
  const { state: next, picked } = choose(state, dealmaker, [{ ...weighEarly(state, dealmaker, true, deal.subjectId, deal.discount + deal.haggled), isKnown: true }])
  if (!picked) return next
  const { state: spoken, happens } = rollMoment(next, dealmaker.id, 'lastWord')
  const asked = getEarlyPrice(state, deal.subjectId)
  const discount = deal.discount + deal.haggled + (happens ? LAST_WORD : 0)
  return buyEarly(spoken, dealmaker, deal.subjectId, asked, Math.min(amount, asked * (1 - discount) * MAX_STAKE_SHARE), { ...deal, discount })
}

/** What it costs to sell so many shares later, as a share of their price. */
function getSaleCosts(state: GameState, dealmaker: StaffMember, assetId: string, shares: number, mods: GameModifiers): number {
  const def = getMarket(state).byId.get(assetId)
  const amount = shares * priceOf(state, assetId)
  return def && amount > 0 ? 1 - (quoteSell(priceOf(state, assetId), shares, mods, getFloat(def)).total - getSlip(dealmaker, amount, mods)) / amount : 0
}

// The search ----------------------------------------------------------------------------

/** What they work on already. Nobody buys the same thing twice at once. */
const getKnown = ({ deals, stakes }: GameState): Set<string> =>
  new Set([...deals.talks, ...deals.held].map(({ subjectId }) => subjectId).concat(stakes.map(({ companyId }) => companyId)))

/** Some of them, picked by chance. */
function pickSome<T>(state: GameState, from: readonly T[]): { state: GameState; some: T[] } {
  const left = [...from]
  const some: T[] = []
  while (some.length < DEAL_SAMPLE && left.length > 0) {
    const { state: next, luck } = roll(state)
    state = next
    some.push(...left.splice(Math.floor(luck * left.length), 1))
  }
  return { state, some }
}

/** What they could start to talk about: the real worth of each, with what they usually get out of a seller. */
const SEARCH: Readonly<Record<DealKind, (state: GameState, dealmaker: StaffMember, mods: GameModifiers) => { state: GameState; options: Option<Offer>[] }>> = {
  block: (state, dealmaker, mods) => {
    const known = getKnown(state)
    const { state: next, some } = pickSome(state, getMarket(state).stocks.filter(({ id }) => !known.has(id)))
    const getOutlook = getOutlooks(state, mods)
    const costs = 1 - quoteSell(1, 1, mods).total + getSlip(dealmaker, 1, mods)
    return {
      state: next,
      options: some.map((def) => {
        const offer = getBlockOffer(state, def)
        return weighBlock(offer, offer, getHaggling(dealmaker, 1), getOutlook(def), costs)
      }),
    }
  },
  early: (state, dealmaker) => {
    const known = getKnown(state)
    const { state: next, some } = pickSome(state, getEarlyCandidates(state).filter((id) => !known.has(id)))
    const readDemand = getDemand(state)
    const discount = hasInvitation(dealmaker) ? INVITATION_DISCOUNT : 0
    return {
      state: next,
      options: some.map((id) => {
        const offer: Offer = { kind: 'early', subjectId: id, name: state.companies[id]?.name ?? id, sellerId: 'founder', discount }
        return weighEarly(state, dealmaker, offer, id, discount + getHaggling(dealmaker, 1), readDemand)
      }),
    }
  },
}

/** Whether there is money left for one more deal, next to all that they talk about. */
function canStart(state: GameState): boolean {
  const money = getMoney(state)
  if (!money || state.deals.talks.length >= DEAL_TALKS) return false
  const { perDeal } = money.purse
  // What comes back by the end of the talks counts as well.
  const until = state.tick + DEAL_TALK_DAYS * TICKS_PER_DAY
  const back = state.deals.held.reduce((sum, held) => (!isStake(held) && held.untilTick <= until ? sum + held.paid : sum), 0)
  return perDeal >= MIN_DEAL && money.cash + back - state.deals.talks.length * perDeal >= perDeal / 2
}

function look(state: GameState, dealmaker: StaffMember, mods: GameModifiers): GameState {
  const parts = getDealParts(state, dealmaker)
  for (const kind of Object.keys(SEARCHES) as DealKind[]) {
    if (!canStart(state)) return state
    const { state: rolled, luck } = roll(state)
    state = rolled
    if (luck >= getFindChance(dealmaker, kind, parts[SEARCHES[kind]]?.units ?? 0)) continue
    const { state: next, options } = SEARCH[kind](state, dealmaker, mods)
    const { state: decided, picked } = choose(next, dealmaker, options)
    state = decided
    if (!picked) continue
    const { deals } = state
    const started: DealTalk = { ...picked, id: deals.nextId, haggled: 0, foundTick: state.tick, endsTick: state.tick + getTalkDays(dealmaker) * TICKS_PER_DAY }
    state = { ...state, deals: { ...deals, nextId: deals.nextId + 1, talks: [...deals.talks, started] } }
  }
  return state
}

// Their time ----------------------------------------------------------------------------

/** What one more part of their time brings: a seller found sooner, or a better price from one they talk to. */
function review(state: GameState, dealmaker: StaffMember, before: AttentionPlan | undefined): GameState {
  const { talks } = state.deals
  const perDeal = Math.max(1, getMoney(state)?.purse.perDeal ?? 0)
  const isFree = canStart(state)
  const worth: Readonly<Record<DealKind, number>> = { block: DEAL_WORTH, early: EARLY_WORTH }
  const getCandidates = (parts: Parts, known: string | null): Candidate[] => {
    const units = (id: string) => parts[id]?.units ?? 0
    return [
      ...(Object.keys(SEARCHES) as DealKind[]).map((kind): Candidate => {
        const helped = units(SEARCHES[kind])
        const chance = 1 - (1 - getFindChance(dealmaker, kind, 1)) ** DEAL_REVIEW_DAYS
        return { id: SEARCHES[kind], value: isFree ? (perDeal * worth[kind] * chance) / (1 + helped) : 0, quality: 0, helped, isKnown: true, leans: {} }
      }),
      ...talks.map(({ id }): Candidate => {
        const helped = units(getTalkId(id))
        const value = perDeal * (getHaggling(dealmaker, helped + 1) - getHaggling(dealmaker, helped)) * (DEAL_REVIEW_DAYS / getTalkDays(dealmaker))
        return { id: getTalkId(id), value, quality: 0, helped, isKnown: known === getTalkId(id), leans: {} }
      }),
    ]
  }
  const here = new Set<string>([...Object.values(SEARCHES), ...talks.map(({ id }) => getTalkId(id))])
  const { rngState, parts } = reviewParts(
    state.attention.rngState,
    Object.fromEntries(Object.entries(before?.parts ?? {}).filter(([id]) => here.has(id))),
    getDealAttention(dealmaker),
    state.tick,
    getCandidates,
    getEffectiveness(dealmaker) * MAX_SKILL,
    getNature(dealmaker),
  )
  const plan: AttentionPlan = { nextTick: state.tick + DEAL_REVIEW_DAYS * TICKS_PER_DAY, parts, together: before?.together ?? {} }
  return { ...state, attention: { rngState, people: { ...state.attention.people, [dealmaker.id]: plan } } }
}

/** Once per market day. */
export function runDeals(state: GameState, _dt: number, mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const dealmaker = getDealmaker(state)
  let next = followDeals(state, dealmaker)
  if (!dealmaker) {
    const { held, talks } = next.deals
    if (held.length + talks.length === 0) return next
    // Switched off: the traders look after the shares, and stakes stay where they are.
    next = held.reduce((after, { staffId }) => releasePositions(after, staffId), next)
    return { ...next, deals: { ...next.deals, held: [], talks: [] } }
  }
  next = talk(next, dealmaker, mods)
  if (!isWorking(dealmaker)) return next
  next = look(next, dealmaker, mods)
  const plan = next.attention.people[dealmaker.id]
  // Somebody new to talk to is a reason to think about their time at once.
  const isNew = next.deals.talks.some(({ foundTick }) => foundTick === next.tick)
  return !isNew && (plan?.nextTick ?? 0) > next.tick ? next : review(next, dealmaker, plan)
}
