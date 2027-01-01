import { MANDATES } from '../../data/mandates'
import { LIFE_GOALS_BY_ID } from '../../data/lifeGoals'
import type { LifeGoalId, MemoriesState, StockMemory, TradeMemory } from '../../types/game'
import { DESK_LOG_LENGTH, LOOK_DAYS, MEMORIES_KEPT, MOST_THOUGHTS, TICKS_PER_DAY } from '../../data/config'
import { CONTRIBUTIONS } from '../../data/contributions'
import { MISTAKES } from '../../data/mistakes'
import { PERKS_BY_ID } from '../../data/perks'
import { PROOFS } from '../../data/proof'
import { LEANING_WORDS } from '../../data/wishes'
import type {
  Accounts,
  Contribution,
  ContributionKind,
  DeskLook,
  DeskPosition,
  DeskState,
  DeskTrade,
  HelpEffect,
  InfluenceLink,
  LastWord,
  ListingsState,
  Mistake,
  OptionKind,
  MistakesState,
  ProofCount,
  ProofState,
  RiskState,
  StaffMember,
  AttentionPlan,
  AttentionState,
  Backing,
  BackingState,
  StaffReportsState,
  TradeStop,
  TradeRun,
  TradeThought,
  WaitingCall,
  WorkCall,
  WorkReport,
} from '../../types/game'
import { DIGGING } from '../advice'
import { SEARCHING } from '../hrTime'
import { MEETING } from '../clientTime'
import { isDealPart } from '../deals'
import { isEngineerPart } from '../engineering'
import { isClientAccount } from '../accounts'
import { getMarket, isKnownAsset } from '../listings'
import type { Market } from '../listings'
import { getFreeHolding, SHARE_ROUNDING } from '../positions'
import { getDividendsOf } from '../staffReports'
import { complete, toNumber, toRecord, toShare } from './raw'

/** The trading desk, the risk officer and what is told about trades. */

export const isOptionKind = (value: unknown): value is OptionKind => value === 'call' || value === 'put'

const isHelpEffect = (value: unknown): value is HelpEffect =>
  value === 'found' || value === 'convinced' || value === 'agreed'

const isContributionKind = (value: unknown): value is ContributionKind =>
  typeof value === 'string' && Object.hasOwn(CONTRIBUTIONS, value)

export const hydrateParts = (raw: unknown): Contribution[] =>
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
export function hydrateInfluence(raw: unknown, staff: readonly StaffMember[]): InfluenceLink[] {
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
export function hydrateProof(raw: unknown, tick: number, staff: readonly StaffMember[]): ProofState {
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

/** Drops desks and traders that are gone. */
/** Who has how much of somebody's attention. Whoever is gone loses it. */
const readAttention = (raw: unknown, tick: number, isKnown: (id: string) => boolean): Record<string, Backing> =>
  Object.fromEntries(
    Object.entries(toRecord(raw)).flatMap(([id, entry]) => {
      const { units, sinceTick, reason } = toRecord(entry)
      const parts = Math.round(toNumber(units, 0, 0))
      if (parts === 0 || !isKnown(id)) return []
      return [[id, complete<Backing>({ units: parts, sinceTick: Math.min(tick, toNumber(sinceTick, tick, 0)), reason: String(reason) })]]
    }),
  )

export function hydrateBacking(raw: unknown, tick: number, defaults: BackingState, accounts: Accounts, staff: readonly StaffMember[]): BackingState {
  const saved = toRecord(raw)
  return {
    rngState: toNumber(saved.rngState, defaults.rngState) >>> 0,
    desks: Object.fromEntries(
      Object.entries(toRecord(saved.desks)).flatMap(([accountId, desk]) => {
        const { nextTick, traders } = toRecord(desk)
        // Someone may be with a client or on another desk. The leader takes that in at the next look, not at a load.
        const isHere = (id: string) => staff.some((member) => member.id === id)
        return accounts[accountId] ? [[accountId, { nextTick: toNumber(nextTick, 0, 0), traders: readAttention(traders, tick, isHere) }]] : []
      }),
    ),
  }
}

export function hydrateAttention(raw: unknown, tick: number, defaults: AttentionState, staff: readonly StaffMember[]): AttentionState {
  const saved = toRecord(raw)
  const people = toRecord(saved.people)
  const isHere = (id: string) => staff.some((member) => member.id === id)
  return {
    rngState: toNumber(saved.rngState, defaults.rngState) >>> 0,
    people: Object.fromEntries(
      staff.flatMap(({ id }) => {
        if (!Object.hasOwn(people, id)) return []
        const plan = toRecord(people[id])
        const together = Object.entries(toRecord(plan.together)).filter(([other]) => isHere(other))
        return [[id, complete<AttentionPlan>({
          nextTick: toNumber(plan.nextTick, 0, 0),
          parts: readAttention(plan.parts, tick, (other) => other === DIGGING || other === SEARCHING || other === MEETING || isDealPart(other) || isEngineerPart(other) || isClientAccount(other) || isHere(other)),
          together: Object.fromEntries(together.map(([other, days]) => [other, toNumber(days, 0, 0)])),
        })]]
      }),
    ),
  }
}

export function hydrateStaffReports(raw: unknown, accounts: Accounts, staff: readonly StaffMember[], { byId }: Market): StaffReportsState {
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
        // A save from before dividends counted: all of them so far are old news, or they would count as made today.
        const isOld = typeof seen.dividends !== 'number'
        return [[member.id, complete<WorkReport>({
          saved: toNumber(report.saved, 0),
          right: toNumber(report.right, 0, 0),
          wrong: toNumber(report.wrong, 0, 0),
          best: readCall(report.best),
          worst: readCall(report.worst),
          found: toNumber(report.found, 0, 0),
          recent: { brought: toNumber(recent.brought, 0), dividends: toNumber(recent.dividends, 0, 0), paid: toNumber(recent.paid, 0, 0), days: toNumber(recent.days, 0, 0) },
          seen: {
            accountId: typeof seen.accountId === 'string' ? seen.accountId : member.accountId,
            brought: toNumber(seen.brought, 0) + (isOld ? getDividendsOf(member) : 0),
            dividends: isOld ? getDividendsOf(member) : toNumber(seen.dividends, 0, 0),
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
export function hydrateMistakes(raw: unknown, staff: readonly StaffMember[]): MistakesState {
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

/** A stock that is gone from the market does no harm, and is forgotten in time. */
export function hydrateMemories(raw: unknown, tick: number, staff: readonly StaffMember[]): MemoriesState {
  const saved = toRecord(raw)
  return Object.fromEntries(
    staff.flatMap(({ id }) => {
      const list = Object.hasOwn(saved, id) ? saved[id] : null
      const mine = (Array.isArray(list) ? list : []).flatMap((entry): StockMemory[] => {
        const { assetId, gain, strength, tick: at } = toRecord(entry)
        const size = Math.min(1, toNumber(strength, 0, 0))
        return typeof assetId === 'string' && size > 0 && toNumber(gain, 0) !== 0
          ? [{ assetId, gain: toNumber(gain, 0), strength: size, tick: Math.min(tick, toNumber(at, tick, 0)) }]
          : []
      })
      return mine.length > 0 ? [[id, mine.slice(0, MEMORIES_KEPT)]] : []
    }),
  )
}

function hydrateMistake(raw: unknown): Mistake | null {
  const { matter, isLearned } = toRecord(raw)
  return typeof matter === 'string' && Object.hasOwn(MISTAKES, matter) ? { matter, isLearned: isLearned === true } : null
}

const hydrateTradeMemory = ({ gain, name }: Record<string, unknown>): TradeMemory => ({ gain: toNumber(gain, 0), ...(typeof name === 'string' && { name }) })

/** Null if it is not complete, because half a thought would tell something wrong. */
export function hydrateThought(raw: unknown): TradeThought | null {
  const { price, signals, expected, believed, tempted, trap, nature, goalId, memory, read, knows, sure, chain, peers, crowd } = toRecord(raw)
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
    ...(typeof goalId === 'string' && LIFE_GOALS_BY_ID.has(goalId) && { goalId: goalId as LifeGoalId }),
    ...(toNumber(toRecord(memory).gain, 0) !== 0 && { memory: hydrateTradeMemory(toRecord(memory)) }),
    ...(toNumber(peers, 0) !== 0 && { peers: Math.min(1, Math.max(-1, Number(peers))) }),
    ...(toNumber(crowd, 0, 0) > 0 && { crowd: Math.min(1, Number(crowd)) }),
    ...(goods.length > 0 && { chain: { links: goods, isSold: isSold === true } }),
  }
}

const isMandate = (value: unknown): value is string => MANDATES.some(({ id }) => id === value)

/** Drops positions without a trader or without the shares: those are the player's. */
export function hydrateDesk(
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
      ...(typeof rest.bar === 'number' && rest.bar > 0 && { bar: rest.bar }),
      ...(rest.isAway === true && { isAway: true }),
      ...(toNumber(rest.income, 0, 0) > 0 && { income: toNumber(rest.income, 0, 0) }),
      ...(isMandate(rest.mandate) && { mandate: rest.mandate }),
      ...(thought && { thought }),
    })
  }

  const trades = (Array.isArray(saved.trades) ? saved.trades : []).flatMap((entry): DeskTrade[] => {
    const { traderId, traderName, assetId, actionType, reason, profit, critical, contact, parts, costs, borrowCost, cause, ...rest } = toRecord(entry)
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
        ...(toNumber(borrowCost, 0, 0) > 0 && { borrowCost: toNumber(borrowCost, 0, 0) }),
        ...(typeof cause === 'string' && { cause }),
        ...(isOptionKind(rest.option) && { option: rest.option }),
        ...(toNumber(rest.income, 0, 0) > 0 && { income: toNumber(rest.income, 0, 0) }),
        ...(thought && { thought }),
        ...(mistake && { mistake }),
        ...(opened && { opened: { ...opened, tick: toPastTick(toRecord(rest.opened).tick) } }),
      },
    ]
  })
  const readLook = (raw: unknown): DeskLook | null => {
    const { subject, untilTick } = toRecord(raw)
    if (typeof untilTick !== 'number') return null
    const { assetId, action, option } = toRecord(subject)
    const isKnown = typeof assetId === 'string' && byId.has(assetId) && (action === 'buy' || action === 'sell')
    // Nobody studies anything for longer than that, whatever the save says.
    const latest = tick + 2 * LOOK_DAYS * TICKS_PER_DAY
    return { subject: isKnown ? { assetId, action, ...(isOptionKind(option) && { option }) } : null, untilTick: Math.min(latest, toNumber(untilTick, tick, 0)) }
  }
  const looks: Record<string, DeskLook> = {}
  const sideLooks: Record<string, DeskLook[]> = {}
  for (const { id } of staff) {
    const look = readLook(toRecord(saved.looks)[id])
    if (look) looks[id] = look
    const side = toRecord(saved.sideLooks)[id]
    const others = (Array.isArray(side) ? side : []).flatMap((raw) => readLook(raw) ?? []).slice(0, MOST_THOUGHTS - 1)
    if (others.length > 0) sideLooks[id] = others
  }
  const runs: Record<string, TradeRun> = {}
  for (const { id } of staff) {
    const run = toRecord(toRecord(saved.runs)[id])
    if (typeof run.tick !== 'number') continue
    runs[id] = { tick: toPastTick(run.tick), waited: toNumber(run.waited, 0, 0), streak: toNumber(run.streak, 0) }
  }
  const readWords = (saved: unknown) => {
    const words: Record<string, Record<string, LastWord>> = {}
    for (const { id } of staff) {
      const own = Object.entries(toRecord(toRecord(saved)[id])).flatMap(([assetId, entry]) => {
        const { tick: saidTick, price } = toRecord(entry)
        return byId.has(assetId) && typeof price === 'number' && price > 0 ? [[assetId, { tick: toPastTick(saidTick), price }] as const] : []
      })
      if (own.length > 0) words[id] = Object.fromEntries(own)
    }
    return words
  }
  const quiet: Record<string, number> = {}
  for (const { id } of staff) {
    const since = toRecord(saved.quiet)[id]
    if (typeof since === 'number') quiet[id] = toPastTick(since)
  }
  const charterResults = Object.fromEntries(
    Object.entries(toRecord(saved.charterResults)).flatMap(([id, entry]) => {
      const { trades: count, net } = toRecord(entry)
      return isMandate(id) && toNumber(count, 0, 0) > 0 ? [[id, { trades: toNumber(count, 0, 0), net: toNumber(net, 0) }] as const] : []
    }),
  )
  return { looks, ...(Object.keys(charterResults).length > 0 && { charterResults }), ...(saved.sideLooks !== undefined && { sideLooks }), runs, positions, sold: readWords(saved.sold), turnedDown: readWords(saved.turnedDown), quiet, trades: trades.slice(0, DESK_LOG_LENGTH) }
}

/** Stops of unknown accounts or assets are dropped. */
export function hydrateRisk(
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
