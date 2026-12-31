import { CLIENT_TYPES_BY_ID } from '../../data/clients'
import { getOfferedMandates } from '../mandates'
import {
  CLIENT_DISAPPOINTED_DAYS,
  CLIENT_RESULTS_KEPT,
  MAX_COMPANY_NAME_LENGTH,
  MIN_STAKE,
  RIGHT_TONE_PAY,
  TICK_DT,
  TICKS_PER_DAY,
} from '../../data/config'
import { PROMISES_BY_ID, USUAL_PROMISE } from '../../data/regulars'
import type { AccountId, ClientJob, ClientResult, CompanyId, GameState, StaffAssignment, StaffMember, Stake, StakeKeeper } from '../../types/game'
import { hasAbility } from '../abilities'
import { createAccount, FIRM_ID, FUND_ID, getAccount, getClientAccountId, setAccount } from '../accounts'
import { getClientManager, getDeal, thankManager } from '../clientTime'
import { canServe, findJobOf, getClientAssignment, getPay, getStanding, isOver, isThankful } from '../clients'
import { isStake } from '../deals'
import { endEarly } from '../dealOrders'
import { createFund, getBenchmarkPrice, getFundOffer, payFees } from '../fund'
import { record } from '../journal'
import { rollMoment } from '../moments'
import { getSalary } from '../person'
import { getTalk, remember } from '../regulars'
import { noteResult } from '../staffReports'
import { getMarket } from '../listings'
import { releasePositions } from '../positions'
import { getMaxStake } from '../scouting'
import { isValidAssignment } from '../staffMember'
import { canDo } from '../staffTasks'
import { findStake, getStakeSaleValue } from '../stakes'
import { isFeatureOn } from '../switches'
import type { ActionResult } from './shared'
import { fail, isValidQuantity, OFF, ok, payFromFirm, updateStaff } from './shared'
import { sellAsset } from './trades'

/** The trading firm: hidden gems, the hedge fund and clients. */

/** Buys a part of an unknown company that an analyst found. `keeper` is the trader who decided it. */
export function investInFind(state: GameState, findId: number, amount: number, keeper?: StakeKeeper): ActionResult {
  if (!isFeatureOn('hiddenGems')) return fail(OFF)
  const { scouting, accounts } = state
  const find = scouting.finds.find(({ id }) => id === findId)
  const company = find && state.companies[find.companyId]
  if (!find || !company) return fail('The owners no longer wait for an answer.')
  if (findStake(state, find.companyId, FIRM_ID)) return fail(`You already own a part of ${company.name}.`)
  if (!isValidQuantity(amount) || amount < MIN_STAKE) {
    return fail(`The owners want at least $${MIN_STAKE}.`)
  }
  if (amount > accounts.firm.cash) return fail('Not enough cash.')
  if (amount > getMaxStake(state, find)) return fail('That is too much for one unknown company.')

  const stake: Stake = {
    companyId: find.companyId,
    name: company.name,
    accountId: FIRM_ID,
    share: amount / find.asked,
    paid: amount,
    boughtTick: state.tick,
    foundBy: find.analystName,
    history: [],
    ...(keeper && { keeper }),
  }
  const paid = setAccount(state, { ...accounts.firm, cash: accounts.firm.cash - amount })
  return ok({
    ...paid,
    stakes: [...state.stakes, stake],
    scouting: { ...scouting, finds: scouting.finds.filter(({ id }) => id !== findId) },
  })
}

/** Sells a whole stake to other investors. */
export function sellStake(
  state: GameState,
  companyId: CompanyId,
  accountId: AccountId = FIRM_ID,
): ActionResult {
  const stake = findStake(state, companyId, accountId)
  const account = getAccount(state, accountId)
  if (!stake || !account) return fail('You own no part of this company.')
  const received = getStakeSaleValue(state, stake)
  if (received <= 0) return fail(`Nobody wants a part of ${stake.name} while it loses money.`)
  const sold = setAccount(state, {
    ...account,
    cash: account.cash + received,
    stats: { ...account.stats, realizedPnl: account.stats.realizedPnl + received - stake.paid },
  })
  const next = { ...sold, stakes: state.stakes.filter((other) => other !== stake) }
  const deal = accountId === FIRM_ID && next.deals.held.find((held) => isStake(held) && held.subjectId === companyId)
  return ok(deal ? endEarly(next, deal, received) : next)
}

/** Opens the player's hedge fund. Investors bring its money, and the firm pays for the licence. */
export function openFund(state: GameState, name: string): ActionResult {
  if (!isFeatureOn('hedgeFund')) return fail(OFF)
  if (state.fund) return fail('You already run a fund.')
  const { isTrusted, money, licence } = getFundOffer(state)
  if (!isTrusted) return fail('Your firm is too small. Investors want to see more success first.')
  const cleanName = name.trim().slice(0, MAX_COMPANY_NAME_LENGTH)
  if (!cleanName) return fail('Give your fund a name.')
  const paid = payFromFirm(state, licence, 'Not enough cash for the licence.')
  if (!paid.ok) return paid
  const account = createAccount(FUND_ID, cleanName, money)
  const next = { ...setAccount(paid.state, account), fund: createFund(state, money) }
  return ok(record(next, { kind: 'fundOpened', subjectId: FUND_ID, label: cleanName }))
}

/**
 * Sells everything and gives investors what is left after fees. The team goes back to
 * the firm. Also how a fund ends that investors have left.
 */
export function closeFund(state: GameState): ActionResult {
  const name = getAccount(state, FUND_ID)?.name
  if (!state.fund || name === undefined) return fail('You do not run a fund.')
  const team = state.staff.filter((member) => member.accountId === FUND_ID)
  const sold = sellUnmanaged(team.reduce((next, { id }) => releasePositions(next, id), state), FUND_ID)
  const paid = payFees(sold)
  const accounts = { ...paid.accounts }
  delete accounts[FUND_ID]
  const next: GameState = {
    ...paid,
    accounts,
    fund: null,
    staff: paid.staff.map((m) => (m.accountId === FUND_ID ? { ...m, accountId: FIRM_ID } : m)),
  }
  return ok(record(next, { kind: 'fundClosed', subjectId: FUND_ID, label: `${name} has closed` }))
}

/** Sells all shares of an account that no trader looks after. */
export function sellUnmanaged(state: GameState, accountId: AccountId): GameState {
  return Object.keys(getAccount(state, accountId)?.holdings ?? {}).reduce((next, assetId) => {
    const sold = sellAsset(next, assetId, 'max', accountId)
    return sold.ok ? sold.state : next
  }, state)
}

export const ON_LOAN = 'This trader works for a client until the job is done.'

/**
 * Lends a trader of the firm to a client. The client's money gets an account of its own,
 * and the trader works with all of it. Their trades for the firm wait until they are back.
 */
/** `promise` is what the client may expect. `pickedBy` is the client manager, if it was not the player who chose. */
export function acceptClient(state: GameState, offerId: number, staffId: string, promise = USUAL_PROMISE, pickedBy?: string): ActionResult {
  if (!isFeatureOn('clients')) return fail(OFF)
  const { clients } = state
  const offer = clients.offers.find(({ id }) => id === offerId)
  const type = offer && CLIENT_TYPES_BY_ID.get(offer.typeId)
  if (!offer || !type) return fail('This client no longer waits for an answer.')
  const member = state.staff.find(({ id }) => id === staffId)
  if (!member || !canServe(member)) return fail('Send one of the traders of your firm.')
  if (!PROMISES_BY_ID.has(promise)) return fail('Nobody can promise that.')
  const { id, name, money, sector, typeId, ask, rate, knownId, friendOf } = offer
  const accountId = getClientAccountId(id)
  const account = createAccount(accountId, `Client ${name}`, money)
  const manager = getClientManager(state)
  const moment = manager ? rollMoment(state, manager.id, 'rightTone') : { state, happens: false }
  const deal = (manager ? getDeal(manager) : 1) + (moment.happens ? RIGHT_TONE_PAY : 0)
  const job: ClientJob = {
    id,
    accountId,
    typeId,
    name,
    money,
    sector,
    ...(ask !== undefined && { ask }),
    ...(rate !== undefined && { rate }),
    ...(knownId !== undefined && { knownId }),
    ...(friendOf !== undefined && { friendOf }),
    ...(promise !== USUAL_PROMISE && { promise }),
    staffId,
    startTick: state.tick,
    endsTick: state.tick + type.days * TICKS_PER_DAY,
    marketPrice: getBenchmarkPrice(state),
    before: { assignment: member.assignment, mandate: member.mandate },
    deal,
    ...(manager && { managerId: manager.id }),
    ...(pickedBy !== undefined && { isTheirPick: true as const }),
  }
  const next: GameState = {
    ...setAccount(moment.state, account),
    clients: {
      ...clients,
      offers: clients.offers.filter((o) => o !== offer),
      jobs: [...clients.jobs, job],
    },
  }
  return updateStaff(next, staffId, (m) => ({
    ...m,
    accountId,
    assignment: getClientAssignment(offer),
    // The rest of the money stays safe, unless the trader thinks that nothing is too much.
    mandate: { breakAt: m.mandate.breakAt, serves: m.mandate.serves, budgetShare: 1, ...(hasAbility(m, 'overreaches') && { stretch: true }) },
  }))
}

/**
 * Sells everything and gives the client their money back, less what they pay. The stage
 * calls it when a job is over. A player who calls the trader back early gets nothing.
 */
export function endClientJob(state: GameState, jobId: number): ActionResult {
  const job = state.clients.jobs.find(({ id }) => id === jobId)
  if (!job) return fail('This job is over already.')
  return ok(finishJob(state, job, isOver(state, job) ? 1 : 0))
}

/** What the job brought goes on the report card of the client manager. */
function noteClient(state: GameState, job: ClientJob, trader: StaffMember | undefined, pay: number): GameState {
  if (job.managerId === undefined) return state
  // Whoever only bargained brought what was added. Whoever also picked the trader pays for their time.
  const minutes = ((state.tick - job.startTick) * TICK_DT) / 60
  const money = job.isTheirPick ? pay - (trader ? getSalary(trader) * minutes : 0) : pay * (1 - 1 / (job.deal ?? 1))
  return noteResult(state, job.managerId, pay > 0, money)
}

/** Whether the client manager may send this trader to clients. It also counts for the time after a job. */
export function setServes(state: GameState, staffId: string, serves: boolean): ActionResult {
  if (!isFeatureOn('clientManagers')) return fail(OFF)
  const member = state.staff.find(({ id }) => id === staffId)
  if (!member || (!canServe(member) && !findJobOf(state, staffId))) return fail('Only traders of your firm work for clients.')
  const jobs = state.clients.jobs.map((job) =>
    job.staffId === staffId ? { ...job, before: { ...job.before, mandate: { ...job.before.mandate, serves } } } : job,
  )
  return updateStaff({ ...state, clients: { ...state.clients, jobs } }, staffId, (m) => ({ ...m, mandate: { ...m.mandate, serves } }))
}

/** The part of the firm's money that the dealmaker may have in deals. */
export function setDealShare(state: GameState, staffId: string, share: number): ActionResult {
  if (!isFeatureOn('dealmakers')) return fail(OFF)
  if (!Number.isFinite(share) || share < 0 || share > 1) return fail('Pick between 0% and 100%.')
  const member = state.staff.find(({ id }) => id === staffId)
  if (!member || !canDo(member, 'makeDeals')) return fail('Only a dealmaker has money for deals.')
  return updateStaff(state, staffId, (m) => ({ ...m, mandate: { ...m.mandate, dealShare: share } }))
}

/** `payShare` 0 = the client pays nothing, whatever the result. */
export function finishJob(state: GameState, job: ClientJob, payShare: 0 | 1): GameState {
  const positions = state.desk.positions.filter(({ accountId }) => accountId !== job.accountId)
  const sold = sellUnmanaged({ ...state, desk: { ...state.desk, positions } }, job.accountId)
  const standing = getStanding(sold, job)
  const cash = Math.max(0, getAccount(sold, job.accountId)?.cash ?? 0)
  const pay = Math.min(cash, payShare * getPay(job, standing))
  const accounts = { ...sold.accounts }
  delete accounts[job.accountId]
  accounts.firm = { ...accounts.firm, cash: accounts.firm.cash + pay }
  const member = state.staff.find(({ id }) => id === job.staffId)
  // Their stock may have left the market meanwhile.
  const assignment: StaffAssignment = isValidAssignment(job.before.assignment, getMarket(sold))
    ? job.before.assignment
    : { scope: 'macro' }
  const isHappy = pay > 0
  const isThanked = !isHappy && payShare > 0 && isThankful(job, standing)
  const isFriend = isHappy || isThanked
  const { clients } = sold
  const wait = isFriend ? 0 : CLIENT_DISAPPOINTED_DAYS * getTalk(state, job) * TICKS_PER_DAY
  const result: ClientResult = {
    tick: state.tick,
    name: job.name,
    staffName: member?.name ?? '',
    money: job.money,
    gain: standing.gain,
    pay,
    ...(isThanked && { isThanked }),
  }
  const next: GameState = {
    ...sold,
    accounts,
    staff: sold.staff.map((m) =>
      m.id === job.staffId ? { ...m, accountId: FIRM_ID, ...job.before, assignment } : m,
    ),
    clients: {
      ...clients,
      jobs: clients.jobs.filter(({ id }) => id !== job.id),
      nextArrivalTick: Math.max(clients.nextArrivalTick, state.tick) + wait,
      served: clients.served + (isFriend ? 1 : 0),
      disappointed: clients.disappointed + (isFriend ? 0 : 1),
      earned: clients.earned + pay,
      bestGain: isHappy ? Math.max(clients.bestGain, standing.gain) : clients.bestGain,
      results: [result, ...clients.results].slice(0, CLIENT_RESULTS_KEPT),
    },
  }
  const label = `${result.staffName} for ${job.name}`
  const noted = noteClient(next, job, member, pay)
  const thanked = isHappy ? thankManager(noted, job) : noted
  return record(remember(thanked, job, standing, { pay, isThanked }), { kind: isHappy ? 'clientPaid' : isThanked ? 'clientThanked' : 'clientLeft', subjectId: String(job.id), label })
}

/** Gives the desk a charter from those on offer, or takes it away with null. */
export function setMandate(state: GameState, mandateId: string | null): ActionResult {
  if (mandateId !== null && !getOfferedMandates(state).some(({ id }) => id === mandateId)) return fail('This charter is not on offer.')
  return ok({ ...state, mandate: mandateId ?? undefined })
}
