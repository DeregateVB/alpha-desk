import type { OfficeTier } from '../types/game'

/** Placeholder content, cheapest first: previewed in the UI, not buyable yet. */
export const OFFICE_TIERS: readonly OfficeTier[] = [
  {
    id: 'spare-bedroom',
    name: 'Spare Bedroom',
    description: 'One desk, one screen, no rent.',
    spriteId: 'office-spare-bedroom',
    cost: 0,
    rentPerMinute: 0,
    staffSlots: 0,
    equipmentSlots: 1,
  },
  {
    id: 'shared-loft',
    name: 'Shared Loft',
    description: 'Room for a first small team.',
    spriteId: 'office-shared-loft',
    cost: 15_000,
    rentPerMinute: 40,
    staffSlots: 3,
    equipmentSlots: 3,
  },
]
