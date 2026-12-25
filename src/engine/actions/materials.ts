import { CONTRACT_LIMITS, LOGISTICS_FIRM_FEE, TICKS_PER_DAY } from '../../data/config'
import { MINES_BY_ID } from '../../data/mines'
import type { CompanyId, CompanyState, GameState, GoodId } from '../../types/game'
import { getMainCompany } from '../factory'
import { createLogisticsFirm, getLogisticsFirmPlan } from '../logisticsFirm'
import { createContract, createMine, getContractOffers, getMineCost, isValidContractLimit } from '../materials'
import { getSupplies, withSupplier } from '../subsidiaries'
import { isFeatureOn, isOn } from '../switches'
import type { ActionResult } from './shared'
import { changeFactory, changeMain, fail, NO_COMPANY, OFF, pay } from './shared'

/** Raw materials, mines and the own logistics firm. */

/** Buys a raw material at a fixed price for a while, from a company that offers it. */
export function signContract(state: GameState, goodId: GoodId, supplierId: CompanyId): ActionResult {
  if (!isFeatureOn('materials')) return fail(OFF)
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  const offer = getContractOffers(state, main.company, goodId).find(
    (entry) => entry.supplierId === supplierId,
  )
  if (!offer) return fail('This company makes no offer right now.')
  const contracts = [...(main.company.contracts ?? []), createContract(offer, state.tick)]
  return changeMain(state, (company) => ({ ...company, contracts }))
}

/** Lets contracts be signed at up to `limit` percent of the normal price. Null leaves it to the player. */
export function setContractLimit(state: GameState, limit: number | null): ActionResult {
  if (!isFeatureOn('materials')) return fail(OFF)
  if (limit !== null && !isValidContractLimit(limit)) {
    return fail(`Pick between ${CONTRACT_LIMITS.min}% and ${CONTRACT_LIMITS.max}%.`)
  }
  return changeMain(state, (company) => ({ ...company, contractLimit: limit }))
}

export function applyForMine(state: GameState, typeId: string): ActionResult {
  if (!(isFeatureOn('materials') && isOn('mine', typeId))) return fail(OFF)
  const main = getMainCompany(state)
  const type = MINES_BY_ID.get(typeId)
  if (!main) return fail(NO_COMPANY)
  if (!type) return fail('Unknown kind of mine.')
  const claims = main.company.claims ?? []
  if (claims.some((claim) => claim.typeId === typeId)) return fail('You already have a permit for one.')
  const paid = pay(state, main.id, type.permitFee, 'Your company does not have enough cash.')
  if (!paid.ok) return paid
  // At the start of a day, when permits arrive.
  const permitTick = (Math.ceil(state.tick / TICKS_PER_DAY) + type.permitDays) * TICKS_PER_DAY
  const id = Math.max(0, ...claims.map((claim) => claim.id)) + 1
  return changeMain(paid.state, (company) => ({
    ...company,
    claims: [...claims, { id, typeId, permitTick }],
  }))
}

/** Buys from a new subsidiary what nobody else is chosen for yet. */
const buyFromNew = (main: CompanyState, id: CompanyId, company: CompanyState): CompanyState =>
  getSupplies(main, company).reduce(
    (owner, { goodId }) =>
      owner.lines.some(({ suppliers }) => Object.hasOwn(suppliers, goodId)) ||
      owner.contracts?.some((contract) => contract.goodId === goodId)
        ? owner
        : withSupplier(owner, goodId, id),
    main,
  )

/** Builds what a permit allows. It is a subsidiary from the first day, with a CEO of its own. */
export function openMine(state: GameState, claimId: number): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  const { claims: before = [] } = main.company
  const claim = before.find(({ id }) => id === claimId)
  const type = claim && MINES_BY_ID.get(claim.typeId)
  if (!claim || !type) return fail('Unknown permit.')
  if (claim.permitTick > state.tick) return fail('The permit has not arrived yet.')
  const paid = pay(state, main.id, getMineCost(state, type), 'Your company does not have enough cash.')
  if (!paid.ok) return paid
  const id = `mine-${state.tick}-${claimId}`
  const mine = createMine(state, type, id, getMineCost(state, type))
  const claims = before.filter((entry) => entry !== claim)
  const { claims: _before, ...rest } = main.company
  const linked = buyFromNew(rest, id, mine)
  const owner = claims.length > 0 ? { ...linked, claims } : linked
  const companies = { ...paid.state.companies, [id]: { ...mine, ownerId: main.id } }
  return changeMain({ ...paid.state, companies }, () => owner)
}

/** Turns all own trucks into a subsidiary that also ships for others. */
export function foundLogisticsFirm(state: GameState): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  const { trucks, problem } = getLogisticsFirmPlan(state)
  if (problem) return fail(problem)
  const paid = changeFactory(state, LOGISTICS_FIRM_FEE, (factory) => ({
    ...factory,
    fleet: { trucks: 0, limit: 0 },
  }))
  if (!paid.ok) return paid
  const id = `logistics-${state.tick}`
  const firm = createLogisticsFirm(state, id, trucks)
  const companies = { ...paid.state.companies, [id]: { ...firm, ownerId: main.id } }
  return changeMain({ ...paid.state, companies }, (company) => buyFromNew(company, id, firm))
}
