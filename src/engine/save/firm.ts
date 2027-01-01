import { MOST_WORK_SKILL } from '../mastery'
import { CLIENT_TYPES_BY_ID } from '../../data/clients'
import {
  CLIENT_RESULTS_KEPT,
  DEAL_RESULTS,
  DEFAULT_BUDGET_SHARE,
  FUND_REPORTS_KEPT,
  KNOWN_HISTORY,
  MIN_SKILL,
  STAKE_HISTORY_LENGTH,
} from '../../data/config'
import { FIRM_MILESTONES, FIRM_STAGES } from '../../data/firmStages'
import { PROMISES_BY_ID, USUAL_PROMISE } from '../../data/regulars'
import type {
  AccountId,
  Accounts,
  ClientJob,
  ClientOffer,
  ClientResult,
  ClientsState,
  CompanyId,
  Find,
  FirmPathState,
  FundReport,
  KnownClient,
  FundState,
  GameState,
  ScoutingState,
  StaffMember,
  DealHeld,
  DealResult,
  DealsState,
  DealTalk,
  EngineeringState,
  HeldOrder,
  RuleCare,
  RuleTest,
  Stake,
} from '../../types/game'
import { FIRM_ID, FUND_ID, getClientAccountId, isClientAccount } from '../accounts'
import { createFund } from '../fund'
import type { Market } from '../listings'
import { isValidAssignment } from '../staffMember'
import { getAccountWorth } from '../worth'
import { toAccountId } from './accounts'
import { toNumber, toRecord, toShare } from './raw'
import type { RawRecord } from './raw'
import { hydrateMandate } from './staff'

/** The path of the trading firm: clients, the fund, hidden gems. */

export function hydrateScouting(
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
        skill: Math.min(MOST_WORK_SKILL, toNumber(rest.skill, MIN_SKILL, MIN_SKILL)),
        asked,
        estimate: toNumber(rest.estimate, 1, 0),
        argumentId: String(argumentId),
        foundTick: Math.min(tick, toNumber(rest.foundTick, tick, 0)),
        endTick: toNumber(rest.endTick, tick, 0),
        refused: (Array.isArray(rest.refused) ? rest.refused : []).map(toRecord).map((entry) => ({ id: String(entry.id), name: String(entry.name) })),
      },
    ]
  })
  const lastId = Math.max(0, ...finds.map(({ id }) => id))
  return {
    rngState: toNumber(saved.rngState, fresh.rngState) >>> 0,
    nextId: Math.max(lastId + 1, toNumber(saved.nextId, 1, 1)),
    finds,
    searches: Object.fromEntries(
      Object.entries(toRecord(saved.searches)).filter(
        (entry): entry is [string, number] => Number.isFinite(entry[1]),
      ),
    ),
  }
}

/** Keeps a stake in a company that is gone, because the next day settles it. */
export function hydrateStakes(
  raw: unknown,
  tick: number,
  accounts: Accounts,
  companies: GameState['companies'],
): Stake[] {
  const stakes: Stake[] = []
  for (const entry of Array.isArray(raw) ? raw : []) {
    const { companyId, name, accountId, foundBy, history, keeper, ...rest } = toRecord(entry)
    const by = toRecord(keeper)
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
      ...(typeof by.id === 'string' && {
        keeper: {
          id: by.id,
          name: typeof by.name === 'string' ? by.name : 'A trader',
          estimate: typeof by.estimate === 'number' ? by.estimate : null,
          reason: typeof by.reason === 'string' ? by.reason : null,
          isConvinced: by.isConvinced === true,
        },
      }),
    })
  }
  return stakes
}

/** What belongs to a rule that is gone is dropped by the next day of `engineerStage.ts`. */
export function hydrateEngineering(raw: unknown, tick: number, fresh: EngineeringState): EngineeringState {
  const saved = toRecord(raw)
  const toList = (value: unknown) => (Array.isArray(value) ? value : []).map(toRecord)
  const rules = Object.entries(toRecord(saved.rules)).flatMap(([id, entry]): [string, RuleCare][] => {
    const { care, base, number, set } = toRecord(entry)
    if (typeof base !== 'number' || !Number.isFinite(base)) return []
    return [[id, { care: toShare(care, 0), base, number: toNumber(number, base), set: toNumber(set, base) }]]
  })
  const tests = toList(saved.tests).flatMap((entry): RuleTest[] => {
    const { ruleId, staffId, from, to, moodId } = entry
    if (typeof ruleId !== 'string' || typeof staffId !== 'string' || typeof from !== 'number' || typeof to !== 'number') return []
    return [{ ruleId, staffId, from, to, moodId: String(moodId), endsTick: toNumber(entry.endsTick, tick, 0) }]
  })
  const held = toList(saved.held).flatMap((entry): HeldOrder[] => {
    const { ruleId, assetId, traderId } = entry
    if (typeof ruleId !== 'string' || typeof assetId !== 'string') return []
    return [{ ruleId, assetId, traderId: typeof traderId === 'string' ? traderId : null, untilTick: toNumber(entry.untilTick, tick, 0) }]
  })
  const programs = Object.entries(toRecord(saved.programs)).map(([id, known]): [string, number] => [id, toShare(known, 0)])
  return {
    rngState: toNumber(saved.rngState, fresh.rngState) >>> 0,
    programs: Object.fromEntries(programs),
    moodId: typeof saved.moodId === 'string' ? saved.moodId : null,
    rules: Object.fromEntries(rules),
    tests,
    held,
    nextTestTick: toNumber(saved.nextTestTick, 0, 0),
    outageUntilTick: toNumber(saved.outageUntilTick, 0, 0),
    tested: toNumber(saved.tested, 0, 0),
    kept: toNumber(saved.kept, 0, 0),
    outages: toNumber(saved.outages, 0, 0),
  }
}

/** Drops what is gone. The next day settles deals whose shares or stake are gone. */
export function hydrateDeals(raw: unknown, tick: number, fresh: DealsState, staff: readonly StaffMember[]): DealsState {
  const saved = toRecord(raw)
  const toList = (value: unknown) => (Array.isArray(value) ? value : []).map(toRecord)
  const toPast = (value: unknown) => Math.min(tick, toNumber(value, tick, 0))
  const readSubject = ({ id, kind, subjectId, name, sellerId, discount }: RawRecord) =>
    typeof subjectId === 'string' && (kind === 'block' || kind === 'early')
      ? [{ id: toNumber(id, 0, 0), kind, subjectId, name: typeof name === 'string' ? name : subjectId, sellerId: typeof sellerId === 'string' ? sellerId : '', discount: toShare(discount, 0) } as const]
      : []
  const talks = toList(saved.talks).flatMap((entry): DealTalk[] =>
    readSubject(entry).map((subject) => ({ ...subject, haggled: toShare(entry.haggled, 0), foundTick: toPast(entry.foundTick), endsTick: toNumber(entry.endsTick, tick, 0) })),
  )
  const held = toList(saved.held).flatMap((entry): DealHeld[] => {
    const { staffId } = entry
    if (typeof staffId !== 'string' || !staff.some(({ id }) => id === staffId)) return []
    return readSubject(entry).map((subject) => ({
      ...subject,
      staffId,
      paid: toNumber(entry.paid, 0, 0),
      boughtTick: toPast(entry.boughtTick),
      untilTick: toNumber(entry.untilTick, tick, 0),
      ...(entry.isListed === true && { isListed: true as const }),
      ...(entry.isLucky === true && { isLucky: true as const }),
    }))
  })
  const results = toList(saved.results).flatMap((entry): DealResult[] => {
    const { kind, name } = entry
    if ((kind !== 'block' && kind !== 'early') || typeof name !== 'string') return []
    return [{ tick: toPast(entry.tick), name, kind, paid: toNumber(entry.paid, 0, 0), profit: toNumber(entry.profit, 0) }]
  })
  return {
    rngState: toNumber(saved.rngState, fresh.rngState) >>> 0,
    nextId: Math.max(toNumber(saved.nextId, 1, 1), ...[...talks, ...held].map(({ id }) => id + 1)),
    talks,
    held,
    results: results.slice(0, DEAL_RESULTS),
    done: toNumber(saved.done, 0, 0),
    earned: toNumber(saved.earned, 0),
  }
}

/** A fund exists as long as its account does. Without its own data it starts a new record. */
export function hydrateFund(
  raw: unknown,
  state: Pick<
    GameState,
    'tick' | 'accounts' | 'assets' | 'companies' | 'goods' | 'listings' | 'stakes'
  >,
): FundState | null {
  const account = state.accounts[FUND_ID]
  if (!account) return null
  const fresh = createFund(state, Math.max(1, getAccountWorth({ ...state, options: null, deliveries: null }, account)))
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

/** Unknown stages and milestones are dropped. */
export function hydrateFirmPath(raw: unknown): FirmPathState {
  const { stageId, milestones } = toRecord(raw)
  const reached = new Set(Array.isArray(milestones) ? milestones : [])
  return {
    stageId: (FIRM_STAGES.find(({ id }) => id === stageId) ?? FIRM_STAGES[0]).id,
    milestones: FIRM_MILESTONES.flatMap(({ id }) => (reached.has(id) ? [id] : [])),
  }
}

/** Jobs without their money or their trader are dropped. */
/** A number that not every offer or job has. */
const readShare = <Key extends 'ask' | 'deal' | 'patience' | 'rate'>(entry: RawRecord, key: Key): Partial<Record<Key, number>> =>
  entry[key] === undefined ? {} : ({ [key]: toNumber(entry[key], key === 'patience' ? 0 : 1, 0) } as Record<Key, number>)

/** What an offer and a job know about somebody who was here before. */
const readBond = ({ knownId, friendOf }: RawRecord): Pick<ClientOffer, 'knownId' | 'friendOf'> => ({
  ...(Number.isInteger(knownId) && { knownId: Number(knownId) }),
  ...(typeof friendOf === 'string' && { friendOf }),
})

function readKnown(entry: RawRecord, tick: number, sector: string | null, staff: readonly StaffMember[]): KnownClient | null {
  if (!Number.isInteger(entry.id) || !CLIENT_TYPES_BY_ID.has(String(entry.typeId))) return null
  const plan = toRecord(entry.plan)
  return {
    id: Number(entry.id),
    typeId: String(entry.typeId),
    name: String(entry.name ?? ''),
    sector,
    trust: toShare(entry.trust, 0),
    wealth: toNumber(entry.wealth, 0, 0),
    ask: toNumber(entry.ask, 1, 0),
    memory: toNumber(entry.memory, 0),
    marketPrice: toNumber(entry.marketPrice, 0, 0),
    sinceTick: Math.min(tick, toNumber(entry.sinceTick, tick, 0)),
    nextTick: toNumber(entry.nextTick, tick, 0),
    away: toNumber(entry.away, 0, 0),
    ...(typeof entry.elsewhere === 'string' && { elsewhere: entry.elsewhere }),
    jobs: toNumber(entry.jobs, 0, 0),
    earned: toNumber(entry.earned, 0, 0),
    ...(typeof entry.friendOf === 'string' && { friendOf: entry.friendOf }),
    plan: {
      staffId: staff.find(({ id }) => id === plan.staffId)?.id ?? null,
      promise: PROMISES_BY_ID.has(String(plan.promise)) ? String(plan.promise) : USUAL_PROMISE,
      isOn: plan.isOn === true,
    },
    history: (Array.isArray(entry.history) ? entry.history : []).slice(0, KNOWN_HISTORY).map((line) => {
      const { tick: at, staffName, gain, pay, isThanked } = toRecord(line)
      return {
        tick: Math.min(tick, toNumber(at, tick, 0)),
        staffName: String(staffName ?? ''),
        gain: toNumber(gain, 0, -1),
        pay: toNumber(pay, 0, 0),
        ...(isThanked === true && { isThanked: true as const }),
      }
    }),
  }
}

export function hydrateClients(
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
          ...readShare(entry, 'ask'),
          ...readShare(entry, 'rate'),
          ...readBond(entry),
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
      ...readShare(entry, 'ask'),
      ...readShare(entry, 'rate'),
      ...readBond(entry),
      ...(PROMISES_BY_ID.has(String(entry.promise)) && { promise: String(entry.promise) }),
      ...readShare(entry, 'deal'),
      ...readShare(entry, 'patience'),
      ...(typeof entry.managerId === 'string' && { managerId: entry.managerId }),
      ...(entry.isTheirPick === true && { isTheirPick: true as const }),
    }
  })
  const known = readAll(saved.known, (entry) => readKnown(entry, tick, toSector(entry.sector), staff))
  const usedIds = [...offers, ...jobs, ...known].map(({ id }) => id)
  return {
    rngState: toNumber(saved.rngState, fresh.rngState) >>> 0,
    nextId: Math.max(Math.floor(toNumber(saved.nextId, 1, 1)), ...usedIds.map((id) => id + 1)),
    nextArrivalTick: toNumber(saved.nextArrivalTick, tick, 0),
    offers,
    jobs,
    known,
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

/** Closes accounts of clients whose job is gone, and brings their traders back to the firm. */
export function returnFromClients(state: GameState): GameState {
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
