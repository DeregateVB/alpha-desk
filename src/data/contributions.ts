import type { ContributionKind, HelpEffect } from '../types/game'

/** Ways in which one person has a part in what another does, and how the game talks about them. */
export interface ContributionText {
  /** What the helper helps to do. */
  verb: string
  /** What the help did, compared with what the other one would have done alone. Null says nothing. */
  effects: Readonly<Record<HelpEffect, ((helper: string, name: string) => string) | null>>
}

export const CONTRIBUTIONS: Readonly<Record<ContributionKind, ContributionText>> = {
  pick: {
    verb: 'buy',
    effects: {
      found: (helper, name) => `${helper} found it for ${name}`,
      convinced: (helper, name) => `${helper} talked ${name} into it`,
      agreed: (helper, name) => `${helper} agreed with ${name}`,
    },
  },
  timing: {
    verb: 'sell',
    effects: {
      found: (helper) => `${helper} saw that it was time to sell`,
      convinced: (helper, name) => `${helper} talked ${name} into selling`,
      agreed: null,
    },
  },
  extraShift: {
    verb: 'finish orders',
    effects: {
      found: (helper) => `The extra shift of ${helper} made it in time`,
      convinced: null,
      agreed: (helper) => `${helper} ran an extra shift`,
    },
  },
}
