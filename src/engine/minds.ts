import {
  DAYS_PER_YEAR,
  FREE_HAND_TRUST,
  START_TRUST,
  TRUST_FIT,
  TRUST_IN_PLAYER_SPEED,
  WISH_CHANGE_TRUST,
} from '../data/config'
import { LEANING_WORDS, WISHES_BY_ID } from '../data/wishes'
import type { Mind, WishDefinition } from '../types/game'
import { addLeanings, type LeaningId, type Leanings, type Reason } from './decision'
import { isFeatureOn } from './switches'

/**
 * People with minds of their own. Everyone has a character, and the player can only ask for
 * something. How much a wish counts depends on trust, and trust on what the player asks for.
 * This file knows no job: whoever decides passes a character and a mind, and gives the
 * result of `getLeanings` to `decide`.
 */

/** People from before wishes, and everyone new. */
export const createMind = (): Mind => ({ wishId: null, trust: START_TRUST })

/** Undefined without a wish, or if it is not in the game any more. */
export const getWish = ({ wishId }: Mind): WishDefinition | undefined =>
  wishId === null ? undefined : WISHES_BY_ID.get(wishId)

/** What the wish of the player adds, as far as the person listens. */
function getWishLeanings(mind: Mind): Leanings {
  if (!isFeatureOn('wishes')) return {}
  const wish = getWish(mind)?.leanings ?? {}
  return Object.fromEntries(Object.entries(wish).map(([id, amount]) => [id, amount * mind.trust]))
}

/** Everything that pulls at a person. A friendship or a quarrel would be one more part. */
export const getLeanings = (character: Leanings, mind: Mind): Leanings =>
  addLeanings(character, getWishLeanings(mind))

// Trust -----------------------------------------------------------------------

/** From -1 when the wish goes against someone's character to 1 when it is what they want anyway. */
function getFit(character: Leanings, mind: Mind): number {
  const wish = Object.entries(getWish(mind)?.leanings ?? {}) as [LeaningId, number][]
  const sum = wish.reduce((total, [id, amount]) => total + amount * (character[id] ?? 0), 0)
  return Math.min(1, Math.max(-1, sum))
}

/** What makes people trust the player more or less than at the start. A new reason is one entry. */
const TRUST_SOURCES: readonly {
  more: string
  less: string
  read: (character: Leanings, mind: Mind) => number
}[] = [
  {
    more: 'You let them decide',
    less: '',
    read: (_character, mind) => (getWish(mind) ? 0 : FREE_HAND_TRUST),
  },
  {
    more: 'Your wish suits them',
    less: 'Your wish goes against their nature',
    read: (character, mind) => TRUST_FIT * getFit(character, mind),
  },
]

/** Why trust rises or falls, for the player. */
export const getTrustReasons = (character: Leanings, mind: Mind): { label: string; change: number }[] =>
  TRUST_SOURCES.flatMap(({ more, less, read }) => {
    const change = read(character, mind)
    return change === 0 ? [] : [{ label: change > 0 ? more : less, change }]
  })

/** Where trust goes if nothing changes. */
export const getDeservedTrust = (character: Leanings, mind: Mind): number =>
  Math.min(
    1,
    Math.max(
      0,
      getTrustReasons(character, mind).reduce((sum, { change }) => sum + change, START_TRUST),
    ),
  )

/** One market day. */
export const followTrust = (character: Leanings, mind: Mind): Mind => ({
  ...mind,
  trust: mind.trust + ((getDeservedTrust(character, mind) - mind.trust) * TRUST_IN_PLAYER_SPEED) / DAYS_PER_YEAR,
})

/** Someone who is asked for something else all the time stops listening. A free hand costs nothing. */
export const askFor = (mind: Mind, wishId: string | null): Mind => ({
  wishId,
  trust: wishId === null ? mind.trust : Math.max(0, mind.trust - WISH_CHANGE_TRUST),
})

// Words -----------------------------------------------------------------------

const getSide = (amount: number) => (amount > 0 ? 'more' : 'less')

/** A character in words. Empty for someone without any leanings. */
export const describeCharacter = (character: Leanings): string =>
  (Object.entries(character) as [LeaningId, number][])
    .filter(([, amount]) => amount !== 0)
    .map(([id, amount]) => LEANING_WORDS[id][getSide(amount)].trait)
    .map((trait, i) => (i === 0 ? trait : trait.charAt(0).toLowerCase() + trait.slice(1)))
    .join(', ')

/** What someone says about their choice. `reason` comes from `decide`. */
export function explain(reason: Reason, character: Leanings, mind: Mind): string {
  if (reason === 'worth') return 'It pays off'
  if (reason === 'temptation') return 'It looked too good to miss'
  const wished = getWishLeanings(mind)[reason] ?? 0
  const own = character[reason] ?? 0
  const wish = getWish(mind)
  if (wish && Math.abs(wished) > Math.abs(own)) return `You asked me: ${wish.name.toLowerCase()}`
  return LEANING_WORDS[reason][getSide(wished + own)].reason
}
