import { NEWS_LENGTH, TICKS_PER_DAY } from '../data/config'
import { REGIMES_BY_ID } from '../data/regimes'
import type {
  EventEffect,
  EventTarget,
  GameEventDefinition,
  GameState,
  JournalEntry,
  JournalKind,
  NewsTip,
  StockDefinition,
  TipRecord,
} from '../types/game'
import { getEventDefinition, isHit } from './events'
import { getReportTone } from './investors'
import { getAssetLabel, getMarket } from './listings'

/**
 * What the player gets to see of events. It shows who is hit and which way, but
 * never how strong an event is or how much of it is still to come. For that there is
 * only the opinion of the player's analysts, who can be wrong.
 */

export type NewsTone = 'up' | 'down' | 'mixed'

export interface NewsImpact {
  targetName: string
  tone: NewsTone
  swingsMore: boolean
  /** It changes the business itself, and not only the mood. */
  changesBusiness: boolean
}

export interface ActiveNews {
  id: number
  title: string
  description: string
  targetName: string
  tone: NewsTone
  impacts: NewsImpact[]
  daysLeft: number
  /** Stocks the firm holds that this hits. */
  held: { ticker: string; value: number }[]
  opinions: NewsOpinion[]
}

/** What an analyst thinks of a story. */
export interface NewsOpinion {
  analystId: string
  analystName: string
  verdict: string
}

/** A story that only the player's analysts talk about. Nobody can know yet if it is true. */
export interface EarlyNews {
  key: string
  title: string
  targetName: string
  tone: NewsTone
  daysAgo: number
  opinion: NewsOpinion
  /** How often this analyst was right about such stories. */
  record: TipRecord
}

export interface PastNews {
  key: string
  title: string
  /** Null for news that has no target, such as a new regime. */
  targetName: string | null
  tone: NewsTone
  daysAgo: number
}

const MARKET_NAME = 'Whole market'

/** A target id of the journal: null, a sector or an asset. */
const getNameOfId = (state: GameState, id: string | null): string =>
  id === null ? MARKET_NAME : getAssetLabel(state, id).name

function getTargetName(state: GameState, target: EventTarget): string {
  switch (target.reach) {
    case 'market':
      return MARKET_NAME
    case 'sector':
      return target.sector
    case 'company':
      return getNameOfId(state, target.assetId)
  }
}

function getTone({ priceMove = 0, revenueMult = 1, marginMult = 1 }: EventEffect): NewsTone {
  const push = priceMove + Math.log(revenueMult * marginMult)
  if (push === 0) return 'mixed'
  return push > 0 ? 'up' : 'down'
}

/** The first effect sets the tone of the whole story. */
export const getStoryTone = (definition: GameEventDefinition | undefined): NewsTone =>
  definition?.effects[0] ? getTone(definition.effects[0]) : 'mixed'

/** Below or above these, a story is unusual. Strength 1 is normal. */
const USUAL_STRENGTH = [0.85, 1.15] as const

function getOpinion(state: GameState, { analystId, strength }: NewsTip): NewsOpinion {
  const [low, high] = USUAL_STRENGTH
  return {
    analystId,
    analystName: state.staff.find(({ id }) => id === analystId)?.name ?? '',
    verdict:
      strength < low
        ? 'smaller than it sounds'
        : strength > high
          ? 'bigger than it sounds'
          : 'about as big as it sounds',
  }
}

/** What analysts hear before everyone else, newest first. True or not, it reads the same. */
export function getEarlyNews(state: GameState): EarlyNews[] {
  return state.tips.tips
    .filter((tip) => !tip.isPublic)
    .toReversed()
    .flatMap((tip) => {
      const definition = getEventDefinition(tip.eventId)
      if (!definition) return []
      const targetName = getTargetName(state, tip.target)
      return {
        key: `${tip.analystId}-${tip.eventId}-${targetName}-${tip.heardTick}`,
        title: definition.name,
        targetName,
        tone: getStoryTone(definition),
        daysAgo: Math.floor((state.tick - tip.heardTick) / TICKS_PER_DAY),
        opinion: getOpinion(state, tip),
        record: state.tips.records[tip.analystId] ?? { right: 0, wrong: 0 },
      }
    })
}

/** Events that run now, newest first. With `about`, only those that hit that stock. */
export function getActiveNews(state: GameState, about?: StockDefinition): ActiveNews[] {
  const { holdings } = state.accounts.firm
  return state.events.active.toReversed().flatMap((event) => {
    const definition = getEventDefinition(event.eventId)
    if (!definition) return []
    const targets = definition.effects.map((effect) => effect.on ?? event.target)
    if (about && !targets.some((target) => isHit(target, about))) return []
    return {
      id: event.id,
      title: definition.name,
      description: definition.description,
      targetName: getTargetName(state, event.target),
      tone: getStoryTone(definition),
      impacts: definition.effects.map((effect) => ({
        targetName: getTargetName(state, effect.on ?? event.target),
        tone: getTone(effect),
        swingsMore: (effect.volatilityMult ?? 1) > 1,
        changesBusiness: (effect.revenueMult ?? 1) !== 1 || (effect.marginMult ?? 1) !== 1,
      })),
      daysLeft: Math.ceil((event.endTick - state.tick) / TICKS_PER_DAY),
      held: getMarket(state).stocks.flatMap((def) => {
        const shares = holdings[def.id]?.shares ?? 0
        if (shares <= 0 || !targets.some((target) => isHit(target, def))) return []
        return { ticker: def.ticker, value: shares * (state.assets[def.id]?.price ?? 0) }
      }),
      opinions: state.tips.tips
        .filter((tip) => tip.storyId === event.id)
        .map((tip) => getOpinion(state, tip)),
    }
  })
}

/** Which journal entries are news, and how each reads. Add a kind to report it. */
const NEWS_KINDS: Partial<
  Record<JournalKind, (entry: JournalEntry, state: GameState) => Pick<PastNews, 'targetName' | 'tone'>>
> = {
  eventStarted: ({ subjectId, targetId }, state) => ({
    targetName: getNameOfId(state, targetId),
    tone: getStoryTone(getEventDefinition(subjectId)),
  }),
  regimeStarted: ({ subjectId }) => ({
    targetName: null,
    tone: REGIMES_BY_ID.get(subjectId)?.tone ?? 'mixed',
  }),
  starRecruit: () => ({ targetName: null, tone: 'up' }),
  rivalHired: () => ({ targetName: 'Next door', tone: 'mixed' }),
  rivalStar: () => ({ targetName: 'Next door', tone: 'mixed' }),
  rivalClosed: () => ({ targetName: 'Next door', tone: 'mixed' }),
  rivalOpened: () => ({ targetName: 'Next door', tone: 'mixed' }),
  gemShown: () => ({ targetName: 'What people are really like', tone: 'up' }),
  talentShown: () => ({ targetName: 'What people are really like', tone: 'up' }),
  titleEarned: () => ({ targetName: 'A new title', tone: 'up' }),
  bookFound: () => ({ targetName: 'A new book', tone: 'up' }),
  talentFound: () => ({ targetName: 'A chance for your team', tone: 'up' }),
  flawShown: () => ({ targetName: 'What people are really like', tone: 'down' }),
  listed: ({ targetId }, state) => ({ targetName: getNameOfId(state, targetId), tone: 'up' }),
  report: ({ subjectId, targetId }, state) => ({
    targetName: getNameOfId(state, targetId),
    tone: getReportTone(subjectId),
  }),
  leaderChanged: ({ targetId }, state) => ({
    targetName: getNameOfId(state, targetId),
    tone: 'mixed',
  }),
  breakthrough: ({ targetId }, state) => ({ targetName: getNameOfId(state, targetId), tone: 'up' }),
  bankrupt: ({ targetId }, state) => ({ targetName: getNameOfId(state, targetId), tone: 'down' }),
  mergerRumour: ({ targetId }, state) => ({ targetName: getNameOfId(state, targetId), tone: 'up' }),
  mergerPlanned: ({ targetId }, state) => ({ targetName: getNameOfId(state, targetId), tone: 'up' }),
  mergerFailed: ({ targetId }, state) => ({ targetName: getNameOfId(state, targetId), tone: 'down' }),
  merged: ({ targetId }, state) => ({ targetName: getNameOfId(state, targetId), tone: 'mixed' }),
  spunOff: ({ targetId }, state) => ({ targetName: getNameOfId(state, targetId), tone: 'mixed' }),
  contractLost: ({ targetId }, state) => ({ targetName: getNameOfId(state, targetId), tone: 'down' }),
  contractWon: ({ targetId }, state) => ({ targetName: getNameOfId(state, targetId), tone: 'up' }),
  falseRumour: ({ targetId }, state) => ({
    targetName: getNameOfId(state, targetId),
    tone: 'mixed',
  }),
  stakeLost: () => ({ targetName: 'Your stake is lost', tone: 'down' }),
  takenOver: () => ({ targetName: 'Now part of your group', tone: 'up' }),
  subsidiaryClosed: () => ({ targetName: 'Your subsidiary is gone', tone: 'down' }),
  stageReached: () => ({ targetName: 'Your firm has grown', tone: 'up' }),
  milestone: () => ({ targetName: 'Your firm', tone: 'up' }),
  fundClosed: () => ({ targetName: null, tone: 'down' }),
  delisted: ({ targetId }, state) => ({
    targetName: getNameOfId(state, targetId),
    tone: 'mixed',
  }),
}

/**
 * Older news from the journal, newest first, without the events that still run.
 * With `about`, only news of that company and its sector.
 */
export function getPastNews(state: GameState, about?: StockDefinition): PastNews[] {
  const running = new Set(state.events.active.map((e) => `${e.eventId}@${e.startedTick}`))
  return state.journal
    .flatMap((entry): PastNews[] => {
      const { kind, subjectId, label, targetId, tick } = entry
      if (about && targetId !== about.id && targetId !== about.sector) return []
      const read = NEWS_KINDS[kind]
      if (!read || (kind === 'eventStarted' && running.has(`${subjectId}@${tick}`))) return []
      return [
        {
          key: `${kind}-${subjectId}-${targetId}-${tick}`,
          title: label,
          ...read(entry, state),
          daysAgo: Math.floor((state.tick - tick) / TICKS_PER_DAY),
        },
      ]
    })
    .slice(0, NEWS_LENGTH)
}
