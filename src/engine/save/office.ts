import { AUTOMATION_LOG_LENGTH, MAX_AUTOMATION_RULES } from '../../data/config'
import { EQUIPMENT_BY_ID } from '../../data/equipment'
import { OFFICE_TIERS } from '../../data/offices'
import type {
  Accounts,
  AutomationLogEntry,
  AutomationRule,
  AutomationState,
  ListingsState,
  OfficeState,
  OwnedEquipment,
  RuleSettings,
  SeatPair,
} from '../../types/game'
import { getSettingsError, isTriggerType, pickSettings, renumber } from '../automationRule'
import { getMarket, isKnownAsset } from '../listings'
import { toAccountId } from './accounts'
import { toNumber, toRecord, toShare } from './raw'

/** The office, and the rules of the house. */

/** Drops unknown items and repeats. Installed items that do not fit go to storage. */
export function hydrateOffice(raw: unknown, defaults: OfficeState): OfficeState {
  const saved = toRecord(raw)
  const housekeeping = toRecord(saved.housekeeping)
  const usual = defaults.housekeeping
  const tier = OFFICE_TIERS.find((t) => t.id === saved.tierId) ?? OFFICE_TIERS[0]

  const owned = new Map<string, OwnedEquipment>()
  for (const entry of Array.isArray(saved.owned) ? saved.owned : []) {
    const { itemId, level } = toRecord(entry)
    const item = EQUIPMENT_BY_ID.get(String(itemId))
    if (!item || owned.has(item.id)) continue
    owned.set(item.id, {
      itemId: item.id,
      level: Math.min(item.levels.length, Math.floor(toNumber(level, 1, 1))),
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
      },
    ]
  })

  return {
    rules: renumber([...rules.values()].sort((a, b) => a.priority - b.priority)),
    log: log.slice(0, AUTOMATION_LOG_LENGTH),
    checkProgress: toNumber(saved.checkProgress, 0, 0),
  }
}
