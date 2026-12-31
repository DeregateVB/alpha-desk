import type { SpriteDefinition } from '../types/sprites'

/** Pictures of the offices beside the road and of the gear in `gear/`. Until there is a file, a badge stands for each. */

const OFFICES: readonly [id: string, alt: string, text: string, iconPath: string][] = [
  ['annex-loft', 'Garage with a loft full of cables', 'AL', 'M3 21V9l9-6 9 6v12M7 21v-8h10v8M7 17h10'],
  ['research-den', 'Study with books up to the ceiling', 'RD', 'M4 4h16v16H4zM4 9h16M4 15h16M8 4v5M13 9v6M9 15v5'],
  ['prime-execution-hub', 'Low building with cables to the exchange', 'PH', 'M3 20V10h18v10zM13 3l-4 7h5l-3 7'],
  ['midtown-exchange-floor', 'Wide building in the middle of town', 'MX', 'M2 21V8h20v13M6 8V4h12v4M6 12h2M11 12h2M16 12h2M6 16h2M11 16h2M16 16h2'],
  ['quant-campus', 'Low buildings around a lawn', 'QC', 'M2 20v-8h6v8M16 20v-8h6v8M9 20V7h6v13M1 20h22M12 7V3'],
  ['sovereign-citadel', 'Fortress with a ring in the sky', 'SC', 'M4 21V11l4-3 4 3 4-3 4 3v10zM2 6c4-4 16-4 20 0M12 3v4'],
]

const GEAR: readonly [id: string, alt: string, text: string, color: string][] = [
  ['dark-pool-tap', 'Dark-Pool Tap', 'DP', '#7cb7ff'],
  ['microwave-link', 'Microwave Link', 'ML', '#7cb7ff'],
  ['iceberg-slicer', 'Iceberg Slicer', 'IS', '#7cb7ff'],
  ['fix-gateway', 'FIX Gateway Rack', 'FG', '#7cb7ff'],
  ['auction-clock', 'Auction Clock', 'AC', '#7cb7ff'],
  ['satellite-downlink', 'Satellite Downlink', 'SD', '#c39bff'],
  ['filing-scraper', 'Filing Scraper', 'FS', '#c39bff'],
  ['macro-war-room', 'Macro War Room', 'MW', '#c39bff'],
  ['patent-ledger', 'Patent Ledger', 'PL', '#c39bff'],
  ['sentiment-mirror', 'Sentiment Mirror', 'SM', '#c39bff'],
  ['circadian-lighting', 'Circadian Lighting', 'CL', '#5fd08a'],
  ['acoustic-pods', 'Acoustic Pods', 'AP', '#5fd08a'],
  ['sabbatical-lounge', 'Sabbatical Lounge', 'SL', '#5fd08a'],
  ['peer-review-wall', 'Peer Review Wall', 'PR', '#5fd08a'],
  ['kill-switch', 'Kill-Switch Console', 'KS', '#ffb454'],
  ['audit-vault', 'Audit Vault', 'AV', '#ffb454'],
  ['stress-simulator', 'Stress Simulator', 'SS', '#ffb454'],
  ['counterparty-radar', 'Counterparty Radar', 'CR', '#ffb454'],
  ['vinyl-rack', 'Vinyl & Tube Rack', 'VT', '#f29bb8'],
  ['memo-tubes', 'Pneumatic Memo Tubes', 'PM', '#f29bb8'],
  ['aquarium-partition', 'Aquarium Partition', 'AP', '#f29bb8'],
  ['boardroom-humidor', 'Boardroom Humidor', 'BH', '#f29bb8'],
]

export const OFFICE_AND_GEAR_SPRITES: readonly SpriteDefinition[] = [
  ...OFFICES.map(([id, alt, text, iconPath]): SpriteDefinition => ({
    id: `office-${id}`,
    category: 'offices',
    alt,
    states: { idle: { src: `sprites/offices/${id}.png` } },
    fallback: { text, iconPath, color: '#b8a5ff' },
    pixelated: true,
  })),
  ...GEAR.map(([id, alt, text, color]): SpriteDefinition => ({
    id: `equipment-${id}`,
    category: 'equipment',
    alt,
    states: { idle: { src: `sprites/equipment/${id}.png` } },
    fallback: { text, color },
    pixelated: true,
  })),
]
