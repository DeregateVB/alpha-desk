import type { SkillBranch, SkillTree, SkillStep, StaffRole } from '../types/game'

/**
 * What people can learn with their skill points. The skill level says how well
 * someone works, and the tree decides how they work.
 *
 * A branch is learned from top to bottom. To add content, append a step or a
 * branch. Both can also be deleted: whoever had learned a step gets the points
 * back. Never reuse the id of a step or branch for something else.
 *
 * Keep every choice open: a branch should be the best one in some situation and
 * not in others. `npm run balance -- skill-trees` checks this for traders.
 */
const step = (cost: number, perk: Omit<SkillStep, 'kind' | 'cost'>): SkillStep => ({
  kind: 'skill',
  cost,
  ...perk,
})

/** Pays off with a lot of money to invest. */
const BIG_BOOK: SkillBranch = {
  id: 'trader-big-book',
  name: 'Big book',
  description: 'Handles more money, for a higher wage. Best once a firm has more cash than its traders may invest.',
  steps: [
    step(1, {
      id: 'trader-larger-book',
      name: 'Larger book',
      description: 'May look after more money.',
      modifiers: { bookLimitMult: 1.25 },
    }),
    step(2, {
      id: 'trader-conviction',
      name: 'Conviction',
      description: 'Puts more into each idea. Good calls and mistakes both count for more.',
      modifiers: { bookLimitMult: 1.2, positionShareMult: 1.3 },
    }),
    step(3, {
      id: 'trader-star',
      name: 'Star trader',
      description: 'Runs a huge book, and wants to be paid for it.',
      modifiers: { bookLimitMult: 1.6, salaryMult: 1.4 },
    }),
  ],
}

/** Pays off for beginners, who fall for hype, and for a small firm. */
const DISCIPLINE: SkillBranch = {
  id: 'trader-discipline',
  name: 'Discipline',
  description: 'Fewer mistakes and steadier results. Best for beginners. A top trader already sees through hype.',
  steps: [
    step(1, {
      id: 'trader-cool-head',
      name: 'Cool head',
      description: 'Falls less for stocks that everyone talks about.',
      modifiers: { temptationMult: 0.75 },
    }),
    step(2, {
      id: 'trader-spread-risk',
      name: 'Spread the risk',
      description: 'Puts less into each idea, and sleeps better.',
      modifiers: { positionShareMult: 0.85, burnoutRateMult: 0.9 },
    }),
    step(3, {
      id: 'trader-by-the-rules',
      name: 'Plays by the rules',
      description: 'Hardly ever chases a rise or panics, but stays away from big sums.',
      modifiers: { temptationMult: 0.6, bookLimitMult: 0.8 },
    }),
  ],
}

/** Pays off on a sector or a single asset. */
const SPECIALIST: SkillBranch = {
  id: 'trader-specialist',
  name: 'Specialist',
  description: 'Knows one corner of the market very well. Best on a sector or ticker, and worse on the whole portfolio.',
  steps: [
    step(1, {
      id: 'trader-home-turf',
      name: 'Home turf',
      description: 'Better on a narrow assignment, worse on a wide one.',
      modifiers: { macroFocusMult: 0.95, sectorFocusMult: 1.1, tickerFocusMult: 1.1 },
    }),
    step(2, {
      id: 'trader-good-contacts',
      name: 'Good contacts',
      description: 'Hears more about a few companies, and less about all others.',
      modifiers: { macroFocusMult: 0.92, sectorFocusMult: 1.18, tickerFocusMult: 1.12 },
    }),
    step(3, {
      id: 'trader-authority',
      name: 'Authority',
      description: 'The first name people think of in this field.',
      modifiers: { macroFocusMult: 0.9, sectorFocusMult: 1.2, tickerFocusMult: 1.2, salaryMult: 1.15 },
    }),
  ],
}

/** Pays off with traders on the same assets. */
const DEEP_RESEARCH: SkillBranch = {
  id: 'analyst-deep-research',
  name: 'Deep research',
  description: 'Helps the traders who cover the same assets. Worth nothing without them.',
  steps: [
    step(1, {
      id: 'analyst-field-visits',
      name: 'Field visits',
      description: 'Better research, but travel is tiring.',
      modifiers: { researchMult: 1.12, burnoutRateMult: 1.1 },
    }),
    step(2, {
      id: 'analyst-own-models',
      name: 'Own models',
      description: 'Sees what the usual models miss.',
      modifiers: { researchMult: 1.18 },
    }),
    step(3, {
      id: 'analyst-star',
      name: 'Star analyst',
      description: 'The best research on the street, at a price.',
      modifiers: { researchMult: 1.25, salaryMult: 1.25 },
    }),
  ],
}

/** Pays off in a large or young team. */
const MENTOR: SkillBranch = {
  id: 'analyst-mentor',
  name: 'Mentor',
  description: 'Makes the whole team learn faster and tire less. Best in a large, young team.',
  steps: [
    step(1, {
      id: 'analyst-open-door',
      name: 'Open door',
      description: 'Always has time for a question.',
      modifiers: {},
      firmModifiers: { traderXpMult: 1.1, analystXpMult: 1.1 },
    }),
    step(2, {
      id: 'analyst-team-spirit',
      name: 'Team spirit',
      description: 'Everyone in the firm lasts longer, but the own work suffers a little.',
      modifiers: { outputMult: 0.95 },
      firmModifiers: { burnoutRateMult: 0.88 },
    }),
    step(3, {
      id: 'analyst-academy',
      name: 'Academy',
      description: 'Runs courses for the whole firm. That takes time away from research.',
      modifiers: { outputMult: 0.9 },
      firmModifiers: { traderXpMult: 1.3, analystXpMult: 1.3, burnoutRateMult: 0.9 },
    }),
  ],
}

/** Pays off for a firm that trades a lot or relies on automation rules. */
const SYSTEMS: SkillBranch = {
  id: 'analyst-systems',
  name: 'Systems',
  description: 'Cheaper orders, faster rules and earlier warnings. Best if you trade a lot or use automation.',
  steps: [
    step(1, {
      id: 'analyst-order-routing',
      name: 'Order routing',
      description: 'Finds the cheapest way to place every order of the firm.',
      modifiers: {},
      firmModifiers: { feeMult: 0.92, slippageMult: 0.92 },
    }),
    step(2, {
      id: 'analyst-early-warning',
      name: 'Early warning',
      description: 'Sees the next market shift sooner.',
      modifiers: {},
      firmModifiers: { macroLeadTimeTicks: 60 },
    }),
    step(3, {
      id: 'analyst-control-room',
      name: 'Control room',
      description: 'Keeps an eye on all rules day and night, which is exhausting.',
      modifiers: { burnoutRateMult: 1.15 },
      firmModifiers: { automationTickSpeedMult: 1.4, feeMult: 0.9, slippageMult: 0.9 },
    }),
  ],
}

/** The tree of each role. A role without one, such as a new one, gets no points. */
export const SKILL_TREES: Readonly<Partial<Record<StaffRole, SkillTree>>> = {
  trader: { branches: [BIG_BOOK, DISCIPLINE, SPECIALIST] },
  analyst: { branches: [DEEP_RESEARCH, MENTOR, SYSTEMS] },
}

export const SKILL_STEPS: readonly SkillStep[] = Object.values(SKILL_TREES).flatMap((tree) =>
  tree.branches.flatMap((branch) => branch.steps),
)
