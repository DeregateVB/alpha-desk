import { levelPrice } from './money'
import { lastsTicks } from './pace'
import type { EquipmentItem } from '../types/game'

/**
 * Append to add content. Never rename or remove an id that has shipped. Each
 * level states its full effect and upkeep, not the change from the level before.
 */
export const EQUIPMENT: readonly EquipmentItem[] = [
  {
    id: 'espresso-machine',
    name: 'Espresso Machine',
    description: 'Staff burn out more slowly.',
    spriteId: 'equipment-espresso-machine',
    slots: 1,
    levels: [
      { cost: levelPrice(0, 'first', 'short', 3), upkeepPerMinute: 2, modifiers: { burnoutRateMult: 0.92 } },
      { cost: levelPrice(1, 'first', 'short', 3), upkeepPerMinute: 3, modifiers: { burnoutRateMult: 0.87 } },
      { cost: levelPrice(2, 'first', 'short', 3), upkeepPerMinute: 5, modifiers: { burnoutRateMult: 0.82 } },
    ],
  },
  {
    id: 'dual-monitors',
    name: 'Dual Monitors',
    description: 'Cleaner order entry, less slippage.',
    spriteId: 'equipment-dual-monitors',
    slots: 1,
    levels: [
      { cost: levelPrice(0, 'first', 'medium', 0.5), upkeepPerMinute: 1, modifiers: { slippageMult: 0.85 } },
      { cost: levelPrice(1, 'first', 'medium', 0.5), upkeepPerMinute: 2, modifiers: { slippageMult: 0.75 } },
      { cost: levelPrice(2, 'first', 'medium', 0.5), upkeepPerMinute: 3, modifiers: { slippageMult: 0.62 } },
    ],
  },
  {
    id: 'ergonomic-desks',
    name: 'Ergonomic Desks',
    description: 'Healthy backs. Much slower burnout.',
    spriteId: 'equipment-ergonomic-desks',
    slots: 1,
    levels: [
      { cost: levelPrice(0, 'first', 'medium'), upkeepPerMinute: 2, modifiers: { burnoutRateMult: 0.86 } },
      { cost: levelPrice(1, 'first', 'medium'), upkeepPerMinute: 4, modifiers: { burnoutRateMult: 0.77 } },
      { cost: levelPrice(2, 'first', 'medium'), upkeepPerMinute: 7, modifiers: { burnoutRateMult: 0.66 } },
    ],
  },
  {
    id: 'trading-terminal',
    name: 'Trading Terminals',
    description: 'Pro order routing. Traders pay less and learn faster.',
    spriteId: 'equipment-trading-terminal',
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
  },
  {
    id: 'research-server',
    name: 'Research Servers',
    description: 'Analysts learn faster, and automation runs faster.',
    spriteId: 'equipment-research-server',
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
  },
  {
    id: 'risk-suite',
    name: 'Risk Suite',
    description: 'Better broker terms, calmer staff and earlier macro warnings.',
    spriteId: 'equipment-risk-suite',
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
  },
]

export const EQUIPMENT_BY_ID: ReadonlyMap<string, EquipmentItem> = new Map(
  EQUIPMENT.map((item) => [item.id, item]),
)
