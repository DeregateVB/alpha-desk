import { ORIGINS, ORIGINS_BY_ID } from '../data/origins'
import { CLOSED_REMEMBERED_TICKS, GIANT_REVENUE, SPIN_OFF_SALES, SPIN_OFF_SHARE } from '../data/config'
import { FIRST_NAMES, LAST_NAMES } from '../data/recruits'
import type {
  CompanyId,
  CompanyOrigin,
  CompanyState,
  GameState,
  GoodDefinition,
  OriginDefinition,
  OriginNeed,
} from '../types/game'
import { isFeatureOn } from './switches'

/**
 * Where new companies come from. A story is never made up afterwards: it follows from what
 * is true in the world on that day, such as a company that has just closed, and it changes
 * how the new one starts.
 */

type World = Pick<GameState, 'companies' | 'listings' | 'tick'>

/** Another company in a story. Without an id it is gone. */
interface Other {
  name: string
  id?: CompanyId
}

/** Who could play the other part of a story today. Null: nobody, so it cannot happen. */
const FIND_OTHER: Readonly<Record<OriginNeed, (world: World, good: GoodDefinition) => Other | null>> = {
  closed: ({ listings, tick }, { sector }) =>
    Object.values(listings.removed).findLast(
      ({ closed }) =>
        closed && closed.sector === sector && tick - closed.tick <= CLOSED_REMEMBERED_TICKS,
    ) ?? null,
  giant: ({ companies }, { id: goodId }) => {
    let largest: (Other & { revenueAnnual: number }) | null = null
    for (const [id, { name, factory, lines, revenueAnnual }] of Object.entries(companies)) {
      // A factory cannot give up lines like that, whoever owns it.
      if (factory || lines[0]?.goodId !== goodId || revenueAnnual < GIANT_REVENUE) continue
      if (revenueAnnual > (largest?.revenueAnnual ?? 0)) largest = { id, name, revenueAnnual }
    }
    return largest
  },
}

export interface Beginning {
  origin: CompanyOrigin
  starts: OriginDefinition['starts']
  /** The company that a part is split off from. */
  parentId?: CompanyId
}

/** Null while the feature is off: then everyone starts in the same way. */
export function chooseBeginning(world: World, good: GoodDefinition, roll: () => number): Beginning | null {
  const [pick, first, last] = [roll(), roll(), roll()]
  if (!isFeatureOn('origins')) return null
  // The companies of the first day are older than anything that has happened.
  const options = ORIGINS.flatMap((definition) => {
    if (!definition.needs) return { definition, other: null }
    const other = world.tick > 0 ? FIND_OTHER[definition.needs](world, good) : null
    return other ? { definition, other } : []
  })
  let left = pick * options.reduce((sum, { definition }) => sum + definition.weight, 0)
  const chosen = options.find(({ definition }) => (left -= definition.weight) < 0)
  if (!chosen) return null
  const { definition, other } = chosen
  const choose = (names: readonly string[], value: number) => names[Math.floor(value * names.length)] ?? ''
  return {
    origin: {
      id: definition.id,
      founder: `${choose(FIRST_NAMES, first)} ${choose(LAST_NAMES, last)}`,
      ...(other && { other: other.name }),
      tick: world.tick,
    },
    starts: definition.starts,
    ...(other?.id !== undefined && { parentId: other.id }),
  }
}

/** Takes a part of a company out of it, with its customers. */
export function splitOff(parent: CompanyState): { parent: CompanyState; salesAnnual: number } {
  const salesAnnual = Math.min(SPIN_OFF_SALES, SPIN_OFF_SHARE * parent.revenueAnnual)
  const kept = 1 - salesAnnual / parent.revenueAnnual
  return {
    parent: {
      ...parent,
      revenueAnnual: parent.revenueAnnual * kept,
      demandAnnual: parent.demandAnnual * kept,
    },
    salesAnnual,
  }
}

export interface CompanyStory {
  headline: string
  text: string
  clue: string
  /** Null for a company that is older than the game. */
  tick: number | null
}

/** Null for a company without a known story, such as one from the start or an older save. */
export function getStory({ origin }: CompanyState): CompanyStory | null {
  const definition = origin && ORIGINS_BY_ID.get(origin.id)
  if (!definition) return null
  const fill = (text: string) =>
    text.replaceAll('{founder}', origin.founder).replaceAll('{other}', origin.other ?? 'another company')
  return {
    headline: fill(definition.headline),
    text: fill(definition.story),
    clue: definition.clue,
    tick: origin.tick > 0 ? origin.tick : null,
  }
}
