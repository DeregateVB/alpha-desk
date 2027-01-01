import { createSteward } from '../ruleSteward'
import { RULE_PLAYS_BY_ID, STEWARD_LOG_LENGTH } from '../../data/rulePlays'
import { AUTOMATION_LOG_LENGTH, MAX_AUTOMATION_RULES } from '../../data/config'
import { EQUIPMENT_BY_ID } from '../../data/equipment'
import { GEAR_BUDGETS, GEAR_WISHES } from '../../data/gearShopping'
import { OFFICES, OFFICE_TIERS } from '../../data/offices'
import type {
  Accounts,
  AutomationLogEntry,
  AutomationRule,
  AutomationState,
  ListingsState,
  OfficeState,
  OpenRuleOrder,
  OwnedEquipment,
  RuleResults,
  RuleStewardState,
  RuleSettings,
  RuleTry,
  SeatPair,
} from '../../types/game'
import { getHouseRuleId, getSettingsError, isTriggerType, pickSettings, renumber } from '../automationRule'
import { getMarket, isKnownAsset } from '../listings'
import { toAccountId } from './accounts'
import { toNumber, toRecord, toShare } from './raw'

/** The office, and the rules of the house. */

/** Drops unknown items and repeats. Installed items that do not fit go to storage. */
export function hydrateOffice(raw: unknown, defaults: OfficeState): OfficeState {
  const saved = toRecord(raw)
  const housekeeping = toRecord(saved.housekeeping)
  const usual = defaults.housekeeping
  const tier = OFFICES.find((t) => t.id === saved.tierId) ?? OFFICE_TIERS[0]

  const owned = new Map<string, OwnedEquipment>()
  for (const entry of Array.isArray(saved.owned) ? saved.owned : []) {
    const { itemId, level, kindId } = toRecord(entry)
    const item = EQUIPMENT_BY_ID.get(String(itemId))
    if (!item || owned.has(item.id)) continue
    // Not by `getGearLevels`, or a save would lose what is switched off.
    const common = item.levels.length
    const saved = Math.floor(toNumber(level, 1, 1))
    const kind = saved > common ? item.kinds?.find(({ id }) => id === kindId) : undefined
    owned.set(item.id, {
      itemId: item.id,
      level: Math.min(common + (kind?.levels.length ?? 0), saved),
      ...(kind && { kindId: kind.id }),
    })
  }

  const installed = new Set<string>()
  let used = 0
  for (const entry of Array.isArray(saved.installedIds) ? saved.installedIds : []) {
    const item = EQUIPMENT_BY_ID.get(String(entry))
    if (!item || !owned.has(item.id) || installed.has(item.id)) continue
    if (used + item.slots > tier.equipmentSlots) continue
    installed.add(item.id)
    used += item.slots
  }
  return {
    tierId: tier.id,
    owned: [...owned.values()],
    installedIds: [...installed],
    housekeeping: {
      cleanliness: toShare(housekeeping.cleanliness, usual.cleanliness),
      cleaners: Math.floor(toNumber(housekeeping.cleaners, 0, 0)),
      rngState: toNumber(housekeeping.rngState, usual.rngState) >>> 0,
    },
    seats: hydrateSeats(saved.seats),
    ...hydrateShopping(saved.shopping),
  }
}

/** A budget that is gone from the game means that only the player buys. */
function hydrateShopping(raw: unknown): Pick<OfficeState, 'shopping'> {
  const { share, wishId, last } = toRecord(raw)
  if (typeof share !== 'number' || !GEAR_BUDGETS.includes(share)) return {}
  const { itemId, level, tick } = toRecord(last)
  return {
    shopping: {
      share,
      wishId: GEAR_WISHES.find(({ id }) => id === wishId)?.id ?? GEAR_WISHES[0]?.id ?? '',
      ...(typeof itemId === 'string' && { last: { itemId, level: toNumber(level, 1, 1), tick: toNumber(tick, 0, 0) } }),
    },
  }
}

/** Nobody sits in two places. Pairs with people who are gone end on the next day. */
function hydrateSeats(raw: unknown): SeatPair[] {
  const seated = new Set<unknown>()
  return (Array.isArray(raw) ? raw : []).flatMap((entry): SeatPair[] => {
    const { ids, sinceTick } = toRecord(entry)
    const [a, b] = Array.isArray(ids) ? ids : []
    if (typeof a !== 'string' || typeof b !== 'string' || a === b) return []
    if (seated.has(a) || seated.has(b)) return []
    seated.add(a).add(b)
    return [{ ids: [a, b], sinceTick: toNumber(sinceTick, 0, 0) }]
  })
}

/** Drops rules that no longer make sense, such as one for an unknown asset. */
export function hydrateAutomation(
  raw: unknown,
  tick: number,
  accounts: Accounts,
  listings: ListingsState,
): AutomationState {
  const saved = toRecord(raw)
  const toPastTick = (value: unknown) =>
    typeof value === 'number' && value >= 0 ? Math.min(tick, value) : null

  const rules = new Map<string, AutomationRule>()
  for (const entry of Array.isArray(saved.rules) ? saved.rules : []) {
    const rule = toRecord(entry)
    // Checked right below, before anything reads it.
    const settings = pickSettings(rule as unknown as RuleSettings)
    if (typeof rule.id !== 'string' || rules.has(rule.id) || getSettingsError(settings, getMarket({ listings }))) {
      continue
    }
    if (rules.size >= MAX_AUTOMATION_RULES) break
    rules.set(rule.id, {
      ...settings,
      id: rule.id,
      accountId: toAccountId(rule.accountId, accounts),
      enabled: rule.enabled === true,
      ...(rule.isFixed === true && { isFixed: true as const }),
      ...(rule.isMainOnly === true && { isMainOnly: true as const }),
      ...(typeof rule.staffId === 'string' &&
        typeof rule.play === 'string' &&
        RULE_PLAYS_BY_ID.has(rule.play) && { staffId: rule.staffId, play: rule.play, sinceTick: toNumber(rule.sinceTick, 0, 0) }),
      priority: toNumber(rule.priority, Infinity),
      lastTriggeredTick: toPastTick(rule.lastTriggeredTick),
      // Can lie ahead of now, when the rule acted on a forecast.
      lastRegimeTick: typeof rule.lastRegimeTick === 'number' ? rule.lastRegimeTick : null,
      runs: toNumber(rule.runs, 0, 0),
    })
  }

  const log = (Array.isArray(saved.log) ? saved.log : []).flatMap((entry): AutomationLogEntry[] => {
    const { tick: at, ruleId, triggerType, actionType, assetId, ...rest } = toRecord(entry)
    const isKnown =
      typeof ruleId === 'string' &&
      isTriggerType(triggerType) &&
      (actionType === 'buy' || actionType === 'sell') &&
      typeof assetId === 'string' &&
      isKnownAsset({ listings }, assetId)
    if (!isKnown) return []
    return [
      {
        tick: toNumber(at, 0, 0),
        ruleId,
        triggerType,
        actionType,
        assetId,
        shares: toNumber(rest.shares, 0, 0),
        total: toNumber(rest.total, 0, 0),
        costs: toNumber(rest.costs, 0, 0),
        early: rest.early === true,
        ...(typeof rest.traderName === 'string' && { traderName: rest.traderName }),
        ...(typeof rest.result === 'number' && { result: rest.result }),
      },
    ]
  })

  return {
    rules: renumber([...rules.values()].sort((a, b) => a.priority - b.priority)),
    log: log.slice(0, AUTOMATION_LOG_LENGTH),
    checkProgress: toNumber(saved.checkProgress, 0, 0),
    results: hydrateResults(saved.results, tick, rules, listings),
    steward: hydrateSteward(saved.steward),
    teams: hydrateTeamRules(saved.teams, rules, accounts, toPastTick),
  }
}

/** Optional since Batch P: without it the chiefs look at the rules anew. */
function hydrateTeamRules(raw: unknown, rules: ReadonlyMap<string, AutomationRule>, accounts: Accounts, toPastTick: (value: unknown) => number | null): AutomationState['teams'] {
  return Object.fromEntries(
    Object.entries(toRecord(raw)).flatMap(([accountId, team]) => {
      if (!Object.hasOwn(accounts, accountId)) return []
      const { nextTick, rules: known } = toRecord(team)
      const kept = Object.entries(toRecord(known)).flatMap(([id, entry]) => {
        const { on, why, lastTriggeredTick, runs } = toRecord(entry)
        return rules.has(id) ? [[id, { on: on === true, why: typeof why === 'string' ? why : '', lastTriggeredTick: toPastTick(lastTriggeredTick), runs: toNumber(runs, 0, 0) }]] : []
      })
      return [[accountId, { nextTick: toNumber(nextTick, 0, 0), rules: Object.fromEntries(kept) }]]
    }),
  )
}

function hydrateSteward(raw: unknown): RuleStewardState {
  const saved = toRecord(raw)
  const fresh = createSteward(0)
  const isPlay = (id: unknown): id is string => typeof id === 'string' && RULE_PLAYS_BY_ID.has(id)
  return {
    rngState: toNumber(saved.rngState, fresh.rngState, 0) >>> 0,
    on: saved.on !== false,
    nextTick: toNumber(saved.nextTick, 0, 0),
    vetoed: (Array.isArray(saved.vetoed) ? saved.vetoed : []).filter(isPlay),
    cooling: Object.fromEntries(Object.entries(toRecord(saved.cooling)).flatMap(([id, until]) => (isPlay(id) ? [[id, toNumber(until, 0, 0)]] : []))),
    log: (Array.isArray(saved.log) ? saved.log : [])
      .flatMap((entry) => {
        const { tick, text } = toRecord(entry)
        return typeof text === 'string' ? [{ tick: toNumber(tick, 0, 0), text }] : []
      })
      .slice(0, STEWARD_LOG_LENGTH),
  }
}

/** Results of rules that are gone, or for settings that no longer make sense, are dropped. */
function hydrateResults(
  raw: unknown,
  tick: number,
  rules: ReadonlyMap<string, AutomationRule>,
  listings: ListingsState,
): RuleResults {
  const saved = toRecord(raw)
  const tries = new Map<number, RuleTry>()
  for (const entry of Array.isArray(saved.tries) ? saved.tries : []) {
    const { id, ruleId, settings, ...rest } = toRecord(entry)
    const known = pickSettings(toRecord(settings) as unknown as RuleSettings)
    if (typeof id !== 'number' || tries.has(id) || typeof ruleId !== 'string' || !rules.has(getHouseRuleId(ruleId))) continue
    if (getSettingsError(known, getMarket({ listings }))) continue
    const ticks = toNumber(rest.ticks, -1, 0)
    // Saves from before the time counted hold sums of another kind.
    if (ticks < 0) continue
    const orders = toNumber(rest.orders, 0, 0)
    tries.set(id, {
      id,
      ruleId,
      settings: known,
      orders,
      good: Math.min(orders, toNumber(rest.good, 0, 0)),
      ticks,
      effect: toNumber(rest.effect, 0),
      squares: toNumber(rest.squares, 0, 0),
      lastTick: Math.min(tick, toNumber(rest.lastTick, 0, 0)),
    })
  }
  const open = (Array.isArray(saved.open) ? saved.open : []).flatMap((entry): OpenRuleOrder[] => {
    const { tryId, tick: at, assetId, actionType, ...rest } = toRecord(entry)
    if (typeof tryId !== 'number' || !tries.has(tryId)) return []
    if (typeof assetId !== 'string' || !getMarket({ listings }).byId.has(assetId)) return []
    if (actionType !== 'buy' && actionType !== 'sell') return []
    return [
      {
        tryId,
        tick: Math.min(tick, toNumber(at, tick, 0)),
        assetId,
        actionType,
        shares: toNumber(rest.shares, 0, 0),
        total: toNumber(rest.total, 0, 0),
        ...(typeof rest.traderName === 'string' && { traderName: rest.traderName }),
      },
    ]
  })
  return { tries: [...tries.values()], open }
}
