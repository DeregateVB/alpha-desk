import { goalPrice } from './money'
import { lastsTicks } from './pace'
import type { OfficeTier } from '../types/game'

/**
 * Cheapest first: the player moves up one tier at a time, and a new game starts
 * in the first. Never rename or remove an id that has shipped.
 */
export const OFFICE_TIERS: readonly [OfficeTier, ...OfficeTier[]] = [
  {
    id: 'home-office',
    name: 'Home Office',
    description: 'A desk in the spare room. No rent, not much space.',
    spriteId: 'office-home-office',
    cost: 0,
    rentPerMinute: 0,
    staffSlots: 2,
    equipmentSlots: 2,
  },
  {
    id: 'co-working-suite',
    name: 'Co-Working Suite',
    description: 'A private room among startups. People learn from each other.',
    spriteId: 'office-co-working-suite',
    cost: goalPrice('first', 'long'),
    rentPerMinute: 30,
    staffSlots: 4,
    equipmentSlots: 4,
    modifiers: { traderXpMult: 1.05, analystXpMult: 1.05 },
  },
  {
    id: 'boutique-city-office',
    name: 'Boutique City Office',
    description: 'A good address, quiet rooms and better broker terms.',
    spriteId: 'office-boutique-city-office',
    cost: goalPrice('small', 'medium', 3),
    rentPerMinute: 110,
    staffSlots: 6,
    equipmentSlots: 6,
    modifiers: { feeMult: 0.92, traderXpMult: 1.1, analystXpMult: 1.1, burnoutRateMult: 0.92 },
  },
  {
    id: 'institutional-trading-floor',
    name: 'Institutional Trading Floor',
    description: 'Direct market access and a floor full of screens.',
    spriteId: 'office-institutional-trading-floor',
    cost: goalPrice('small', 'long', 2),
    rentPerMinute: 420,
    staffSlots: 12,
    equipmentSlots: 10,
    modifiers: {
      slippageMult: 0.8,
      feeMult: 0.85,
      traderXpMult: 1.2,
      analystXpMult: 1.2,
      burnoutRateMult: 0.85,
      macroLeadTimeTicks: lastsTicks('short', 0.5),
      automationTickSpeedMult: 1.2,
    },
  },
]
