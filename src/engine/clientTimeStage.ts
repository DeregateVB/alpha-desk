import {
  ANGRY_CLIENT,
  CLIENT_GAIN_SPREAD,
  CLIENT_OFFERS,
  CLIENT_REVIEW_DAYS,
  CLIENT_TRUST_DAYS,
  MAX_SKILL,
  MEET_PULL,
  MEET_WORTH,
  TICKS_PER_DAY,
  TICKS_PER_YEAR,
} from '../data/config'
import { CLIENT_TYPES_BY_ID } from '../data/clients'
import { CLIENT_GAIN } from '../data/skillCurves'
import type { AttentionPlan, ClientJob, ClientOffer, ClientTerms, GameState, StaffMember } from '../types/game'
import { FIRM_ID, getClientAccountId, getEmployer } from './accounts'
import { acceptClient } from './actions/firm'
import { canServe, getClientAssignment, getStanding, getTerms, hasClients } from './clients'
import { getClientAttention, getClientManager, getClientParts, getDeal, getMeetSpeed, getPatience, MEETING } from './clientTime'
import { decide, readCurve } from './decision'
import { getTraderBudget } from './desk'
import { getHandledMoney } from './handledMoney'
import { reviewParts, type Candidate, type Parts } from './helping'
import { getNature } from './person'
import { getEffectiveness, isWorking } from './staffMember'

/**
 * How a client manager decides. Whom to send where: what the client should pay, less what
 * the trader would have made for the firm meanwhile. Whom to look after: whoever is close to
 * getting what they asked for, or new people. Skill decides how well they see all this.
 */

/** Why somebody got the last part of the time. */
export const CLIENT_REASONS: Readonly<Record<string, string>> = {
  worth: 'A little patience could decide it',
  bigClients: 'Wants to keep the big ones happy',
}

export const MEET_REASONS: Readonly<Record<string, string>> = {
  worth: 'Hopes for the next client',
  bigClients: 'The more people, the better',
}

/** What a year of this trader's work should bring, as a share of the money that they invest. */
const getYearlyGain = (trader: StaffMember): number => readCurve(CLIENT_GAIN, getEffectiveness(trader) * MAX_SKILL)

/** How likely a client is happy at the end, if the money gains `expected` in `years`, give or take. */
export function getChance(terms: ClientTerms, expected: number, years: number, invested: number): number {
  const spread = CLIENT_GAIN_SPREAD * Math.sqrt(Math.max(years, 0.01)) * Math.max(invested, 0.05)
  return 1 / (1 + Math.exp(((terms.minGain ?? 0) - expected) / (spread * 0.55)))
}

/** What a client should bring, less what the trader would make at their own desk meanwhile. Per year. */
export function getMatch(state: GameState, manager: StaffMember, offer: ClientOffer, trader: StaffMember): { value: number; pay: number; chance: number } {
  const type = CLIENT_TYPES_BY_ID.get(offer.typeId)
  if (!type) return { value: 0, pay: 0, chance: 0 }
  const accountId = getClientAccountId(offer.id)
  const onJob: StaffMember = { ...trader, accountId, assignment: getClientAssignment(offer) }
  const years = (type.days * TICKS_PER_DAY) / TICKS_PER_YEAR
  const invested = Math.min(1, getHandledMoney(onJob, accountId) / offer.money)
  const expected = getYearlyGain(onJob) * years * invested
  const terms = getTerms({ ...offer, patience: getPatience(manager, 1) })
  const pay = getDeal(manager) * offer.money * (type.fee + type.gainShare * Math.max(expected, terms.minGain ?? 0))
  const atHome = getYearlyGain(trader) * getTraderBudget(state, trader).limit
  const chance = getChance(terms, expected, years, invested)
  // A client who leaves angry keeps the next ones away.
  const worth = (chance - ANGRY_CLIENT * (1 - chance)) * pay
  return { value: worth / years - atHome, pay: pay / years, chance }
}

/** They see a client in the same light each day, so a bad idea does not come up again and again until it is taken. */
const getOpinionSeed = ({ seed }: Pick<GameState, 'seed'>, { id }: ClientOffer): number => (seed ^ Math.imul(id, 0x9e3779b1)) >>> 0

/** Sends traders whom the player has ticked to clients who wait, the best paid first. */
function sendTraders(state: GameState, manager: StaffMember): GameState {
  let next = state
  const offers = [...state.clients.offers].sort((a, b) => b.money - a.money)
  for (const offer of offers) {
    const traders = next.staff.filter((member) => member.mandate.serves && canServe(member) && isWorking(member))
    if (traders.length === 0) break
    const matches = traders.map((trader) => ({ trader, ...getMatch(next, manager, offer, trader) }))
    const scale = Math.max(...matches.map(({ pay }) => pay))
    const { picked } = decide(
      getOpinionSeed(next, offer),
      matches.map(({ trader, value }) => ({ choice: trader.id, value, scale })),
      getEffectiveness(manager) * MAX_SKILL,
    )
    const sent = picked && acceptClient(next, offer.id, picked.choice, manager.id)
    if (sent?.ok) next = sent.state
  }
  return next
}

/**
 * Turns away the least promising client when the waiting room is full, so that somebody else
 * can come. Never one whom a trader with a tick could still make happy, busy ones included,
 * and nobody at all while the player has not ticked anyone.
 */
function makeRoom(state: GameState, manager: StaffMember): GameState {
  const { offers } = state.clients
  const traders = state.staff.filter((member) => member.mandate.serves && getEmployer(member.accountId) === FIRM_ID)
  if (offers.length < CLIENT_OFFERS || traders.length === 0) return state
  const worth = offers.map((offer) =>
    Math.max(...traders.map((trader) => getMatch(state, manager, offer, { ...trader, accountId: FIRM_ID }).value)),
  )
  const least = Math.min(...worth)
  if (least > 0) return state
  return { ...state, clients: { ...state.clients, offers: offers.filter((_, i) => i !== worth.indexOf(least)) } }
}

/** What a job pays more with a little more patience, for one more part of time. */
function getCareValue(state: GameState, manager: StaffMember, job: ClientJob, units: number): number {
  const type = CLIENT_TYPES_BY_ID.get(job.typeId)
  const trader = state.staff.find(({ id }) => id === job.staffId)
  if (!type || !trader) return 0
  const { gain } = getStanding(state, job)
  const years = Math.max(0, job.endsTick - state.tick) / TICKS_PER_YEAR
  const invested = Math.min(1, getHandledMoney(trader, job.accountId) / job.money)
  const expected = gain + getYearlyGain(trader) * years * invested
  const pay = (job.deal ?? 1) * job.money * (type.fee + type.gainShare * Math.max(0, expected))
  const chance = (parts: number) => getChance(getTerms({ ...job, patience: getPatience(manager, parts) }), expected, years, invested)
  return pay * (chance(units + 1) - chance(units))
}

function review(state: GameState, manager: StaffMember, before: AttentionPlan | undefined): GameState {
  const { jobs, offers } = state.clients
  const usualPay = jobs.reduce((sum, { money }) => sum + money, 0) / Math.max(1, jobs.length)
  const getCandidates = (parts: Parts, known: string | null): Candidate[] => {
    const units = (id: string) => parts[id]?.units ?? 0
    const met = units(MEETING)
    // Three people in the waiting room are enough.
    const isFull = offers.length >= CLIENT_OFFERS
    const meet = isFull ? 0 : MEET_WORTH * Math.max(1, usualPay) * (getMeetSpeed(manager, met + 1) / getMeetSpeed(manager, met) - 1)
    return [
      ...jobs.map((job) => ({
        id: job.accountId,
        value: getCareValue(state, manager, job, units(job.accountId)),
        quality: job.money,
        helped: units(job.accountId),
        isKnown: known === job.accountId,
        leans: { bigClients: MEET_PULL / (1 + units(job.accountId)) },
      })),
      {
        id: MEETING,
        value: meet,
        quality: 0,
        helped: met,
        // Nobody forgets that there are people outside.
        isKnown: true,
        leans: { bigClients: isFull ? 0 : -MEET_PULL / (1 + met) },
      },
    ]
  }
  const here = new Set([MEETING, ...jobs.map(({ accountId }) => accountId)])
  const { rngState, parts } = reviewParts(
    state.attention.rngState,
    Object.fromEntries(Object.entries(before?.parts ?? {}).filter(([id]) => here.has(id))),
    getClientAttention(manager),
    state.tick,
    getCandidates,
    getEffectiveness(manager) * MAX_SKILL,
    getNature(manager),
  )
  const plan: AttentionPlan = {
    nextTick: state.tick + CLIENT_REVIEW_DAYS * TICKS_PER_DAY,
    parts,
    together: before?.together ?? {},
  }
  return { ...state, attention: { rngState, people: { ...state.attention.people, [manager.id]: plan } } }
}

/** Trust grows and fades slowly, so what counts at the end is how well somebody was looked after all along. */
function growTrust(state: GameState, manager: StaffMember | undefined): GameState {
  const parts = manager && getClientParts(state, manager)
  const jobs = state.clients.jobs.map((job) => {
    const before = job.patience ?? 0
    const goal = manager ? getPatience(manager, parts?.[job.accountId]?.units ?? 0) : 0
    return before === goal ? job : { ...job, patience: before + (goal - before) / CLIENT_TRUST_DAYS }
  })
  return jobs.some((job, i) => job !== state.clients.jobs[i]) ? { ...state, clients: { ...state.clients, jobs } } : state
}

/** Once per market day: clients trust the firm a little more or less, and the manager looks at everything if it is due. */
export function planClientTime(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0 || !hasClients(state)) return state
  const manager = getClientManager(state)
  const next = growTrust(state, manager)
  const plan = manager && state.attention.people[manager.id]
  if (!manager || (plan?.nextTick ?? 0) > state.tick) return next
  return review(makeRoom(sendTraders(next, manager), manager), manager, plan)
}
