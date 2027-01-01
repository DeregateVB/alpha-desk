import { SKILL_STEPS } from '../../data/skillTrees'
import { readLine } from '../skillLines'
import { getUsualPlan } from '../skillTree'
import type { RawRecord } from './raw'
import { isRecord, toNumber, toRecord } from './raw'

/** Turns saves of older versions into the newest one. */

/**
 * `MIGRATIONS[n]` turns a version n save into version n + 1. Only needed when
 * existing data changes shape: new slices get defaults from `hydrate`.
 */
export const MIGRATIONS: Readonly<Record<number, (save: RawRecord) => RawRecord>> = {
  // Version 11 adds raw materials and staff who run house rules. Both start from their defaults.
  10: (save) => ({ ...save, saveVersion: 11 }),
  // Version 10 lets skills go past 99. No data changes shape, so a version 9 game goes on as it was.
  9: (save) => ({ ...save, saveVersion: 10 }),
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
  // Version 4 adds automation. The placeholder list before it was never filled.
  3: (save) => {
    const { automationRules: _unused, ...rest } = save
    return {
      ...rest,
      saveVersion: 4,
      automation: { rules: [], log: [], checkProgress: 0, dividendCash: 0 },
    }
  },
  // Version 5 moves the one pot of money into the trading firm's account, so
  // that later businesses can have their own. DRIP and dividends move along.
  4: (save) => {
    const { cash, holdings, upkeep, stats, ...rest } = save
    const { dividendCash, ...automation } = toRecord(save.automation)
    const assets: RawRecord = {}
    const accruedDividends: RawRecord = {}
    const drip: RawRecord = {}
    for (const [id, value] of Object.entries(toRecord(save.assets))) {
      const { accruedDividend, dripEnabled, ...asset } = toRecord(value)
      assets[id] = asset
      accruedDividends[id] = accruedDividend
      drip[id] = dripEnabled
    }
    const firm = {
      cash,
      holdings,
      accruedDividends,
      drip,
      sweepableDividends: dividendCash,
      upkeep,
      stats,
    }
    return { ...rest, saveVersion: 5, assets, automation, accounts: { firm } }
  },
  // Version 6 gives every plant its own team. The one team of a factory moves to the
  // plant with the most lines, except for those who serve the whole company.
  5: (save) => {
    const companies: RawRecord = {}
    for (const [id, value] of Object.entries(toRecord(save.companies))) {
      const company = toRecord(value)
      companies[id] = isRecord(company.factory)
        ? { ...company, factory: moveTeamToPlant(company.factory) }
        : value
    }
    return { ...save, saveVersion: 6, companies }
  },
  // Version 7 has one switch for all dividends of an account, and everyone has a skill plan.
  // Whoever had none and has learned nothing yet gets the usual one.
  6: (save) => {
    const accounts: RawRecord = {}
    for (const [id, value] of Object.entries(toRecord(save.accounts))) {
      const { drip, ...account } = toRecord(value)
      const choices = toRecord(drip)
      const held = Object.keys(toRecord(account.holdings))
      const reinvested = held.filter((assetId) => choices[assetId] === true)
      accounts[id] = { ...account, reinvestsDividends: reinvested.length * 2 > held.length }
    }
    const { staff, companies, ...rest } = save
    return {
      ...rest,
      saveVersion: 7,
      accounts,
      staff: dropUnusedPlans(staff),
      companies: dropUnusedPlans(companies),
    }
  },
  // Version 8 leaves skill points to the player at first. Whoever still has the plan that
  // everybody got before is asked about it, and what they have learned stays. CEOs and people
  // hired by leaders go on by themselves.
  7: (save) => {
    const companies: RawRecord = {}
    for (const [id, value] of Object.entries(toRecord(save.companies))) {
      const company = toRecord(value)
      companies[id] = isRecord(company.factory) ? { ...company, factory: dropUsualPlans(company.factory) } : value
    }
    // A plan for a whole role is the player's own choice.
    const chosen = toRecord(save.skillPlans)
    const staff = (Array.isArray(save.staff) ? save.staff : []).map((member) =>
      Array.isArray(chosen[String(toRecord(member).role)]) ? member : dropUsualPlans(member),
    )
    return { ...save, saveVersion: 8, staff, companies }
  },
  // Version 9 lets clients bring what the firm can handle. Before, some offered many times that.
  8: (save) => ({
    ...save,
    saveVersion: 9,
    clients: isRecord(save.clients) ? { ...save.clients, offers: [], nextArrivalTick: 0 } : save.clients,
  }),
}

/** Looks for people at any depth, because a company has them in many places. */
function dropUnusedPlans(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(dropUnusedPlans)
  if (!isRecord(value)) return value
  const { skillPlan, perks } = value
  const isUnused =
    Array.isArray(skillPlan) && skillPlan.length === 0 && Array.isArray(perks) && !perks.some((id) => STEP_IDS.has(id))
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !(isUnused && key === 'skillPlan'))
      .map(([key, entry]) => [key, dropUnusedPlans(entry)]),
  )
}

/** The first branches of the job in this order, with or without the skill line, is what nobody chose. */
function dropUsualPlans(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(dropUsualPlans)
  if (!isRecord(value)) return value
  const entries = Object.entries(value).map(([key, entry]) => [key, dropUsualPlans(entry)])
  const { role, perks, line, skillPlan } = value
  if (typeof role !== 'string' || !Array.isArray(perks)) return Object.fromEntries(entries)
  const usual = [null, readLine(line)].map((known) => getUsualPlan({ role, line: known }).join())
  const isUsual = !Array.isArray(skillPlan) || usual.includes(skillPlan.join())
  return { ...Object.fromEntries(entries), ...(isUsual && { skillPlan: [] }) }
}

export const STEP_IDS: ReadonlySet<unknown> = new Set(SKILL_STEPS.map(({ id }) => id))

function moveTeamToPlant({ manager, keyPeople, ...factory }: RawRecord): RawRecord {
  const { floor, hiring, ...others } = toRecord(keyPeople)
  const sites = (Array.isArray(factory.sites) ? factory.sites : []).map(toRecord)
  const most = Math.max(...sites.map(({ lines }) => toNumber(lines, 0)))
  const main = sites.find(({ lines }) => toNumber(lines, 0) === most)
  const team = { manager, keyPeople: { floor, hiring } }
  return {
    ...factory,
    keyPeople: others,
    sites: sites.map((site) => (site === main ? { ...site, team } : site)),
  }
}
