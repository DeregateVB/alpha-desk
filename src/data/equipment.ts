import { EXECUTION_GEAR } from './gear/execution'
import { OFFBEAT_GEAR } from './gear/offbeat'
import { PEOPLE_GEAR } from './gear/people'
import { RESEARCH_GEAR } from './gear/research'
import { RISK_GEAR } from './gear/risk'
import { levelPrice } from './money'
import { lastsTicks } from './pace'
import type { EquipmentItem } from '../types/game'

/** What gear is for, to find it in a long list. It changes nothing in the game. */
export const GEAR_THEMES: readonly { id: string; name: string }[] = [
  { id: 'trading', name: 'Trading' },
  { id: 'research', name: 'Research' },
  { id: 'people', name: 'People' },
  { id: 'risk', name: 'Risk' },
  { id: 'world', name: 'Offbeat' },
]

/**
 * Append to add content: the first items are here, and all others in `gear/`, one file per theme. Never rename or remove an id that has shipped. Each
 * level states its full effect and upkeep, not the change from the level before.
 *
 * After the common levels an item goes one of several ways (`kinds`). Each gives up something for
 * what it is good at, so that the best one depends on the people of the firm. Never let one be
 * better at everything.
 */
export const EQUIPMENT: readonly EquipmentItem[] = [
  {
    id: 'espresso-machine',
    name: 'Espresso Machine',
    description: 'Staff burn out more slowly.',
    spriteId: 'equipment-espresso-machine',
    theme: 'people',
    slots: 1,
    levels: [
      { cost: levelPrice(0, 'first', 'short', 3), upkeepPerMinute: 2, modifiers: { burnoutRateMult: 0.92 } },
      { cost: levelPrice(1, 'first', 'short', 3), upkeepPerMinute: 3, modifiers: { burnoutRateMult: 0.87 } },
      { cost: levelPrice(2, 'first', 'short', 3), upkeepPerMinute: 5, modifiers: { burnoutRateMult: 0.82 } },
    ],
    kinds: [
      {
        id: 'coffee-bar',
        name: 'Coffee Bar',
        description: 'Long breaks with good coffee. People stay fresh and happy, but learn less.',
        levels: [
          { cost: levelPrice(0, 'small', 'medium', 0.5), upkeepPerMinute: 6, modifiers: { burnoutRateMult: 0.76, moraleOffset: 0.01, traderXpMult: 0.95, analystXpMult: 0.95 } },
          { cost: levelPrice(1, 'small', 'medium', 0.5), upkeepPerMinute: 9, modifiers: { burnoutRateMult: 0.7, moraleOffset: 0.02, traderXpMult: 0.9, analystXpMult: 0.9 } },
          { cost: levelPrice(2, 'small', 'medium', 0.5), upkeepPerMinute: 14, modifiers: { burnoutRateMult: 0.62, moraleOffset: 0.03, traderXpMult: 0.85, analystXpMult: 0.85 } },
        ],
      },
      {
        id: 'energy-fridge',
        name: 'Energy Drink Fridge',
        description: 'Everyone works at full speed, handles a little more and learns faster. They pay for it with their rest.',
        levels: [
          { cost: levelPrice(0, 'small', 'medium', 0.5), upkeepPerMinute: 6, modifiers: { burnoutRateMult: 0.95, bookLimitMult: 1.01, traderXpMult: 1.25, analystXpMult: 1.25 } },
          { cost: levelPrice(1, 'small', 'medium', 0.5), upkeepPerMinute: 9, modifiers: { burnoutRateMult: 1, bookLimitMult: 1.02, traderXpMult: 1.45, analystXpMult: 1.45 } },
          { cost: levelPrice(2, 'small', 'medium', 0.5), upkeepPerMinute: 14, modifiers: { burnoutRateMult: 1.05, bookLimitMult: 1.03, traderXpMult: 1.7, analystXpMult: 1.7 } },
        ],
      },
    ],
  },
  {
    id: 'dual-monitors',
    name: 'Dual Monitors',
    description: 'Cleaner order entry, less slippage.',
    spriteId: 'equipment-dual-monitors',
    theme: 'trading',
    slots: 1,
    levels: [
      { cost: levelPrice(0, 'first', 'medium', 0.5), upkeepPerMinute: 1, modifiers: { slippageMult: 0.85 } },
      { cost: levelPrice(1, 'first', 'medium', 0.5), upkeepPerMinute: 2, modifiers: { slippageMult: 0.75 } },
      { cost: levelPrice(2, 'first', 'medium', 0.5), upkeepPerMinute: 3, modifiers: { slippageMult: 0.62 } },
    ],
    kinds: [
      {
        id: 'wall-of-screens',
        name: 'Wall of Screens',
        description: 'Every position in sight. Traders handle more money, but it is very tiring.',
        levels: [
          { cost: levelPrice(0, 'small', 'medium', 0.7), upkeepPerMinute: 5, modifiers: { slippageMult: 0.6, bookLimitMult: 1.03, burnoutRateMult: 1.1 } },
          { cost: levelPrice(1, 'small', 'medium', 0.7), upkeepPerMinute: 8, modifiers: { slippageMult: 0.58, bookLimitMult: 1.05, burnoutRateMult: 1.2 } },
          { cost: levelPrice(2, 'small', 'medium', 0.7), upkeepPerMinute: 13, modifiers: { slippageMult: 0.55, bookLimitMult: 1.07, burnoutRateMult: 1.3 } },
        ],
      },
      {
        id: 'reading-screens',
        name: 'Reading Screens',
        description: 'Large, calm screens for studying. Everyone learns faster, but orders go out more slowly.',
        levels: [
          { cost: levelPrice(0, 'small', 'medium', 0.7), upkeepPerMinute: 5, modifiers: { slippageMult: 0.8, traderXpMult: 1.25, analystXpMult: 1.3, burnoutRateMult: 0.88 } },
          { cost: levelPrice(1, 'small', 'medium', 0.7), upkeepPerMinute: 8, modifiers: { slippageMult: 0.8, traderXpMult: 1.45, analystXpMult: 1.55, burnoutRateMult: 0.81 } },
          { cost: levelPrice(2, 'small', 'medium', 0.7), upkeepPerMinute: 13, modifiers: { slippageMult: 0.8, traderXpMult: 1.75, analystXpMult: 1.9, burnoutRateMult: 0.73 } },
        ],
      },
    ],
  },
  {
    id: 'ergonomic-desks',
    name: 'Ergonomic Desks',
    description: 'Healthy backs. Much slower burnout.',
    spriteId: 'equipment-ergonomic-desks',
    theme: 'people',
    slots: 1,
    levels: [
      { cost: levelPrice(0, 'first', 'medium'), upkeepPerMinute: 2, modifiers: { burnoutRateMult: 0.86 } },
      { cost: levelPrice(1, 'first', 'medium'), upkeepPerMinute: 4, modifiers: { burnoutRateMult: 0.77 } },
      { cost: levelPrice(2, 'first', 'medium'), upkeepPerMinute: 7, modifiers: { burnoutRateMult: 0.66 } },
    ],
    kinds: [
      {
        id: 'quiet-booths',
        name: 'Quiet Booths',
        description: 'Everyone has a door to close. People hardly tire, but learn little from each other.',
        levels: [
          { cost: levelPrice(0, 'small', 'medium', 0.8), upkeepPerMinute: 10, modifiers: { burnoutRateMult: 0.58, traderXpMult: 0.9, analystXpMult: 0.9 } },
          { cost: levelPrice(1, 'small', 'medium', 0.8), upkeepPerMinute: 15, modifiers: { burnoutRateMult: 0.51, traderXpMult: 0.85, analystXpMult: 0.85 } },
          { cost: levelPrice(2, 'small', 'medium', 0.8), upkeepPerMinute: 24, modifiers: { burnoutRateMult: 0.44, traderXpMult: 0.8, analystXpMult: 0.8 } },
        ],
      },
      {
        id: 'open-benches',
        name: 'Open Benches',
        description: 'Everyone hears everything. People learn from each other and like it, but find less rest.',
        levels: [
          { cost: levelPrice(0, 'small', 'medium', 0.8), upkeepPerMinute: 10, modifiers: { burnoutRateMult: 0.72, moraleOffset: 0.01, traderXpMult: 1.25, analystXpMult: 1.25 } },
          { cost: levelPrice(1, 'small', 'medium', 0.8), upkeepPerMinute: 15, modifiers: { burnoutRateMult: 0.76, moraleOffset: 0.02, traderXpMult: 1.5, analystXpMult: 1.5 } },
          { cost: levelPrice(2, 'small', 'medium', 0.8), upkeepPerMinute: 24, modifiers: { burnoutRateMult: 0.8, moraleOffset: 0.03, traderXpMult: 1.8, analystXpMult: 1.8 } },
        ],
      },
    ],
  },
  {
    id: 'trading-terminal',
    name: 'Trading Terminals',
    description: 'Pro order routing. Traders pay less and learn faster.',
    spriteId: 'equipment-trading-terminal',
    theme: 'trading',
    slots: 1,
    levels: [
      {
        cost: levelPrice(0, 'first', 'medium', 1.6),
        upkeepPerMinute: 4,
        modifiers: { slippageMult: 0.85, feeMult: 0.92, traderXpMult: 1.15 },
      },
      {
        cost: levelPrice(1, 'first', 'medium', 1.6),
        upkeepPerMinute: 8,
        modifiers: { slippageMult: 0.72, feeMult: 0.85, traderXpMult: 1.3 },
      },
      {
        cost: levelPrice(2, 'first', 'medium', 1.6),
        upkeepPerMinute: 14,
        modifiers: { slippageMult: 0.58, feeMult: 0.76, traderXpMult: 1.5 },
      },
    ],
    kinds: [
      {
        id: 'large-orders',
        name: 'Large Order Terminals',
        description: 'Made for big positions. Traders handle more money, but there is little to learn from it.',
        levels: [
          { cost: levelPrice(0, 'small', 'medium', 1), upkeepPerMinute: 20, modifiers: { slippageMult: 0.55, feeMult: 0.74, bookLimitMult: 1.03, traderXpMult: 1.2 } },
          { cost: levelPrice(1, 'small', 'medium', 1), upkeepPerMinute: 30, modifiers: { slippageMult: 0.5, feeMult: 0.7, bookLimitMult: 1.05, traderXpMult: 1.1 } },
          { cost: levelPrice(2, 'small', 'medium', 1), upkeepPerMinute: 45, modifiers: { slippageMult: 0.45, feeMult: 0.65, bookLimitMult: 1.08, traderXpMult: 1 } },
        ],
      },
      {
        id: 'replay-room',
        name: 'Replay Room',
        description: 'Traders watch their old trades again. They learn much faster, but orders cost a little more.',
        levels: [
          { cost: levelPrice(0, 'small', 'medium', 1), upkeepPerMinute: 20, modifiers: { slippageMult: 0.6, feeMult: 0.8, traderXpMult: 1.9 } },
          { cost: levelPrice(1, 'small', 'medium', 1), upkeepPerMinute: 30, modifiers: { slippageMult: 0.6, feeMult: 0.8, traderXpMult: 2.4 } },
          { cost: levelPrice(2, 'small', 'medium', 1), upkeepPerMinute: 45, modifiers: { slippageMult: 0.6, feeMult: 0.8, traderXpMult: 3 } },
        ],
      },
    ],
  },
  {
    id: 'research-server',
    name: 'Research Servers',
    description: 'Analysts learn faster, and automation runs faster.',
    spriteId: 'equipment-research-server',
    theme: 'research',
    slots: 2,
    levels: [
      {
        cost: levelPrice(0, 'first', 'medium', 2.4),
        upkeepPerMinute: 5,
        modifiers: { analystXpMult: 1.3, automationTickSpeedMult: 1.1 },
      },
      {
        cost: levelPrice(1, 'first', 'medium', 2.4),
        upkeepPerMinute: 10,
        modifiers: { analystXpMult: 1.6, automationTickSpeedMult: 1.2 },
      },
      {
        cost: levelPrice(2, 'first', 'medium', 2.4),
        upkeepPerMinute: 18,
        modifiers: { analystXpMult: 2, automationTickSpeedMult: 1.35 },
      },
    ],
    kinds: [
      {
        id: 'model-library',
        name: 'Model Library',
        description: 'Every old study at hand. Everyone learns faster and is proud of their work, but rules get no faster.',
        levels: [
          { cost: levelPrice(0, 'small', 'medium', 1), upkeepPerMinute: 26, modifiers: { analystXpMult: 2.6, traderXpMult: 1.2, moraleOffset: 0.02 } },
          { cost: levelPrice(1, 'small', 'medium', 1), upkeepPerMinute: 38, modifiers: { analystXpMult: 3.3, traderXpMult: 1.35, moraleOffset: 0.03 } },
          { cost: levelPrice(2, 'small', 'medium', 1), upkeepPerMinute: 58, modifiers: { analystXpMult: 4.2, traderXpMult: 1.55, moraleOffset: 0.05 } },
        ],
      },
      {
        id: 'order-engine',
        name: 'Order Engine',
        description: 'Computers take over the small orders. Rules run faster and traders handle more, but nobody gets a quiet minute.',
        levels: [
          { cost: levelPrice(0, 'small', 'medium', 1), upkeepPerMinute: 26, modifiers: { analystXpMult: 1.4, automationTickSpeedMult: 1.7, bookLimitMult: 1.02, burnoutRateMult: 1.08 } },
          { cost: levelPrice(1, 'small', 'medium', 1), upkeepPerMinute: 38, modifiers: { analystXpMult: 1.4, automationTickSpeedMult: 2.2, bookLimitMult: 1.04, burnoutRateMult: 1.14 } },
          { cost: levelPrice(2, 'small', 'medium', 1), upkeepPerMinute: 58, modifiers: { analystXpMult: 1.4, automationTickSpeedMult: 3, bookLimitMult: 1.06, burnoutRateMult: 1.2 } },
        ],
      },
    ],
  },
  {
    id: 'risk-suite',
    name: 'Risk Suite',
    description: 'Better broker terms, calmer staff and earlier macro warnings.',
    spriteId: 'equipment-risk-suite',
    theme: 'risk',
    slots: 2,
    levels: [
      {
        cost: levelPrice(0, 'first', 'medium', 3),
        upkeepPerMinute: 6,
        modifiers: { feeMult: 0.86, burnoutRateMult: 0.93, macroLeadTimeTicks: lastsTicks('short', 0.33) },
      },
      {
        cost: levelPrice(1, 'first', 'medium', 3),
        upkeepPerMinute: 12,
        modifiers: { feeMult: 0.74, burnoutRateMult: 0.88, macroLeadTimeTicks: lastsTicks('short', 0.7) },
      },
      {
        cost: levelPrice(2, 'first', 'medium', 3),
        upkeepPerMinute: 20,
        modifiers: { feeMult: 0.6, burnoutRateMult: 0.82, macroLeadTimeTicks: lastsTicks('short', 1.2) },
      },
    ],
    kinds: [
      {
        id: 'prime-broker',
        name: 'Prime Broker Desk',
        description: 'The best terms in town, for whoever trades a lot. Traders handle more money, but the pressure spoils the mood.',
        levels: [
          { cost: levelPrice(0, 'small', 'medium', 1.2), upkeepPerMinute: 30, modifiers: { feeMult: 0.52, bookLimitMult: 1.03, moraleOffset: -0.01 } },
          { cost: levelPrice(1, 'small', 'medium', 1.2), upkeepPerMinute: 44, modifiers: { feeMult: 0.46, bookLimitMult: 1.05, moraleOffset: -0.02 } },
          { cost: levelPrice(2, 'small', 'medium', 1.2), upkeepPerMinute: 66, modifiers: { feeMult: 0.4, bookLimitMult: 1.07, moraleOffset: -0.03 } },
        ],
      },
      {
        id: 'early-warning',
        name: 'Early Warning',
        description: 'Bad times are seen far ahead. Calm people in a good mood, but fees like everyone else.',
        levels: [
          { cost: levelPrice(0, 'small', 'medium', 1.2), upkeepPerMinute: 30, modifiers: { burnoutRateMult: 0.7, moraleOffset: 0.03, macroLeadTimeTicks: lastsTicks('short', 1.8) } },
          { cost: levelPrice(1, 'small', 'medium', 1.2), upkeepPerMinute: 44, modifiers: { burnoutRateMult: 0.62, moraleOffset: 0.06, macroLeadTimeTicks: lastsTicks('short', 2.4) } },
          { cost: levelPrice(2, 'small', 'medium', 1.2), upkeepPerMinute: 66, modifiers: { burnoutRateMult: 0.52, moraleOffset: 0.09, macroLeadTimeTicks: lastsTicks('short', 3) } },
        ],
      },
    ],
  },
  ...EXECUTION_GEAR,
  ...RESEARCH_GEAR,
  ...PEOPLE_GEAR,
  ...RISK_GEAR,
  ...OFFBEAT_GEAR,
]

export const EQUIPMENT_BY_ID: ReadonlyMap<string, EquipmentItem> = new Map(
  EQUIPMENT.map((item) => [item.id, item]),
)
