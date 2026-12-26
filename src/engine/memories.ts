import {
  BIG_LOSS,
  BIG_WIN,
  DESK_JUDGMENT_SCALE,
  LEANING_STRENGTH,
  MAX_SKILL,
  MEMORIES_KEPT,
  MEMORY_CALM,
  MEMORY_CHARACTER,
  MEMORY_FULL,
  MEMORY_GONE,
  MEMORY_HALF_DAYS,
  MEMORY_HEART,
  MEMORY_INDUSTRY,
  MEMORY_PULL,
  TICKS_PER_DAY,
} from '../data/config'
import type { AssetDefinition, AssetId, DeskPosition, GameState, StaffMember, StockMemory, TradeMemory } from '../types/game'
import type { Leanings } from './decision'
import { getMarket } from './listings'
import { getSelfKnowledge } from './opinions'
import { getNature } from './person'
import { hashText, nextUniform } from './rng'
import { isFeatureOn } from './switches'

/**
 * What traders remember of a stock: a big loss or a big win of their own. It pulls at every later
 * decision about that stock and, less, about others of its industry. It is the leaning `memory`,
 * so it never forbids or forces anything. Only the few strongest stay, and they fade. What a stock is really worth has nothing to do with it.
 */

/** From 0 to 1: how strong it is after all that time. 0 once it is forgotten. */
function getLeft({ strength, tick }: StockMemory, now: number): number {
  const left = strength * 0.5 ** ((now - tick) / TICKS_PER_DAY / MEMORY_HALF_DAYS)
  return left >= MEMORY_GONE ? left : 0
}

/** Nothing below what counts as a big win or a big loss stays in mind. */
const getImpression = (gain: number): number =>
  gain >= BIG_WIN ? Math.min(1, gain / MEMORY_FULL.win) : gain <= -BIG_LOSS ? Math.min(1, -gain / MEMORY_FULL.loss) : 0

/** Once a trade is over. Each stock has one memory, and a stronger one takes its place. */
export function noteMemory(state: GameState, { traderId, assetId, costBasis, openedTick }: DeskPosition, profit: number): GameState {
  if (!isFeatureOn('memories') || !(costBasis > 0)) return state
  // A rule may have sold only a part of it, and it is not over yet.
  if (state.desk.positions.some((p) => p.traderId === traderId && p.assetId === assetId && p.openedTick === openedTick)) return state
  const gain = profit / costBasis
  const strength = getImpression(gain)
  if (strength === 0) return state
  const now = state.tick
  const mine = state.memories[traderId] ?? []
  const before = mine.find((memory) => memory.assetId === assetId)
  if (before && getLeft(before, now) > strength) return state
  const kept = [{ assetId, gain, strength, tick: now }, ...mine.filter((memory) => memory !== before && getLeft(memory, now) > 0)]
    .sort((a, b) => getLeft(b, now) - getLeft(a, now))
    .slice(0, MEMORIES_KEPT)
  return { ...state, memories: { ...state.memories, [traderId]: kept } }
}

/** From 0 to 1, by person: how much they take things to heart. It stays the same for life. */
const getHeart = (personId: string): number => nextUniform(hashText(`heart:${personId}`)).value

/** How much of what they remember still moves them. The best know that a stock does not remember them. */
function getFeeling(trader: StaffMember, isGood: boolean): number {
  const { bold = 0, comeback = 0 } = getNature(trader)
  const heart = MEMORY_HEART.least + (MEMORY_HEART.most - MEMORY_HEART.least) * getHeart(trader.id)
  // Whoever takes risks dreams of wins and shrugs off losses. Whoever cannot stand a loss, or runs from it, keeps it.
  const character = isGood ? 1 + MEMORY_CHARACTER * bold : 1 + MEMORY_CHARACTER * (Math.abs(comeback) - bold)
  return heart * Math.max(0, character) * (1 - (MEMORY_CALM * getSelfKnowledge(trader)) / MAX_SKILL)
}

/** What a memory pulls, from -1 for away from the stock to 1 for towards it. */
const getPull = (trader: StaffMember, memory: StockMemory, now: number): number =>
  Math.min(1, MEMORY_PULL * getFeeling(trader, memory.gain > 0) * getLeft(memory, now)) * Math.sign(memory.gain)

export function findMemory(state: GameState, traderId: string, assetId: AssetId): StockMemory | null {
  if (!isFeatureOn('memories')) return null
  const memory = state.memories[traderId]?.find((entry) => entry.assetId === assetId)
  return memory && getLeft(memory, state.tick) > 0 ? memory : null
}

export interface Reminder {
  memory: StockMemory
  /** What it does to the stock that reminds them, from -1 to 1. */
  pull: number
}

/** What comes to their mind when they look at a stock, the strongest first: that stock, or another one of its industry. */
export function getReminders(state: GameState, trader: StaffMember, def: Pick<AssetDefinition, 'id' | 'sector'>): Reminder[] {
  const mine = isFeatureOn('memories') ? state.memories[trader.id] : undefined
  if (!mine) return []
  const { byId } = getMarket(state)
  return mine
    .map((memory): Reminder => {
      const share = memory.assetId === def.id ? 1 : byId.get(memory.assetId)?.sector === def.sector ? MEMORY_INDUSTRY : 0
      return { memory, pull: share === 0 ? 0 : share * getPull(trader, memory, state.tick) }
    })
    .filter(({ pull }) => pull !== 0)
    .sort((a, b) => Math.abs(b.pull) - Math.abs(a.pull))
}

/** The lean of one stock for somebody whom it reminds of something. `side` is 1 to have it and -1 to sell it. */
export function getMemoryLeans(state: GameState, trader: StaffMember, def: Pick<AssetDefinition, 'id' | 'sector'>, side: 1 | -1): Leanings {
  const pull = getReminders(state, trader, def).reduce((sum, reminder) => sum + reminder.pull, 0)
  return pull === 0 ? {} : { memory: side * Math.min(1, Math.max(-1, pull)) }
}

/** For the story of a trade: what it reminded them of most. */
export function getRemembered(state: GameState, trader: StaffMember, def: Pick<AssetDefinition, 'id' | 'sector'>): TradeMemory | null {
  const memory = getReminders(state, trader, def)[0]?.memory
  if (!memory) return null
  const name = memory.assetId === def.id ? undefined : getMarket(state).byId.get(memory.assetId)?.name
  return { gain: memory.gain, ...(name && { name }) }
}

export interface MemoryView {
  assetId: AssetId
  name: string
  /** 0.2 = made 20% with it. */
  gain: number
  daysAgo: number
  /** What it adds to the stock in their eyes, as a share of its price. Below 0 after a loss. */
  pull: number
}

export interface MemoriesView {
  /** How they take it. */
  nature: string
  /** What moves them most comes first. */
  list: MemoryView[]
}

const HEARTS: readonly { from: number; text: string }[] = [
  { from: 0.67, text: 'Takes things to heart' },
  { from: 0.33, text: 'Does not forget a big day' },
  { from: 0, text: 'Lets go of things easily' },
]

/** Null for somebody with nothing on their mind. Stocks that have left the market are left out. */
export function getMemoriesView(state: GameState, trader: StaffMember): MemoriesView | null {
  const { byId } = getMarket(state)
  const list = (state.memories[trader.id] ?? []).flatMap(({ assetId }): MemoryView[] => {
    const memory = findMemory(state, trader.id, assetId)
    const name = byId.get(assetId)?.name
    if (!memory || !name) return []
    const pull = getPull(trader, memory, state.tick) * LEANING_STRENGTH * DESK_JUDGMENT_SCALE
    return [{ assetId, name, gain: memory.gain, daysAgo: (state.tick - memory.tick) / TICKS_PER_DAY, pull }]
  })
  if (list.length === 0) return null
  const heart = getHeart(trader.id)
  return { nature: HEARTS.find(({ from }) => heart >= from)?.text ?? '', list: list.sort((a, b) => Math.abs(b.pull) - Math.abs(a.pull)) }
}

/** For people who leave. */
export function forgetMemories(state: GameState, personId: string): GameState {
  const { [personId]: _gone, ...memories } = state.memories
  return { ...state, memories }
}
