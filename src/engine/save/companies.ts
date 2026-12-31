import { CHRONICLE_LENGTH, MAX_QUALITY, MAX_SKILL, MIN_SKILL } from '../../data/config'
import { findOption } from '../../data/eventChoices'
import { GOODS_BY_ID } from '../../data/goods'
import { VISIT_KINDS } from '../../data/groupVisits'
import { MANAGEMENT_POSTS } from '../../data/management'
import { MINES_BY_ID } from '../../data/mines'
import { WORKER_TIERS } from '../../data/workers'
import type {
  BrandState,
  ChronicleEntry,
  CompanyId,
  CompanyLeader,
  CompanyState,
  DepartmentState,
  ExtraMoneyState,
  GroupVisit,
  ManagementState,
  MineClaim,
  ProductLine,
  SupplyContract,
  VisitTaskId,
  Workforce,
} from '../../types/game'
import { createBrand } from '../brand'
import { createCompanies } from '../company'
import { DEPARTMENTS } from '../departments'
import type { Market } from '../listings'
import { CEO_ROLE } from '../management'
import { isValidContractLimit } from '../materials'
import { dropBrokenOwners } from '../ownership'
import { hasManager } from '../plants'
import { createWorkers } from '../workforce'
import { hydrateFactory, hydrateKeyPeople, hydrateKeyPerson } from './factory'
import { complete, isRecord, toNumber, toRecord } from './raw'
import { hydrateBossTeam } from './bosses'
import type { RawRecord } from './raw'

/** Companies of all kinds. */

/** Drops products that no longer exist. A company left without any keeps its default. */
function hydrateLines(raw: unknown, fallback: ProductLine[]): ProductLine[] {
  const toLevel = (value: unknown, or: number) =>
    Math.min(MAX_QUALITY, Math.floor(toNumber(value, or, 1)))
  const lines = (Array.isArray(raw) ? raw : []).flatMap((entry): ProductLine[] => {
    const { goodId, share, quality, aim, technology, suppliers, demandShare, netMargin } = toRecord(entry)
    if (typeof goodId !== 'string' || !GOODS_BY_ID.has(goodId)) return []
    return [
      complete<ProductLine>({
        goodId,
        share: toNumber(share, 0, 0),
        quality: toLevel(quality, 1),
        aim: Number.isFinite(aim) ? toLevel(aim, 1) : undefined,
        technology: toLevel(technology, 1),
        demandShare: Number.isFinite(demandShare) ? toNumber(demandShare, 0, 0) : undefined,
        netMargin: Number.isFinite(netMargin) ? Number(netMargin) : undefined,
        suppliers: Object.fromEntries(
          Object.entries(toRecord(suppliers)).filter(
            (link): link is [string, string] => typeof link[1] === 'string',
          ),
        ),
      }),
    ]
  })
  const total = lines.reduce((sum, { share }) => sum + share, 0)
  if (total <= 0) return fallback
  // Leaves sound shares exactly as they are.
  if (Math.abs(total - 1) < 1e-9) return lines
  return lines.map((line) => ({ ...line, share: line.share / total }))
}

/**
 * Every stock has a company. Others, such as one the player founded, are described
 * by the save alone.
 */
/**
 * A stock that an update added knows as much as most others by now. Otherwise the makers
 * of a new part would hold back everyone who needs it.
 */
function catchUpNewStocks(companies: Record<CompanyId, CompanyState>, saved: RawRecord): void {
  const known = Object.values(saved).flatMap((entry) =>
    hydrateLines(toRecord(entry).lines, []).map(({ technology }) => technology),
  )
  if (known.length === 0) return
  const usual = Math.max(1, Math.round(known.reduce((sum, level) => sum + level, 0) / known.length))
  for (const [id, company] of Object.entries(companies)) {
    if (Object.hasOwn(saved, id)) continue
    const lines = company.lines.map((line) => ({ ...line, quality: usual, technology: usual }))
    companies[id] = { ...company, lines }
  }
}

export function hydrateCompanies(raw: unknown, { stocks }: Market): Record<CompanyId, CompanyState> {
  const saved = toRecord(raw)
  const companies = createCompanies(stocks)
  catchUpNewStocks(companies, saved)
  for (const [id, entry] of Object.entries(saved)) {
    const { name, ownerId, revenueAnnual, netMargin, demandAnnual, leader, strain, trust } = toRecord(entry)
    const { lines, workers, departments, lossDays, fixedCostsAnnual, factory } = toRecord(entry)
    const { management, groupIncome, mine, claims, contracts, contractLimit, contractsSaved, brand, visits, origin, trade, bosses } = toRecord(entry)
    const listed = Object.hasOwn(companies, id) ? companies[id] : undefined
    if (!listed && typeof name !== 'string') continue
    const revenue = toNumber(revenueAnnual, listed?.revenueAnnual ?? 0, 0)
    companies[id] = complete<CompanyState>({
      name: listed?.name ?? String(name),
      ownerId: typeof ownerId === 'string' ? ownerId : null,
      revenueAnnual: revenue,
      netMargin: toNumber(netMargin, listed?.netMargin ?? 0),
      demandAnnual: toNumber(demandAnnual, revenue, 0),
      leader: isRecord(leader) ? hydrateLeader(leader) : null,
      strain: toNumber(strain, 0, 0),
      trust: Math.min(1, toNumber(trust, 1, 0)),
      lines: hydrateLines(lines, listed?.lines ?? []),
      workers: isRecord(workers) ? hydrateWorkers(workers) : null,
      departments: hydrateDepartments(departments, isRecord(factory) && hasManager(hydrateFactory(factory))),
      lossDays: Math.floor(toNumber(lossDays, 0, 0)),
      fixedCostsAnnual: toNumber(fixedCostsAnnual, 0, 0) || undefined,
      factory: isRecord(factory) ? hydrateFactory(factory) : undefined,
      bosses: hydrateBossTeam(bosses),
      management: hydrateManagement(management),
      groupIncome: isRecord(groupIncome)
        ? {
            profit: toNumber(groupIncome.profit, 0),
            supply: toNumber(groupIncome.supply, 0),
            contracts: toNumber(groupIncome.contracts, 0),
            swing: toNumber(groupIncome.swing, 0),
          }
        : undefined,
      mine:
        isRecord(mine) && typeof mine.typeId === 'string'
          ? { typeId: mine.typeId, left: mine.left === null ? null : toNumber(mine.left, 0, 0) }
          : undefined,
      trade: isRecord(trade) ? { lateAnnual: toNumber(trade.lateAnnual, 0), swing: toNumber(trade.swing, 0) } : undefined,
      brand: isRecord(brand) ? hydrateBrand(brand) : undefined,
      origin: hydrateOrigin(origin),
      chronicle: hydrateChronicle(toRecord(entry).chronicle),
      claims: Array.isArray(claims) ? hydrateClaims(claims) : undefined,
      contracts: Array.isArray(contracts) ? hydrateContracts(contracts) : undefined,
      contractLimit:
        contractLimit === null || (typeof contractLimit === 'number' && isValidContractLimit(contractLimit))
          ? contractLimit
          : undefined,
      contractsSaved: toNumber(contractsSaved, 0) || undefined,
      visits: Array.isArray(visits) ? hydrateVisits(visits) : undefined,
      eventAnswer: hydrateEventAnswer(toRecord(entry).eventAnswer),
    })
  }
  return dropBrokenOwners(companies)
}

function hydrateOrigin(raw: unknown): CompanyState['origin'] {
  const { id, founder, other, tick } = toRecord(raw)
  if (typeof id !== 'string' || typeof founder !== 'string') return undefined
  return { id, founder, ...(typeof other === 'string' && { other }), tick: toNumber(tick, 0, 0) }
}

function hydrateChronicle(raw: unknown): CompanyState['chronicle'] {
  const entries = (Array.isArray(raw) ? raw : []).flatMap((entry): ChronicleEntry[] => {
    const { kind, label, tick } = toRecord(entry)
    return typeof kind === 'string' && typeof label === 'string' ? [{ kind, label, tick: toNumber(tick, 0, 0) }] : []
  })
  return entries.length > 0 ? entries.slice(0, CHRONICLE_LENGTH) : undefined
}

/** An option that is gone ends right away. */
function hydrateEventAnswer(raw: unknown): CompanyState['eventAnswer'] {
  const { choiceId, optionId } = toRecord(raw)
  if (typeof choiceId !== 'string' || typeof optionId !== 'string') return undefined
  return findOption(choiceId, optionId) && { choiceId, optionId }
}

/** Drops kinds of visits that are gone. */
const hydrateVisits = (saved: unknown[]): GroupVisit[] =>
  saved.flatMap((entry): GroupVisit[] => {
    const { taskId, personId, name, fromName, untilTick, strength, saved: money, isOver } = toRecord(entry)
    if (typeof taskId !== 'string' || !Object.hasOwn(VISIT_KINDS, taskId)) return []
    if (typeof personId !== 'string' || typeof name !== 'string') return []
    return [
      complete<GroupVisit>({
        taskId: taskId as VisitTaskId,
        personId,
        name,
        fromName: typeof fromName === 'string' ? fromName : '',
        untilTick: toNumber(untilTick, 0, 0),
        strength: Math.min(VISIT_KINDS[taskId as VisitTaskId].most, toNumber(strength, 0, 0)),
        saved: toNumber(money, 0, 0),
        isOver: isOver === true,
      }),
    ]
  })

/** Drops permits for places that no longer exist. */
function hydrateClaims(raw: unknown[]): MineClaim[] {
  return raw.flatMap((entry): MineClaim[] => {
    const { id, typeId, permitTick } = toRecord(entry)
    if (typeof id !== 'number' || typeof typeId !== 'string' || !MINES_BY_ID.has(typeId)) return []
    return [{ id, typeId, permitTick: toNumber(permitTick, 0, 0) }]
  })
}

function hydrateContracts(raw: unknown[]): SupplyContract[] {
  return raw.flatMap((entry): SupplyContract[] => {
    const { goodId, supplierId, volumeAnnual, price, endTick } = toRecord(entry)
    if (typeof goodId !== 'string' || typeof supplierId !== 'string') return []
    return [
      {
        goodId,
        supplierId,
        volumeAnnual: toNumber(volumeAnnual, 0, 0),
        price: toNumber(price, 1, 0),
        endTick: toNumber(endTick, 0, 0),
      },
    ]
  })
}

/** Without a sound CEO there is no team. */
function hydrateManagement(raw: unknown): ManagementState | undefined {
  const { ceo: savedCeo, team, reviewTick, rngState, paidMultiple, extraMoney } = toRecord(raw)
  const ceo = hydrateKeyPerson(savedCeo, CEO_ROLE)
  if (!ceo) return undefined
  return complete<ManagementState>({
    ceo,
    team: hydrateKeyPeople(team, MANAGEMENT_POSTS),
    reviewTick: toNumber(reviewTick, 0, 0),
    rngState: toNumber(rngState, 1, 0) >>> 0,
    paidMultiple: toNumber(paidMultiple, 0, 0) || undefined,
    extraMoney: isRecord(extraMoney) ? hydrateExtraMoney(extraMoney) : undefined,
  })
}

function hydrateExtraMoney({ share, fund, knowHow, lastUse }: RawRecord): ExtraMoneyState {
  const { useId, amount } = toRecord(lastUse)
  return {
    share: Math.min(1, toNumber(share, 0, 0)),
    fund: toNumber(fund, 0, 0),
    knowHow: toNumber(knowHow, 0, 0),
    lastUse: typeof useId === 'string' ? { useId, amount: toNumber(amount, 0, 0) } : null,
  }
}

const hydrateLeader = ({ skill, boldness, isLater }: RawRecord): CompanyLeader => ({
  skill: Math.min(MAX_SKILL, toNumber(skill, MIN_SKILL, MIN_SKILL)),
  boldness: Math.min(1, toNumber(boldness, 0, 0)),
  ...(isLater === true && { isLater: true as const }),
})

/** People of a tier that no longer exists count as newly hired. */
function hydrateWorkers(saved: RawRecord): Workforce {
  const workers = createWorkers(0)
  for (const [id, value] of Object.entries(saved)) {
    const tierId = Object.hasOwn(workers, id) ? id : WORKER_TIERS[0].id
    workers[tierId] = (workers[tierId] ?? 0) + Math.floor(toNumber(value, 0, 0))
  }
  return workers
}

function hydrateBrand({ level, usual, effort }: Record<string, unknown>): BrandState {
  const plain = createBrand()
  return {
    level: Math.min(100, toNumber(level, plain.level, 1)),
    usual: Math.min(100, toNumber(usual, plain.usual, 1)),
    effort: toNumber(effort, plain.effort, 0),
  }
}

/** A factory with a manager has every department, also those added after the save. */
function hydrateDepartments(raw: unknown, isComplete: boolean): CompanyState['departments'] {
  const saved = toRecord(raw)
  const departments: CompanyState['departments'] = {}
  for (const { id } of DEPARTMENTS) {
    if (!isRecord(saved[id]) && !isComplete) continue
    const { skill, budgetAnnual, fund, effort } = toRecord(saved[id])
    departments[id] = complete<DepartmentState>({
      skill: Math.min(MAX_SKILL, toNumber(skill, MIN_SKILL, MIN_SKILL)),
      budgetAnnual: toNumber(budgetAnnual, 0, 0),
      fund: toNumber(fund, 0, 0),
      effort: Number.isFinite(effort) ? toNumber(effort, 1, 0) : undefined,
    })
  }
  return departments
}
