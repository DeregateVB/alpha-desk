import type { ChoiceEffects, EventSituation } from '../types/game'
import type { WorldId } from './tabs'

/**
 * What the player can decide while a large event lasts. A situation is a kind of event for one
 * world, so new events join by themselves. To add an option, append it here. Both can be
 * deleted at any time: a running decision then ends without a trace.
 *
 * Doing nothing is always possible and changes nothing, so nobody is punished for being away.
 * An option needs a price, and a case in which it is the wrong one. The `event-choices`
 * scenario checks both.
 */
export interface EventOption {
  id: string
  name: string
  /** What it brings, and what it costs. Numbers come from `effects`, see `eventChoiceView.ts`. */
  description: string
  /** When it is worth it. */
  suits: string
  effects: ChoiceEffects
}

export interface EventChoice {
  id: string
  world: WorldId
  situation: EventSituation
  question: string
  /** What happens if the player does not answer, or picks this. */
  usual: string
  options: readonly EventOption[]
}

export const EVENT_CHOICES: readonly EventChoice[] = [
  {
    id: 'falling-market',
    world: 'firm',
    situation: 'marketDown',
    question: 'Prices fall everywhere. What should your team do?',
    usual: 'Let them decide',
    options: [
      {
        id: 'find-talent',
        name: 'Look for good people',
        description: 'Others let people go now. You pay to meet several of them, and the best one asks you for a job.',
        suits: 'Good if you have a free seat and money for the wage. With a full office it is wasted.',
        effects: { worthShare: 0.003, recruitPicks: 5 },
      },
      {
        id: 'all-hands',
        name: 'All hands on deck',
        description: 'Hard days teach the most. Everyone stays late, and you pay for it.',
        suits: 'Good if your team is fresh and your firm still small. A rich firm pays more for the same lesson.',
        effects: { worthShare: 0.006, modifiers: { traderXpMult: 2, analystXpMult: 2, burnoutRateMult: 2.5 } },
      },
    ],
  },
  {
    id: 'rising-market',
    world: 'firm',
    situation: 'marketUp',
    question: 'Prices rise everywhere. What should your team do?',
    usual: 'Let them decide',
    options: [
      {
        id: 'slow-down',
        name: 'Take it slow',
        description: 'Everyone goes home early and recovers, but learns less.',
        suits: 'Good if people are tired.',
        effects: { modifiers: { traderXpMult: 0.5, analystXpMult: 0.5, burnoutRateMult: 0.25 } },
      },
      {
        id: 'celebrate',
        name: 'Celebrate together',
        description: 'You pay for a party, and the mood is great for a while.',
        suits: 'Good if your team is good at what it does. A weak one only gets happier.',
        effects: { modifiers: { moraleOffset: 0.15 }, worthShare: 0.003 },
      },
    ],
  },
  {
    id: 'more-buyers',
    world: 'company',
    situation: 'demandUp',
    question: 'Customers of your industry want more. How do you use it?',
    usual: 'Go on as before',
    options: [
      {
        id: 'raise-prices',
        name: 'Raise prices',
        description: 'You earn more on every sale, but some customers leave and the others remember it.',
        suits: 'Good if you have more orders than your lines can fill.',
        effects: { priceShare: 0.12, brandMult: 0.85, demandMult: 0.97 },
      },
      {
        id: 'win-customers',
        name: 'Win them for good',
        description: 'You pay for samples and fairs, and new customers stay.',
        suits: 'Good if you have lines and workers to spare.',
        effects: { profitShare: 0.1, demandMult: 1.04 },
      },
    ],
  },
  {
    id: 'fewer-buyers',
    world: 'company',
    situation: 'demandDown',
    question: 'Customers of your industry hold back. How do you react?',
    usual: 'Go on as before',
    options: [
      {
        id: 'cut-prices',
        name: 'Lower prices',
        description: 'You earn less on every sale, but take customers from others who stay.',
        suits: 'Good if you have lines and workers to spare.',
        effects: { priceShare: -0.08, demandMult: 1.06 },
      },
      {
        id: 'speak-up',
        name: 'Speak up while others are quiet',
        description: 'Rivals save on advertising now, so people hear you. Your name gets better, and fades back over time.',
        suits: 'Good if people know you already. A weak name gains little, for the same money.',
        effects: { profitShare: 0.15, brandMult: 1.25 },
      },
    ],
  },
]

const CHOICES_BY_ID: ReadonlyMap<string, EventChoice> = new Map(
  EVENT_CHOICES.map((choice) => [choice.id, choice]),
)

/** Undefined for what is not in the game any more. */
export const findOption = (choiceId: string, optionId: string | null): EventOption | undefined =>
  CHOICES_BY_ID.get(choiceId)?.options.find(({ id }) => id === optionId)

export const getEventChoice = (id: string): EventChoice | undefined => CHOICES_BY_ID.get(id)
