import type { EquipmentDefinition } from '../types/game'

/** Placeholder content: previewed in the UI, not buyable yet. */
export const EQUIPMENT: readonly EquipmentDefinition[] = [
  {
    id: 'dual-monitors',
    name: 'Dual Monitors',
    description: 'Cleaner order entry, less slippage.',
    spriteId: 'equipment-dual-monitors',
    cost: 1_200,
    upkeepPerMinute: 2,
    modifiers: { slippageMult: 0.9 },
  },
  {
    id: 'espresso-machine',
    name: 'Espresso Machine',
    description: 'Staff burn out more slowly.',
    spriteId: 'equipment-espresso-machine',
    cost: 800,
    upkeepPerMinute: 4,
    modifiers: { burnoutRateMult: 0.9 },
  },
]
