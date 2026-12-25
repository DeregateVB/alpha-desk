import { BOSS_FREE_MOST, BOSS_LOG_LENGTH, MAX_SKILL, MIN_SKILL } from '../../data/config'
import { BOSS_POSTS, BOSS_REASONS, CEO_POST } from '../../data/bosses'
import type { Boss, BossChange, BossesState, BossReason, BossTeam } from '../../types/game'
import { isRecord, toNumber, toRecord } from './raw'

/** The people who run listed companies. Whoever is broken is left out, and somebody else gets the job. */

const POSTS: ReadonlySet<unknown> = new Set([CEO_POST, ...BOSS_POSTS.map(({ id }) => id)])
const SOURCES: readonly unknown[] = ['inside', 'new', 'free', 'poached']

function hydrateBoss(raw: unknown): Boss | null {
  const { id, name, skill, boldness, sinceTick, from } = toRecord(raw)
  if (typeof id !== 'string' || typeof name !== 'string') return null
  const last = toRecord(from)
  return {
    id,
    name,
    skill: Math.min(MAX_SKILL, toNumber(skill, MIN_SKILL, MIN_SKILL)),
    boldness: Math.min(1, toNumber(boldness, 0.5, 0)),
    sinceTick: toNumber(sinceTick, 0, 0),
    ...(typeof last.name === 'string' && { from: { name: last.name, salesAnnual: toNumber(last.salesAnnual, 0, 0) } }),
  }
}

function hydrateChange(raw: unknown): BossChange[] {
  const { tick, postId, name, before, reason, source, other } = toRecord(raw)
  if (typeof postId !== 'string' || !POSTS.has(postId)) return []
  if (typeof reason !== 'string' || !Object.hasOwn(BOSS_REASONS, reason)) return []
  if (typeof name !== 'string' && typeof before !== 'string') return []
  return [
    {
      tick: toNumber(tick, 0, 0),
      postId,
      name: typeof name === 'string' ? name : null,
      before: typeof before === 'string' ? before : null,
      reason: reason as BossReason,
      source: SOURCES.includes(source) ? (source as BossChange['source']) : null,
      ...(typeof other === 'string' && { other }),
    },
  ]
}

const toList = (raw: unknown): unknown[] => (Array.isArray(raw) ? raw : [])

export function hydrateBossTeam(raw: unknown): BossTeam | undefined {
  if (!isRecord(raw)) return undefined
  const ceo = hydrateBoss(raw.ceo)
  if (!ceo) return undefined
  const saved = toRecord(raw.team)
  return {
    ceo,
    team: Object.fromEntries(
      BOSS_POSTS.flatMap(({ id }) => {
        const boss = hydrateBoss(saved[id])
        return boss ? [[id, boss]] : []
      }),
    ),
    startSales: toNumber(raw.startSales, 0, 0),
    boardTick: toNumber(raw.boardTick, 0, 0),
    reviewTick: toNumber(raw.reviewTick, 0, 0),
    saves: Math.min(1, toNumber(raw.saves, 0, -1)),
    log: toList(raw.log).flatMap(hydrateChange).slice(0, BOSS_LOG_LENGTH),
  }
}

export function hydrateBosses(raw: unknown): BossesState {
  const { free, nextId } = toRecord(raw)
  return {
    free: toList(free)
      .flatMap((entry) => {
        const { boss: saved, postId, untilTick } = toRecord(entry)
        const boss = hydrateBoss(saved)
        return boss && typeof postId === 'string' && POSTS.has(postId) ? [{ boss, postId, untilTick: toNumber(untilTick, 0, 0) }] : []
      })
      .slice(0, BOSS_FREE_MOST),
    nextId: Math.floor(toNumber(nextId, 1, 1)),
  }
}
