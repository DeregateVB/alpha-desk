import { MAX_SKILL, MIN_SKILL } from '../../data/config'
import { INDUSTRIES_BY_ID } from '../../data/industries'
import { STARTUP_CUSTOMERS, STARTUP_PLACES, STARTUP_TOOLS } from '../../data/startup'
import type { Accounts, StartupOrder, StartupPerson, StartupResult, StartupState } from '../../types/game'
import { getBranches } from '../factory'
import { hydratePotential } from './people'
import { complete, isRecord, toNumber, toRecord, toShare } from './raw'

/** The small beginning of the player's company. */

/** Null without its money, its industry or anybody who works there. */
export function hydrateStartup(raw: unknown, accounts: Accounts): StartupState | null {
  const saved = toRecord(raw)
  const industry = INDUSTRIES_BY_ID.get(String(saved.industryId))
  const accountId = String(saved.accountId)
  const toText = (value: unknown) => (typeof value === 'string' ? value : '')
  const people = (Array.isArray(saved.people) ? saved.people : []).flatMap((entry): StartupPerson[] => {
    const { id, name, skill, speed, care, share, learning, potential, order, done } = toRecord(entry)
    if (typeof id !== 'string' || typeof name !== 'string') return []
    return [
      complete<StartupPerson>({
        id,
        name,
        skill: Math.min(MAX_SKILL, toNumber(skill, MIN_SKILL, MIN_SKILL)),
        speed: toNumber(speed, 1, 0.1),
        care: toNumber(care, 0),
        share: toShare(share, 0.3),
        learning: learning === undefined ? undefined : toNumber(learning, 1, 0),
        potential: hydratePotential(potential),
        order: isRecord(order)
          ? complete<StartupOrder>({
              customer: toText(order.customer),
              item: toText(order.item),
              price: toNumber(order.price, 0, 0),
              chance: toShare(order.chance, 0.5),
              startTick: toNumber(order.startTick, 0, 0),
              readyTick: toNumber(order.readyTick, 0, 0),
              nextTick: toNumber(order.nextTick, 0, 0),
              isPaid: order.isPaid === true,
            })
          : null,
        done: toNumber(done, 0, 0),
      }),
    ]
  })
  if (!industry || people.length === 0 || !Object.hasOwn(accounts, accountId)) return null
  const branches = getBranches(industry)
  return complete<StartupState>({
    accountId,
    name: toText(saved.name),
    industryId: industry.id,
    productId: (branches.find(({ goodId }) => goodId === saved.productId) ?? branches[0]).goodId,
    placeId: (STARTUP_PLACES.find(({ id }) => id === saved.placeId) ?? STARTUP_PLACES[0]).id,
    customerId: (STARTUP_CUSTOMERS.find(({ id }) => id === saved.customerId) ?? STARTUP_CUSTOMERS[0]).id,
    toolIds: STARTUP_TOOLS.filter(({ id }) => Array.isArray(saved.toolIds) && saved.toolIds.includes(id)).map(({ id }) => id),
    people,
    known: toShare(saved.known, 0),
    rngState: toNumber(saved.rngState, 1, 0) >>> 0,
    results: (Array.isArray(saved.results) ? saved.results : []).filter(isRecord).map((entry) =>
      complete<StartupResult>({
        tick: toNumber(entry.tick, 0, 0),
        personName: toText(entry.personName),
        customer: toText(entry.customer),
        item: toText(entry.item),
        isGood: entry.isGood === true,
        profit: toNumber(entry.profit, 0, 0),
      }),
    ),
  })
}
