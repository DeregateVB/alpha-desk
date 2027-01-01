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

/** The same for the chiefs of extra teams, see `src/engine/teams.ts`. */
export const TEAM_WISHES: readonly WishDefinition[] = [
  {
    id: 'team-young',
    name: 'Train young people',
    description: 'Hire people with a lot of room to grow, even if they cannot do much yet.',
    leanings: { young: 1 },
  },
  {
    id: 'team-best',
    name: 'Get experienced people',
    description: 'Pay for people who are good already, even if they will not grow much.',
    leanings: { generous: 1, young: -0.5 },
  },
  {
    id: 'team-steady',
    name: 'Keep the team together',
    description: 'Give people time, and replace nobody without a very good reason.',
    leanings: { loyal: 1 },
  },
  {
    id: 'team-fresh',
    name: 'Only the best may stay',
    description: 'Replace people as soon as somebody better comes along.',
    leanings: { loyal: -1, bold: 0.5 },
  },
]

export const WISHES_BY_ID: ReadonlyMap<string, WishDefinition> = new Map(
  [...WISHES, ...TEAM_WISHES].map((wish) => [wish.id, wish]),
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
  // What happened to them with a stock, never a character. See `memories.ts`.
  memory: {
    more: { trait: 'Goes back to what made them rich', reason: 'It was good to me before' },
    less: { trait: 'Stays away from what hurt them', reason: 'It had cost me a lot before' },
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
  run: {
    more: { trait: 'Lets a gain run', reason: 'It was still rising' },
    less: { trait: 'Takes gains early', reason: 'Took the gain while it was there' },
  },
  rising: {
    more: { trait: 'Likes what rises', reason: 'It was on the way up' },
    less: { trait: 'Avoids what rises', reason: 'It had gone up too far' },
  },
  fallen: {
    more: { trait: 'Likes what everyone sells', reason: 'Nobody else wanted it' },
    less: { trait: 'Avoids what falls', reason: 'It was falling' },
  },
  small: {
    more: { trait: 'Likes small companies', reason: 'I like small companies' },
    less: { trait: 'Avoids small companies', reason: 'It is too small for me' },
  },
  middle: {
    more: { trait: 'Likes middling companies', reason: 'Not too small, not too big' },
    less: { trait: 'Avoids middling companies', reason: 'It is neither small nor big' },
  },
  big: {
    more: { trait: 'Likes big companies', reason: 'Everyone knows this name' },
    less: { trait: 'Avoids big companies', reason: 'It is too big for me' },
  },
  funds: {
    more: { trait: 'Likes funds', reason: 'I buy the whole market, not one name' },
    less: { trait: 'Avoids funds', reason: 'I would rather pick myself' },
  },
  income: {
    more: { trait: 'Likes dividends', reason: 'It pays me while I wait' },
    less: { trait: 'Does not care for dividends', reason: 'It only pays out what it cannot use' },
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
  calling: {
    more: { trait: 'Wants to know one industry really well', reason: 'I feel at home there' },
    less: { trait: 'Likes a bit of everything', reason: 'I wanted to see something else' },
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
  goods: {
    more: { trait: 'Likes raw materials', reason: 'I know this stuff' },
    less: { trait: 'Keeps away from raw materials', reason: 'I do not trust mud and barrels' },
  },
  loyal: {
    more: { trait: 'Stands by people', reason: 'I know what I have in them' },
    less: { trait: 'Has no favourites', reason: 'It was time for somebody new' },
  },
  young: {
    more: { trait: 'Believes in young people', reason: 'There is a lot in them' },
    less: { trait: 'Trusts only experience', reason: 'They have seen it all before' },
  },
  // Always a goal in life, never a character.
  dream: {
    more: { trait: 'Follows a dream', reason: 'I have always wanted to work there' },
    less: { trait: 'Has no dreams', reason: 'It leads nowhere for me' },
  },
  growth: {
    more: { trait: 'Loves to build', reason: 'I want this region to be the largest' },
    less: { trait: 'Grows with care', reason: 'One step at a time' },
  },
}
