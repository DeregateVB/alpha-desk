import type { SpriteDefinition } from '../types/sprites'
import { OFFICE_AND_GEAR_SPRITES } from './gearSprites'
import { SECTORS } from './sectors'
import { LISTED_STOCKS } from './stocks'

/** Logos of the stock list. The look comes from the sector until there is an image. */
const STOCK_SPRITES: readonly SpriteDefinition[] = LISTED_STOCKS.map((def) => {
  const sector = SECTORS.find(({ id }) => id === def.sector)
  return {
    id: def.spriteId,
    category: 'assets',
    alt: `${def.name} logo`,
    states: { idle: { src: `sprites/assets/${def.id}.png` } },
    fallback: {
      text: def.ticker.slice(0, 2),
      iconPath: sector?.iconPath,
      color: sector?.color ?? '#8fa199',
    },
    pixelated: true,
  }
})

/** Logos of companies that go public during the game. */
const SECTOR_SPRITES: readonly SpriteDefinition[] = SECTORS.map(({ id, iconPath, color }) => ({
  id: `sector-${id}`,
  category: 'assets',
  alt: `${id} logo`,
  states: { idle: { src: `sprites/sectors/${id.toLowerCase().replace(' ', '-')}.png` } },
  fallback: { text: id.slice(0, 2), iconPath, color },
  pixelated: true,
}))

/** Images are optional. Missing files show the fallback badge. */
export const SPRITES: readonly SpriteDefinition[] = [
  ...SECTOR_SPRITES,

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
  {
    id: 'asset-adxi',
    category: 'assets',
    alt: 'Alpha Desk Inverse Index logo',
    states: { idle: { src: 'sprites/assets/adxi.png' } },
    fallback: { text: 'IV', iconPath: 'M3 6l6 6 4-4 8 9M21 11v6h-6', color: '#ff8078' },
    pixelated: true,
  },
  ...STOCK_SPRITES,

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
  {
    id: 'staff-risk-officer',
    category: 'staff',
    alt: 'Risk officer with a red pen',
    states: {
      idle: { src: 'sprites/staff/risk-officer-idle.png' },
      active: { src: 'sprites/staff/risk-officer-active.png' },
      stressed: { src: 'sprites/staff/risk-officer-stressed.png' },
    },
    fallback: { text: 'RO', color: '#c39bff' },
    pixelated: true,
  },
  {
    id: 'staff-office-manager',
    category: 'staff',
    alt: 'Office manager with a clipboard',
    states: {
      idle: { src: 'sprites/staff/office-manager-idle.png' },
      active: { src: 'sprites/staff/office-manager-active.png' },
      stressed: { src: 'sprites/staff/office-manager-stressed.png' },
    },
    fallback: { text: 'OM', color: '#c39bff' },
    pixelated: true,
  },
  {
    id: 'staff-desk-leader',
    category: 'staff',
    alt: 'Desk leader in front of a team',
    states: {
      idle: { src: 'sprites/staff/desk-leader-idle.png' },
      active: { src: 'sprites/staff/desk-leader-active.png' },
      stressed: { src: 'sprites/staff/desk-leader-stressed.png' },
    },
    fallback: { text: 'DL', color: '#c39bff' },
    pixelated: true,
  },
  {
    id: 'staff-systems-engineer',
    category: 'staff',
    alt: 'Systems engineer behind three screens',
    states: {
      idle: { src: 'sprites/staff/systems-engineer-idle.png' },
      active: { src: 'sprites/staff/systems-engineer-active.png' },
      stressed: { src: 'sprites/staff/systems-engineer-stressed.png' },
    },
    fallback: { text: 'SE', color: '#6bd6ff' },
    pixelated: true,
  },
  {
    id: 'staff-dealmaker',
    category: 'staff',
    alt: 'Dealmaker with a phone at each ear',
    states: {
      idle: { src: 'sprites/staff/dealmaker-idle.png' },
      active: { src: 'sprites/staff/dealmaker-active.png' },
      stressed: { src: 'sprites/staff/dealmaker-stressed.png' },
    },
    fallback: { text: 'DM', color: '#ff9f6b' },
    pixelated: true,
  },
  {
    id: 'staff-client-manager',
    category: 'staff',
    alt: 'Client manager who shakes hands',
    states: {
      idle: { src: 'sprites/staff/client-manager-idle.png' },
      active: { src: 'sprites/staff/client-manager-active.png' },
      stressed: { src: 'sprites/staff/client-manager-stressed.png' },
    },
    fallback: { text: 'CM', color: '#c39bff' },
    pixelated: true,
  },
  {
    id: 'staff-hr-manager',
    category: 'staff',
    alt: 'HR manager with a notebook',
    states: {
      idle: { src: 'sprites/staff/hr-manager-idle.png' },
      active: { src: 'sprites/staff/hr-manager-active.png' },
      stressed: { src: 'sprites/staff/hr-manager-stressed.png' },
    },
    fallback: { text: 'HR', color: '#c39bff' },
    pixelated: true,
  },

  // Offices
  {
    id: 'office-home-office',
    category: 'offices',
    alt: 'Desk in a home office',
    states: { idle: { src: 'sprites/offices/home-office.png' } },
    fallback: {
      text: 'HO',
      iconPath: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6',
      color: '#b8a5ff',
    },
    pixelated: true,
  },
  {
    id: 'office-co-working-suite',
    category: 'offices',
    alt: 'Shared co-working suite',
    states: { idle: { src: 'sprites/offices/co-working-suite.png' } },
    fallback: {
      text: 'CW',
      iconPath: 'M4 20V8h16v12zM4 14h16M12 8v12M8 8V5h8v3',
      color: '#b8a5ff',
    },
    pixelated: true,
  },
  {
    id: 'office-boutique-city-office',
    category: 'offices',
    alt: 'Boutique office in the city',
    states: { idle: { src: 'sprites/offices/boutique-city-office.png' } },
    fallback: {
      text: 'BO',
      iconPath: 'M6 21V4h12v17M3 21h18M10 8h1M14 8h1M10 12h1M14 12h1M10 21v-5h4v5',
      color: '#b8a5ff',
    },
    pixelated: true,
  },
  {
    id: 'office-institutional-trading-floor',
    category: 'offices',
    alt: 'Institutional trading floor',
    states: { idle: { src: 'sprites/offices/institutional-trading-floor.png' } },
    fallback: {
      text: 'TF',
      iconPath: 'M3 21V10h6V3h6v7h6v11zM12 6v1M12 10v1M12 14v1M6 14v1M18 14v1M6 18v1M18 18v1M12 18v1',
      color: '#b8a5ff',
    },
    pixelated: true,
  },
  {
    id: 'office-finance-tower',
    category: 'offices',
    alt: 'Tall tower with a lit top',
    states: { idle: { src: 'sprites/offices/finance-tower.png' } },
    fallback: {
      text: 'FT',
      iconPath: 'M8 21V6l4-4 4 4v15M4 21h16M10 9h1M13 9h1M10 13h1M13 13h1M10 17h1M13 17h1',
      color: '#b8a5ff',
    },
    pixelated: true,
  },
  {
    id: 'office-global-headquarters',
    category: 'offices',
    alt: 'Ring of buildings around a globe',
    states: { idle: { src: 'sprites/offices/global-headquarters.png' } },
    fallback: {
      text: 'HQ',
      iconPath: 'M2 21V11h4v10M18 21V11h4v10M9 21V5h6v16M1 21h22M12 5V2M4 14v1M20 14v1M12 9v1M12 13v1M12 17v1',
      color: '#b8a5ff',
    },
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
  {
    id: 'equipment-trading-terminal',
    category: 'equipment',
    alt: 'Trading terminal',
    states: { idle: { src: 'sprites/equipment/trading-terminal.png' } },
    fallback: {
      text: 'TT',
      iconPath: 'M3 4h18v12H3zM8 20h8M12 16v4M6 12l3-3 3 2 5-4',
      color: '#7cb7ff',
    },
    pixelated: true,
  },
  {
    id: 'equipment-research-server',
    category: 'equipment',
    alt: 'Research server rack',
    states: { idle: { src: 'sprites/equipment/research-server.png' } },
    fallback: {
      text: 'RS',
      iconPath: 'M5 3h14v5H5zM5 10h14v5H5zM5 17h14v4H5zM8 5.5h1M8 12.5h1M8 19h1',
      color: '#7cb7ff',
    },
    pixelated: true,
  },
  {
    id: 'equipment-ergonomic-desks',
    category: 'equipment',
    alt: 'Height-adjustable desk',
    states: { idle: { src: 'sprites/equipment/ergonomic-desks.png' } },
    fallback: {
      text: 'ED',
      iconPath: 'M3 9h18M6 9v11M18 9v11M4 20h4M16 20h4M9 9V4h6v5',
      color: '#5fd08a',
    },
    pixelated: true,
  },
  {
    id: 'equipment-risk-suite',
    category: 'equipment',
    alt: 'Risk control suite',
    states: { idle: { src: 'sprites/equipment/risk-suite.png' } },
    fallback: {
      text: 'RK',
      iconPath: 'M12 3l8 3v6c0 4-3 7-8 9-5-2-8-5-8-9V6zM8.5 12l2.5 2.5 4.5-5',
      color: '#ffb454',
    },
    pixelated: true,
  },
  ...OFFICE_AND_GEAR_SPRITES,
]

export const SPRITES_BY_ID: ReadonlyMap<string, SpriteDefinition> = new Map(
  SPRITES.map((sprite) => [sprite.id, sprite]),
)
