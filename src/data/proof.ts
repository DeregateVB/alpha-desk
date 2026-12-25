import type { ProofId } from '../types/game'

/** How the game tells what a perk did in a real decision. */
export interface ProofText {
  tell: (times: number) => string
  /** Whether it is good for the player. Null if that depends. */
  isGood: boolean | null
}

const count = (times: number, one: string, many: string): string => `${times} ${times === 1 ? one : many}`

/** In the order in which the page shows them. */
export const PROOFS: Readonly<Record<ProofId, ProofText>> = {
  hypeAvoided: { tell: (n) => `Stayed out of ${count(n, 'hype', 'hypes')}`, isGood: true },
  panicAvoided: { tell: (n) => `Kept calm in ${count(n, 'panic', 'panics')} after a fall`, isGood: true },
  rumourAvoided: { tell: (n) => `Did not act on ${count(n, 'false rumour', 'false rumours')}`, isGood: true },
  saleAvoided: { tell: (n) => `Held on ${count(n, 'time', 'times')} instead of selling`, isGood: null },
  hypeFollowed: { tell: (n) => `Fell for ${count(n, 'hype', 'hypes')}`, isGood: false },
  panicked: { tell: (n) => `Sold in panic ${count(n, 'time', 'times')}`, isGood: false },
  rumourBelieved: { tell: (n) => `Believed ${count(n, 'false rumour', 'false rumours')}`, isGood: false },
  tasteFollowed: { tell: (n) => `Bought to their own taste ${count(n, 'time', 'times')}`, isGood: null },
  soldEarly: { tell: (n) => `Sold sooner ${count(n, 'time', 'times')}`, isGood: null },
}
