import type { SectorDefinition } from '../types/game'

/**
 * Every sector that a stock can belong to. Append to add content. Never rename
 * or remove an id that has shipped: assignments and rules refer to it.
 */
export const SECTORS: readonly SectorDefinition[] = [
  {
    id: 'Technology',
    volatility: 0.16,
    color: '#7cb7ff',
    iconPath: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  },
  { id: 'Energy', volatility: 0.14, color: '#ffb454', iconPath: 'M13 3L5 14h6l-1 7 8-11h-6z' },
  {
    id: 'Healthcare',
    volatility: 0.1,
    color: '#f29bb8',
    iconPath: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z',
  },
  {
    id: 'Finance',
    volatility: 0.12,
    color: '#5fd08a',
    iconPath: 'M3 9l9-5 9 5zM5 9v9M10 9v9M14 9v9M19 9v9M3 20h18',
  },
  {
    id: 'Consumer',
    volatility: 0.09,
    color: '#ff9e7a',
    iconPath: 'M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2',
  },
  {
    id: 'Industrials',
    volatility: 0.11,
    color: '#c7b38a',
    iconPath: 'M3 20V10l6 4v-4l6 4V5h4v15zM7 17h2M13 17h2',
  },
  { id: 'Materials', volatility: 0.15, color: '#d6a2ff', iconPath: 'M12 3l8 6-8 12L4 9zM4 9h16' },
  {
    id: 'Utilities',
    volatility: 0.07,
    color: '#66d3d6',
    iconPath: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z',
  },
  {
    id: 'Real Estate',
    volatility: 0.1,
    color: '#b8a5ff',
    iconPath: 'M5 21V4h9v17M14 10h5v11M3 21h18M8 8h3M8 12h3M8 16h3',
  },
  {
    id: 'Communication',
    volatility: 0.1,
    color: '#f0d264',
    iconPath: 'M12 12v9M8 21h8M8.5 15.5a5 5 0 1 1 7 0M5.5 18a9 9 0 1 1 13 0',
  },
  {
    id: 'Semiconductors',
    volatility: 0.17,
    color: '#8fe0c8',
    iconPath: 'M8 8h8v8H8zM4 4h16v16H4zM12 4v4M12 16v4M4 12h4M16 12h4',
  },
  { id: 'Power Grid', volatility: 0.13, color: '#e8e27a', iconPath: 'M8 21l4-18 4 18M6 9h12M7 14h10M9.5 14L15 21M14.5 14L9 21' },
  { id: 'Logistics', volatility: 0.1, color: '#e0a07a', iconPath: 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4M17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4' },
  { id: 'Biotech', volatility: 0.17, color: '#e58ad8', iconPath: 'M7 3c0 6 10 6 10 12v6M17 3c0 6-10 6-10 12v6M8 6h8M8 18h8M10 12h4' },
  { id: 'Aerospace', volatility: 0.11, color: '#9db4d6', iconPath: 'M12 3v18M12 9L3 14v2l9-3 9 3v-2zM12 18l-3 2v1h6v-1z' },
  { id: 'Staples', volatility: 0.06, color: '#c5d38a', iconPath: 'M7 9h10v12H7zM9 9V6h6v3M10 3h4v3M7 14h10' },
]
