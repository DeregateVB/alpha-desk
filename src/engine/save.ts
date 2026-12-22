import { ASSETS } from '../data/assets'
import { GAME_SPEEDS, HISTORY_LENGTH, MAX_SKILL, MAX_STAFF_LEVEL, TICKS_PER_DAY } from '../data/config'
import { EQUIPMENT_BY_ID } from '../data/equipment'
import { OFFICE_TIERS } from '../data/offices'
import { REGIMES_BY_ID } from '../data/regimes'
import { CANDIDATES_BY_ID } from '../data/staff'
import type {
  AssetState,
  GameSpeed,
  GameState,
  Holding,
  MacroState,
  OfficeState,
  OwnedEquipment,
  StaffMember,
} from '../types/game'
import { createMacroState } from './macro'
import { clampPrice, computeEtfPrice } from './market'
import { createStaffMember, isValidAssignment } from './staffMember'
import { createInitialState, SAVE_VERSION } from './state'

export const SAVE_KEY = 'alpha-desk:save'
/** An unreadable save is copied here before a new game can overwrite it. */
export const BACKUP_KEY = 'alpha-desk:save-backup'

type RawRecord = Record<string, unknown>

/**
 * `MIGRATIONS[n]` turns a version n save into version n + 1. Only needed when
 * existing data changes shape: new slices get defaults from `hydrate`.
 */
const MIGRATIONS: Readonly<Record<number, (save: RawRecord) => RawRecord>> = {
  // Version 2 adds staff and running costs. Nobody could be hired before it.
  1: (save) => ({
    ...save,
    saveVersion: 2,
    staff: [],
    upkeep: { unpaid: 0, paidFromDividends: 0, paidFromCash: 0 },
  }),
  // Version 3 adds offices and equipment. Everyone starts in the first office.
  // A team larger than it seats stays, but cannot grow.
  2: (save) => {
    const { equipment: _unused, ...rest } = save
    return {
      ...rest,
      saveVersion: 3,
      office: { tierId: 'home-office', owned: [], installedIds: [] },
    }
  },
}

const isRecord = (value: unknown): value is RawRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const toRecord = (value: unknown): RawRecord => (isRecord(value) ? value : {})

const toNumber = (value: unknown, fallback: number, min = -Infinity): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback

const toShare = (value: unknown, fallback: number) => Math.min(1, toNumber(value, fallback, 0))

function hydrateSkills<K extends string>(raw: unknown, defaults: Record<K, number>): Record<K, number> {
  const saved = toRecord(raw)
  const skills = { ...defaults }
  for (const key of Object.keys(defaults) as K[]) {
    skills[key] = Math.min(MAX_SKILL, toNumber(saved[key], defaults[key], 0))
  }
  return skills
}

/** Drops entries that name no known candidate, and repeats of the same person. */
function hydrateStaff(raw: unknown): StaffMember[] {
  const staff = new Map<string, StaffMember>()
  for (const entry of Array.isArray(raw) ? raw : []) {
    const saved = toRecord(entry)
    const candidate = CANDIDATES_BY_ID.get(String(saved.id))
    if (!candidate || staff.has(candidate.id)) continue
    const fresh = createStaffMember(candidate)
    const record = toRecord(saved.record)
    const common = {
      level: Math.min(MAX_STAFF_LEVEL, Math.floor(toNumber(saved.level, 1, 1))),
      xp: toNumber(saved.xp, 0, 0),
      salaryPerMinute: toNumber(saved.salaryPerMinute, fresh.salaryPerMinute, 0),
      morale: toShare(saved.morale, fresh.morale),
      burnout: toShare(saved.burnout, 0),
      resting: saved.resting === true,
      burnedOut: saved.burnedOut === true,
      assignment: isValidAssignment(saved.assignment) ? saved.assignment : fresh.assignment,
      record: {
        grossAlpha: toNumber(record.grossAlpha, 0),
        tradingCosts: toNumber(record.tradingCosts, 0, 0),
        salary: toNumber(record.salary, 0, 0),
      },
    }
    staff.set(
      fresh.id,
      fresh.role === 'trader'
        ? { ...fresh, ...common, skills: hydrateSkills(saved.skills, fresh.skills) }
        : { ...fresh, ...common, skills: hydrateSkills(saved.skills, fresh.skills) },
    )
  }
  return [...staff.values()]
}

/** Drops unknown items and repeats. Installed items that do not fit go to storage. */
function hydrateOffice(raw: unknown): OfficeState {
  const saved = toRecord(raw)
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
  return { tierId: tier.id, owned: [...owned.values()], installedIds: [...installed] }
}

/** A save without a usable market cycle starts one at its current tick. */
function hydrateMacro(raw: unknown, tick: number): MacroState {
  const saved = toRecord(raw)
  const regime = REGIMES_BY_ID.get(String(saved.regimeId))
  if (!regime) return createMacroState(tick)
  const latest = tick + regime.maxDays * TICKS_PER_DAY
  return {
    regimeId: regime.id,
    startedTick: Math.min(tick, toNumber(saved.startedTick, tick, 0)),
    shiftTick: Math.min(latest, toNumber(saved.shiftTick, latest, tick)),
  }
}

/** Fills gaps with defaults and replaces invalid values. */
function hydrate(save: RawRecord): GameState {
  const defaults = createInitialState()
  const rawAssets = toRecord(save.assets)
  const rawHoldings = toRecord(save.holdings)
  const rawStats = toRecord(save.stats)
  const rawUpkeep = toRecord(save.upkeep)
  const tick = Math.floor(toNumber(save.tick, 0, 0))

  const assets: Record<string, AssetState> = {}
  const holdings: Record<string, Holding> = {}

  for (const def of ASSETS) {
    const fallback = defaults.assets[def.id]
    if (!fallback) continue
    const raw = toRecord(rawAssets[def.id])
    const price = clampPrice(def, toNumber(raw.price, fallback.price))
    const history = (Array.isArray(raw.history) ? raw.history : [])
      .filter((p): p is number => typeof p === 'number' && Number.isFinite(p) && p > 0)
      .slice(-HISTORY_LENGTH)
    assets[def.id] = {
      price,
      history: history.length > 0 ? history : [price],
      dripEnabled: typeof raw.dripEnabled === 'boolean' ? raw.dripEnabled : fallback.dripEnabled,
      accruedDividend: toNumber(raw.accruedDividend, 0, 0),
    }

    const rawHolding = toRecord(rawHoldings[def.id])
    const shares = toNumber(rawHolding.shares, 0, 0)
    if (shares > 0) {
      holdings[def.id] = { shares, costBasis: toNumber(rawHolding.costBasis, shares * price, 0) }
    }
  }
  for (const def of ASSETS) {
    const asset = assets[def.id]
    if (def.kind !== 'etf' || !asset) continue
    asset.price = computeEtfPrice(def, assets)
    // A fund that is new to this save has no past prices.
    if (!isRecord(rawAssets[def.id])) asset.history = [asset.price]
  }

  return {
    ...defaults,
    // Carries slices that have no validation here yet.
    ...save,
    saveVersion: SAVE_VERSION,
    tick,
    rngState: toNumber(save.rngState, defaults.rngState) >>> 0,
    speed: GAME_SPEEDS.includes(save.speed as GameSpeed) ? (save.speed as GameSpeed) : defaults.speed,
    cash: toNumber(save.cash, defaults.cash),
    assets,
    holdings,
    stats: {
      totalDividends: toNumber(rawStats.totalDividends, 0),
      totalFees: toNumber(rawStats.totalFees, 0),
      realizedPnl: toNumber(rawStats.realizedPnl, 0),
    },
    staff: hydrateStaff(save.staff),
    upkeep: {
      unpaid: toNumber(rawUpkeep.unpaid, 0, 0),
      paidFromDividends: toNumber(rawUpkeep.paidFromDividends, 0, 0),
      paidFromCash: toNumber(rawUpkeep.paidFromCash, 0, 0),
    },
    office: hydrateOffice(save.office),
    macro: hydrateMacro(save.macro, tick),
  }
}

/**
 * Turns parsed save data of any older version into a valid current state.
 * Returns null when the data is not a save, or is from a newer version.
 */
export function migrateSave(raw: unknown): GameState | null {
  if (!isRecord(raw)) return null
  let version = toNumber(raw.saveVersion, 0, 1)
  if (!Number.isInteger(version) || version < 1 || version > SAVE_VERSION) return null

  let save = raw
  while (version < SAVE_VERSION) {
    const migrate = MIGRATIONS[version]
    if (!migrate) return null
    save = migrate(save)
    version += 1
  }
  return hydrate(save)
}

/** Returns false when storage is full or blocked. */
export function saveGame(state: GameState): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

/** Returns null when there is no usable save. */
export function loadGame(): GameState | null {
  let text: string | null
  try {
    text = localStorage.getItem(SAVE_KEY)
  } catch {
    return null
  }
  if (text === null) return null

  try {
    const state = migrateSave(JSON.parse(text))
    if (state) return state
  } catch {
    // Not JSON, or a migration failed. Back it up below.
  }
  try {
    localStorage.setItem(BACKUP_KEY, text)
  } catch {
    // Storage is full. Nothing more can be done.
  }
  return null
}
