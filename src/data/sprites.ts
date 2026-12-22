import type { SpriteDefinition } from '../types/sprites'

/** Images are optional. Missing files show the fallback badge. */
export const SPRITES: readonly SpriteDefinition[] = [
  // Assets
  {
    id: 'asset-nova',
    category: 'assets',
    alt: 'Novacore Systems logo',
    states: { idle: { src: 'sprites/assets/nova.png' } },
    fallback: {
      text: 'NV',
      iconPath: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
      color: '#7cb7ff',
    },
    pixelated: true,
  },
  {
    id: 'asset-helio',
    category: 'assets',
    alt: 'Helio Grid Energy logo',
    states: { idle: { src: 'sprites/assets/helio.png' } },
    fallback: { text: 'HG', iconPath: 'M13 3L5 14h6l-1 7 8-11h-6z', color: '#ffb454' },
    pixelated: true,
  },
  {
    id: 'asset-mercy',
    category: 'assets',
    alt: 'Mercy Biolabs logo',
    states: { idle: { src: 'sprites/assets/mercy.png' } },
    fallback: { text: 'MB', iconPath: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z', color: '#f29bb8' },
    pixelated: true,
  },
  {
    id: 'asset-adx',
    category: 'assets',
    alt: 'Alpha Desk Core Index logo',
    states: { idle: { src: 'sprites/assets/adx.png' } },
    fallback: { text: 'IX', iconPath: 'M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5', color: '#b8a5ff' },
    pixelated: true,
  },

  // Staff
  {
    id: 'staff-junior-trader',
    category: 'staff',
    alt: 'Junior trader at a desk',
    states: {
      idle: { src: 'sprites/staff/junior-trader-idle.png' },
      active: { src: 'sprites/staff/junior-trader-active.png' },
      stressed: { src: 'sprites/staff/junior-trader-stressed.png' },
    },
    fallback: { text: 'TR', color: '#ffb454' },
    pixelated: true,
  },
  {
    id: 'staff-research-analyst',
    category: 'staff',
    alt: 'Research analyst reading a report',
    states: {
      idle: { src: 'sprites/staff/research-analyst-idle.png' },
      active: { src: 'sprites/staff/research-analyst-active.png' },
      stressed: { src: 'sprites/staff/research-analyst-stressed.png' },
    },
    fallback: { text: 'AN', color: '#7cb7ff' },
    pixelated: true,
  },
  {
    id: 'staff-macro-trader',
    category: 'staff',
    alt: 'Macro trader watching the news',
    states: {
      idle: { src: 'sprites/staff/macro-trader-idle.png' },
      active: { src: 'sprites/staff/macro-trader-active.png' },
      stressed: { src: 'sprites/staff/macro-trader-stressed.png' },
    },
    fallback: { text: 'MT', color: '#ffb454' },
    pixelated: true,
  },
  {
    id: 'staff-quant-trader',
    category: 'staff',
    alt: 'Quant trader in front of code',
    states: {
      idle: { src: 'sprites/staff/quant-trader-idle.png' },
      active: { src: 'sprites/staff/quant-trader-active.png' },
      stressed: { src: 'sprites/staff/quant-trader-stressed.png' },
    },
    fallback: { text: 'QT', color: '#ffb454' },
    pixelated: true,
  },
  {
    id: 'staff-macro-strategist',
    category: 'staff',
    alt: 'Macro strategist at a whiteboard',
    states: {
      idle: { src: 'sprites/staff/macro-strategist-idle.png' },
      active: { src: 'sprites/staff/macro-strategist-active.png' },
      stressed: { src: 'sprites/staff/macro-strategist-stressed.png' },
    },
    fallback: { text: 'MS', color: '#7cb7ff' },
    pixelated: true,
  },
  {
    id: 'staff-quant-researcher',
    category: 'staff',
    alt: 'Quant researcher with a model',
    states: {
      idle: { src: 'sprites/staff/quant-researcher-idle.png' },
      active: { src: 'sprites/staff/quant-researcher-active.png' },
      stressed: { src: 'sprites/staff/quant-researcher-stressed.png' },
    },
    fallback: { text: 'QR', color: '#7cb7ff' },
    pixelated: true,
  },

  // Offices
  {
    id: 'office-spare-bedroom',
    category: 'offices',
    alt: 'Spare bedroom office',
    states: { idle: { src: 'sprites/offices/spare-bedroom.png' } },
    fallback: { text: 'BR', color: '#b8a5ff' },
    pixelated: true,
  },
  {
    id: 'office-shared-loft',
    category: 'offices',
    alt: 'Shared loft office',
    states: { idle: { src: 'sprites/offices/shared-loft.png' } },
    fallback: { text: 'LF', color: '#b8a5ff' },
    pixelated: true,
  },

  // Equipment
  {
    id: 'equipment-dual-monitors',
    category: 'equipment',
    alt: 'Two monitors side by side',
    states: { idle: { src: 'sprites/equipment/dual-monitors.png' } },
    fallback: { text: 'DM', color: '#7cb7ff' },
    pixelated: true,
  },
  {
    id: 'equipment-espresso-machine',
    category: 'equipment',
    alt: 'Espresso machine',
    states: { idle: { src: 'sprites/equipment/espresso-machine.png' } },
    fallback: { text: 'EM', color: '#f29bb8' },
    pixelated: true,
  },
]

export const SPRITES_BY_ID: ReadonlyMap<string, SpriteDefinition> = new Map(
  SPRITES.map((sprite) => [sprite.id, sprite]),
)
