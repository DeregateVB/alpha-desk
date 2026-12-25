import type { ClientNature, ClientPromise } from '../types/game'

/**
 * Clients who come back: what they are like, what the firm can promise them, and what to call
 * how much they trust it. One can be deleted at any time.
 */

/** Each client has one, which follows from the game and their number. Missing numbers are 1. */
export const CLIENT_NATURES: readonly ClientNature[] = [
  { id: 'loyal', name: 'Loyal', description: 'Forgives a bad result far sooner than others.', loss: 0.4 },
  { id: 'demanding', name: 'Hard to please', description: 'Pays more, and gets used to good results quickly. Then only better ones will do.', creep: 2, pay: 1.2 },
  { id: 'chatty', name: 'Tells everyone', description: 'Often brings a friend, but an angry one also keeps others away for longer.', friends: 2.5, talk: 2 },
  { id: 'moody', name: 'Quick to judge', description: 'Trusts you sooner than others, and doubts you sooner as well.', gain: 1.5, loss: 1.5 },
  { id: 'family', name: 'Large family', description: 'Every good result brings the money of another aunt.', family: 2 },
  { id: 'restless', name: 'Restless', description: 'Cannot leave money alone, and is back in half the time.', pause: 0.5 },
]

export const NATURES_BY_ID: ReadonlyMap<string, ClientNature> = new Map(CLIENT_NATURES.map((nature) => [nature.id, nature]))

/** What counts when nobody picks anything, and for clients who have no promise yet. */
export const USUAL_PROMISE = 'usual'

/** What the firm says a client may expect. A trader who suits it makes each of them the best one for somebody. */
export const CLIENT_PROMISES: readonly ClientPromise[] = [
  { id: 'careful', name: 'Promise little', description: 'The client expects less, pays less and is not very impressed.', ask: 0.6, pay: 0.75, trust: 0.7 },
  { id: USUAL_PROMISE, name: 'Usual', description: 'What the client had in mind.', ask: 1, pay: 1, trust: 1 },
  { id: 'bold', name: 'Promise a lot', description: 'The client expects more and pays more. Trust grows faster, and breaks faster.', ask: 1.5, pay: 1.4, trust: 1.4 },
]

export const PROMISES_BY_ID: ReadonlyMap<string, ClientPromise> = new Map(CLIENT_PROMISES.map((promise) => [promise.id, promise]))

/** From how much trust on a client counts as a friend of the house. */
export const FRIEND_TRUST = 0.7

/** Only words for how much a client trusts the firm. Nothing changes when a client gets to the next one. */
export const CLIENT_RANKS: readonly { from: number; name: string }[] = [
  { from: 0, name: 'Knows you' },
  { from: 0.4, name: 'Regular' },
  { from: FRIEND_TRUST, name: 'Friend of the house' },
]
