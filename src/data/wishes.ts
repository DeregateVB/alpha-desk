import type { LeaningId } from '../engine/decision'
import type { WishDefinition } from '../types/game'

/**
 * What the player can ask people for. A wish is only a leaning like someone's own character,
 * so it changes how they choose and never what they can do. To add one, append it here.
 * Wishes can be deleted at any time.
 */
export const WISHES: readonly WishDefinition[] = [
  {
    id: 'grow',
    name: 'Grow',
    description: 'Buy more lines, even if it takes longer until they pay off.',
    leanings: { growth: 1 },
  },
  {
    id: 'best-people',
    name: 'Hire the best',
    description: 'Look for excellent people, even if they are expensive.',
    leanings: { generous: 1 },
  },
  {
    id: 'save-money',
    name: 'Save money',
    description: 'Hire cheap people and buy only what is really needed.',
    leanings: { generous: -0.8, growth: -0.8 },
  },
]

export const WISHES_BY_ID: ReadonlyMap<string, WishDefinition> = new Map(
  WISHES.map((wish) => [wish.id, wish]),
)

/**
 * Each leaning in words, toward 1 (`more`) and toward -1 (`less`). `trait` describes someone,
 * and `reason` is what they say when it was what decided a choice.
 */
export const LEANING_WORDS: Readonly<
  Record<LeaningId, Record<'more' | 'less', { trait: string; reason: string }>>
> = {
  // Always a wish of the player, never a character.
  asked: {
    more: { trait: 'Does what you ask', reason: 'You asked for it' },
    less: { trait: 'Does the opposite', reason: 'You asked for it' },
  },
  bold: {
    more: { trait: 'Takes risks', reason: 'It was a chance I had to take' },
    less: { trait: 'Is careful', reason: 'It was the safe choice' },
  },
  generous: {
    more: { trait: 'Likes to hire expensive people', reason: 'Good people have their price' },
    less: { trait: 'Hates to pay high wages', reason: 'I do not pay more than I must' },
  },
  hold: {
    more: { trait: 'Waits for the right moment', reason: 'I was in no hurry' },
    less: { trait: 'Never holds anything for long', reason: 'Took what was there and moved on' },
  },
  comeback: {
    more: { trait: 'Holds on to what has fallen', reason: 'It has to come back' },
    less: { trait: 'Sells as soon as something falls', reason: 'Could not watch it fall any longer' },
  },
  stars: {
    more: { trait: 'Bets on the best', reason: 'The best get the most' },
    less: { trait: 'Leaves nobody out', reason: 'Everyone gets a turn' },
  },
  digging: {
    more: { trait: 'Likes to find things out alone', reason: 'There was something to find out' },
    less: { trait: 'Likes to work with others', reason: 'They needed me' },
  },
  strict: {
    more: { trait: 'Trusts nobody', reason: 'Nobody is above the rules' },
    less: { trait: 'Gives people room', reason: 'They know what they are doing' },
  },
  bigClients: {
    more: { trait: 'Loves the big names', reason: 'Wants the big ones' },
    less: { trait: 'Likes small clients', reason: 'Every small client counts' },
  },
  output: {
    more: { trait: 'Gets things done', reason: 'Wants to see results' },
    less: { trait: 'Cares about people', reason: 'Nobody should work until they drop' },
  },
  talents: {
    more: { trait: 'Loves new faces', reason: 'Loves to meet new people' },
    less: { trait: 'Stands by the team', reason: 'Would rather help the people who are here' },
  },
  loyal: {
    more: { trait: 'Stands by people', reason: 'I know what I have in them' },
    less: { trait: 'Has no favourites', reason: 'It was time for somebody new' },
  },
  growth: {
    more: { trait: 'Loves to build', reason: 'I want this region to be the largest' },
    less: { trait: 'Grows with care', reason: 'One step at a time' },
  },
}
