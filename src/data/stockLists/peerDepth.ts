import type { StockDefinition } from '../../types/game'
import { listStock } from '../listStock'

/** More peers for the industries that had fewer than 20 stocks, so that comparing has more to go on. Append only. */
export const PEER_STOCKS: readonly StockDefinition[] = [
  // Utilities
  listStock({ id: 'well', ticker: 'WELL', name: 'Wellspring Water', sector: 'Utilities', product: 'power', basePrice: 52, marketCapBn: 18, priceEarnings: 19, netMargin: 0.12, volatility: 0.17, beta: 0.45, dividendYield: 0.038 }),
  listStock({ id: 'ambr', ticker: 'AMBR', name: 'Amber Valley Power', sector: 'Utilities', product: 'power', basePrice: 41, marketCapBn: 9.5, priceEarnings: 16, netMargin: 0.11, volatility: 0.18, beta: 0.5, dividendYield: 0.042 }),
  listStock({ id: 'dyna', ticker: 'DYNA', name: 'Dynamo Heritage', sector: 'Utilities', product: 'power', basePrice: 77, marketCapBn: 44, priceEarnings: 21, netMargin: 0.13, volatility: 0.16, beta: 0.4, dividendYield: 0.035 }),
  listStock({ id: 'hrbl', ticker: 'HRBL', name: 'Harborlight Electric', sector: 'Utilities', product: 'power', basePrice: 29, marketCapBn: 4.2, priceEarnings: 15, netMargin: 0.09, volatility: 0.19, beta: 0.55, dividendYield: 0.046 }),
  listStock({ id: 'frng', ticker: 'FRNG', name: 'Fern Ridge Renewables', sector: 'Utilities', product: 'power', basePrice: 23, marketCapBn: 2.6, priceEarnings: 32, netMargin: 0.08, volatility: 0.4, beta: 0.85, dividendYield: 0.012 }),
  listStock({ id: 'cndt', ticker: 'CNDT', name: 'Conduit Metro Energy', sector: 'Utilities', product: 'power', basePrice: 64, marketCapBn: 27, priceEarnings: 17, netMargin: 0.1, volatility: 0.15, beta: 0.4, dividendYield: 0.04 }),
  listStock({ id: 'tdln', ticker: 'TDLN', name: 'Tidelane Hydro', sector: 'Utilities', product: 'power', basePrice: 17, marketCapBn: 1.1, priceEarnings: 24, netMargin: 0.09, volatility: 0.33, beta: 0.75, dividendYield: 0.022 }),
  // Real Estate
  listStock({ id: 'loft', ticker: 'LOFT', name: 'Loftyard Homes', sector: 'Real Estate', product: 'property', basePrice: 36, marketCapBn: 6.4, priceEarnings: 17, netMargin: 0.21, volatility: 0.3, beta: 0.95, dividendYield: 0.033 }),
  listStock({ id: 'grng', ticker: 'GRNG', name: 'Grange Farmland Trust', sector: 'Real Estate', product: 'property', basePrice: 48, marketCapBn: 4.8, priceEarnings: 22, netMargin: 0.27, volatility: 0.2, beta: 0.65, dividendYield: 0.031 }),
  listStock({ id: 'keys', ticker: 'KEYS', name: 'Keystone Rentals', sector: 'Real Estate', product: 'property', basePrice: 92, marketCapBn: 31, priceEarnings: 28, netMargin: 0.24, volatility: 0.23, beta: 0.8, dividendYield: 0.029 }),
  listStock({ id: 'plza', ticker: 'PLZA', name: 'Plazamont', sector: 'Real Estate', product: 'property', basePrice: 27, marketCapBn: 9.2, priceEarnings: 14, netMargin: 0.18, volatility: 0.34, beta: 1.15, dividendYield: 0.052 }),
  listStock({ id: 'vaul', ticker: 'VAUL', name: 'Vaultside Storage', sector: 'Real Estate', product: 'property', basePrice: 115, marketCapBn: 22, priceEarnings: 30, netMargin: 0.33, volatility: 0.24, beta: 0.75, dividendYield: 0.027 }),
  listStock({ id: 'camp', ticker: 'CAMP', name: 'Campuslet', sector: 'Real Estate', product: 'property', basePrice: 15, marketCapBn: 1.2, priceEarnings: 19, netMargin: 0.14, volatility: 0.4, beta: 1.1, dividendYield: 0.044 }),
  // Finance
  listStock({ id: 'pnsn', ticker: 'PNSN', name: 'Pensionary Trust', sector: 'Finance', product: 'finance', basePrice: 84, marketCapBn: 38, priceEarnings: 13, netMargin: 0.19, volatility: 0.22, beta: 0.9, dividendYield: 0.04 }),
  listStock({ id: 'swft', ticker: 'SWFT', name: 'Swiftsettle', sector: 'Finance', product: 'finance', basePrice: 56, marketCapBn: 14, priceEarnings: 29, netMargin: 0.18, volatility: 0.34, beta: 1.2, dividendYield: 0.006 }),
  listStock({ id: 'mutl', ticker: 'MUTL', name: 'Mutual Harbor', sector: 'Finance', product: 'finance', basePrice: 33, marketCapBn: 7.5, priceEarnings: 11, netMargin: 0.14, volatility: 0.25, beta: 1.05, dividendYield: 0.045 }),
  listStock({ id: 'agio', ticker: 'AGIO', name: 'Agio Brokers', sector: 'Finance', product: 'finance', basePrice: 21, marketCapBn: 2.1, priceEarnings: 16, netMargin: 0.13, volatility: 0.48, beta: 1.45, dividendYield: 0.014 }),
  // Communication
  listStock({ id: 'wave', ticker: 'WAVE', name: 'Wavelength Radio', sector: 'Communication', product: 'media', basePrice: 24, marketCapBn: 3.1, priceEarnings: 12, netMargin: 0.11, volatility: 0.34, beta: 1, dividendYield: 0.041 }),
  listStock({ id: 'link', ticker: 'LINK', name: 'Linkspan Telecom', sector: 'Communication', product: 'telecom', basePrice: 47, marketCapBn: 58, priceEarnings: 13, netMargin: 0.13, volatility: 0.2, beta: 0.6, dividendYield: 0.055 }),
  listStock({ id: 'airw', ticker: 'AIRW', name: 'Airwise Mobile', sector: 'Communication', product: 'telecom', basePrice: 31, marketCapBn: 12, priceEarnings: 18, netMargin: 0.09, volatility: 0.3, beta: 0.85, dividendYield: 0.031 }),
  listStock({ id: 'pixr', ticker: 'PIXR', name: 'Prism Reel Studios', sector: 'Communication', product: 'media', basePrice: 68, marketCapBn: 17, priceEarnings: 31, netMargin: 0.1, volatility: 0.45, beta: 1.25, dividendYield: 0 }),
  // Energy
  listStock({ id: 'basn', ticker: 'BASN', name: 'Basin Ridge Petroleum', sector: 'Energy', product: 'oil', basePrice: 59, marketCapBn: 33, priceEarnings: 10, netMargin: 0.14, volatility: 0.34, beta: 1.2, dividendYield: 0.047 }),
  listStock({ id: 'cmpr', ticker: 'CMPR', name: 'Compressa Services', sector: 'Energy', product: 'machines', basePrice: 34, marketCapBn: 6.8, priceEarnings: 17, netMargin: 0.09, volatility: 0.48, beta: 1.35, dividendYield: 0.018 }),
  listStock({ id: 'barg', ticker: 'BARG', name: 'Bargeway Fuels', sector: 'Energy', product: 'transport', basePrice: 22, marketCapBn: 2.4, priceEarnings: 12, netMargin: 0.07, volatility: 0.37, beta: 1.1, dividendYield: 0.055 }),
  // Healthcare
  listStock({ id: 'rmdy', ticker: 'RMDY', name: 'Remedy Lane Clinics', sector: 'Healthcare', product: 'care', basePrice: 73, marketCapBn: 19, priceEarnings: 24, netMargin: 0.08, volatility: 0.27, beta: 0.8, dividendYield: 0.012 }),
  listStock({ id: 'spln', ticker: 'SPLN', name: 'Splintline Devices', sector: 'Healthcare', product: 'machines', basePrice: 44, marketCapBn: 8.6, priceEarnings: 27, netMargin: 0.14, volatility: 0.32, beta: 0.9, dividendYield: 0.006 }),
  // Industrials
  listStock({ id: 'gird', ticker: 'GIRD', name: 'Girderworks', sector: 'Industrials', product: 'machines', basePrice: 66, marketCapBn: 13, priceEarnings: 18, netMargin: 0.1, volatility: 0.3, beta: 1.15, dividendYield: 0.021 }),
  listStock({ id: 'axle', ticker: 'AXLE', name: 'Axleford Components', sector: 'Industrials', product: 'car-parts', basePrice: 28, marketCapBn: 3.9, priceEarnings: 13, netMargin: 0.07, volatility: 0.38, beta: 1.25, dividendYield: 0.028 }),
  // Consumer
  listStock({ id: 'pnty', ticker: 'PNTY', name: 'Pantry Row', sector: 'Consumer', product: 'food', basePrice: 39, marketCapBn: 11, priceEarnings: 17, netMargin: 0.06, volatility: 0.19, beta: 0.55, dividendYield: 0.03 }),
]
