import type { StockDefinition, StockListing } from '../types/game'

/**
 * The stock list. Append a line to add a stock: its logo follows from its
 * sector, and prices, traders and rules pick it up by themselves. Never rename
 * or remove an id that has shipped, because saves refer to it.
 */

const BILLION = 1_000_000_000
const PAYOUT_INTERVAL_TICKS = 1260

export function listStock(listing: StockListing): StockDefinition {
  const { id, ticker, name, sector, basePrice, netMargin, volatility, beta } = listing
  const marketCap = listing.marketCapBn * BILLION
  return {
    id,
    ticker,
    name,
    kind: 'stock',
    sector,
    spriteId: `asset-${id}`,
    price: listing.price ?? basePrice,
    basePrice,
    volatility,
    beta,
    ...(listing.floatShare !== undefined && { floatShare: listing.floatShare }),
    company: {
      productId: listing.product,
      sharesOutstanding: marketCap / basePrice,
      revenueAnnual: marketCap / listing.priceEarnings / netMargin,
      netMargin,
    },
    expenseRatioAnnual: 0,
    dividendYieldAnnual: listing.dividendYield,
    payoutIntervalTicks: PAYOUT_INTERVAL_TICKS,
    dripEnabled: false,
  }
}

export const LISTED_STOCKS: readonly StockDefinition[] = [
  // Technology
  listStock({ id: 'kern', ticker: 'KERN', name: 'Kernel Forge', sector: 'Technology', product: 'software', basePrice: 210, marketCapBn: 180, priceEarnings: 34, netMargin: 0.24, volatility: 0.38, beta: 1.25, dividendYield: 0.006 }),
  listStock({ id: 'pixl', ticker: 'PIXL', name: 'Pixelwright Games', sector: 'Technology', product: 'software', basePrice: 46, price: 40, marketCapBn: 7, priceEarnings: 38, netMargin: 0.12, volatility: 0.55, beta: 1.4, dividendYield: 0 }),
  listStock({ id: 'cirr', ticker: 'CIRR', name: 'Cirrus Stack', sector: 'Technology', product: 'software', basePrice: 88, marketCapBn: 24, priceEarnings: 45, netMargin: 0.14, volatility: 0.48, beta: 1.35, dividendYield: 0 }),
  listStock({ id: 'qbit', ticker: 'QBIT', name: 'Qubit Foundry', sector: 'Technology', product: 'chips', basePrice: 14, price: 17, marketCapBn: 0.9, priceEarnings: 60, netMargin: 0.04, volatility: 0.75, beta: 1.6, dividendYield: 0 }),
  listStock({ id: 'lmno', ticker: 'LMNO', name: 'Lumeno Displays', sector: 'Technology', product: 'electronics', basePrice: 31, marketCapBn: 4.2, priceEarnings: 18, netMargin: 0.09, volatility: 0.44, beta: 1.2, dividendYield: 0.012 }),
  listStock({ id: 'dskw', ticker: 'DSKW', name: 'Deskwell Computers', sector: 'Technology', product: 'office-pcs', basePrice: 64, marketCapBn: 22, priceEarnings: 15, netMargin: 0.08, volatility: 0.3, beta: 1.05, dividendYield: 0.021 }),
  listStock({ id: 'frag', ticker: 'FRAG', name: 'Fragmere Gaming', sector: 'Technology', product: 'gaming-pcs', basePrice: 28, marketCapBn: 3.2, priceEarnings: 27, netMargin: 0.1, volatility: 0.52, beta: 1.35, dividendYield: 0 }),
  listStock({ id: 'slat', ticker: 'SLAT', name: 'Slatebook', sector: 'Technology', product: 'laptops', basePrice: 118, marketCapBn: 48, priceEarnings: 23, netMargin: 0.14, volatility: 0.32, beta: 1.15, dividendYield: 0.009 }),
  listStock({ id: 'rack', ticker: 'RACK', name: 'Rackspire Systems', sector: 'Technology', product: 'servers', basePrice: 75, marketCapBn: 17, priceEarnings: 24, netMargin: 0.1, volatility: 0.42, beta: 1.3, dividendYield: 0.005 }),
  listStock({ id: 'rcll', ticker: 'RCLL', name: 'Recallis Memory', sector: 'Technology', product: 'memory', basePrice: 57, marketCapBn: 21, priceEarnings: 14, netMargin: 0.15, volatility: 0.48, beta: 1.35, dividendYield: 0.008 }),
  listStock({ id: 'vtxl', ticker: 'VTXL', name: 'Vortexel Graphics', sector: 'Technology', product: 'graphics', basePrice: 96, marketCapBn: 26, priceEarnings: 33, netMargin: 0.19, volatility: 0.5, beta: 1.4, dividendYield: 0 }),
  listStock({ id: 'trcw', ticker: 'TRCW', name: 'Tracewell Boards', sector: 'Technology', product: 'boards', basePrice: 35, marketCapBn: 5.4, priceEarnings: 15, netMargin: 0.08, volatility: 0.34, beta: 1.1, dividendYield: 0.02 }),
  listStock({ id: 'clrv', ticker: 'CLRV', name: 'Clarivue Screens', sector: 'Technology', product: 'screens', basePrice: 24, marketCapBn: 6.1, priceEarnings: 16, netMargin: 0.08, volatility: 0.4, beta: 1.2, dividendYield: 0.012 }),

  // Energy
  listStock({ id: 'ptrx', ticker: 'PTRX', name: 'Petrox Drilling', sector: 'Energy', product: 'oil', basePrice: 52, marketCapBn: 38, priceEarnings: 10, netMargin: 0.11, volatility: 0.36, beta: 1.1, dividendYield: 0.055 }),
  listStock({ id: 'wndm', ticker: 'WNDM', name: 'Windmere Turbines', sector: 'Energy', product: 'machines', basePrice: 27, price: 23, marketCapBn: 3.1, priceEarnings: 28, netMargin: 0.06, volatility: 0.46, beta: 1.15, dividendYield: 0.008 }),
  listStock({ id: 'gsln', ticker: 'GSLN', name: 'Gasline Midstream', sector: 'Energy', product: 'transport', basePrice: 41, marketCapBn: 19, priceEarnings: 13, netMargin: 0.15, volatility: 0.26, beta: 0.8, dividendYield: 0.065 }),
  listStock({ id: 'urnx', ticker: 'URNX', name: 'Uranex Fuels', sector: 'Energy', product: 'ore', basePrice: 9, marketCapBn: 0.7, priceEarnings: 22, netMargin: 0.1, volatility: 0.62, beta: 1.3, dividendYield: 0 }),

  // Healthcare
  listStock({ id: 'vita', ticker: 'VITA', name: 'Vitalis Pharma', sector: 'Healthcare', product: 'medicine', basePrice: 142, marketCapBn: 155, priceEarnings: 19, netMargin: 0.22, volatility: 0.22, beta: 0.6, dividendYield: 0.031 }),
  listStock({ id: 'gnxa', ticker: 'GNXA', name: 'Genexa Therapeutics', sector: 'Healthcare', product: 'medicine', basePrice: 58, price: 50, marketCapBn: 6.4, priceEarnings: 48, netMargin: 0.09, volatility: 0.58, beta: 1.1, dividendYield: 0 }),
  listStock({ id: 'crxh', ticker: 'CRXH', name: 'CareAxis Hospitals', sector: 'Healthcare', product: 'care', basePrice: 76, marketCapBn: 13, priceEarnings: 15, netMargin: 0.06, volatility: 0.26, beta: 0.8, dividendYield: 0.018 }),
  listStock({ id: 'orth', ticker: 'ORTH', name: 'Orthomed Devices', sector: 'Healthcare', product: 'machines', basePrice: 95, marketCapBn: 28, priceEarnings: 26, netMargin: 0.17, volatility: 0.24, beta: 0.85, dividendYield: 0.012 }),
  listStock({ id: 'nura', ticker: 'NURA', name: 'Nurava Diagnostics', sector: 'Healthcare', product: 'care', basePrice: 12, marketCapBn: 0.6, priceEarnings: 35, netMargin: 0.05, volatility: 0.66, beta: 1.2, dividendYield: 0 }),

  // Finance
  listStock({ id: 'aegb', ticker: 'AEGB', name: 'Aegis Bancorp', sector: 'Finance', product: 'finance', basePrice: 68, marketCapBn: 120, priceEarnings: 11, netMargin: 0.28, volatility: 0.28, beta: 1.1, dividendYield: 0.034 }),
  listStock({ id: 'trst', ticker: 'TRST', name: 'Trustwell Insurance', sector: 'Finance', product: 'finance', basePrice: 112, marketCapBn: 42, priceEarnings: 13, netMargin: 0.1, volatility: 0.22, beta: 0.8, dividendYield: 0.028 }),
  listStock({ id: 'payl', ticker: 'PAYL', name: 'Paylane Networks', sector: 'Finance', product: 'finance', basePrice: 154, marketCapBn: 64, priceEarnings: 32, netMargin: 0.26, volatility: 0.34, beta: 1.2, dividendYield: 0.007 }),
  listStock({ id: 'mcrl', ticker: 'MCRL', name: 'Microlend Digital', sector: 'Finance', product: 'finance', basePrice: 19, price: 22, marketCapBn: 1.6, priceEarnings: 21, netMargin: 0.12, volatility: 0.56, beta: 1.45, dividendYield: 0 }),
  listStock({ id: 'cstd', ticker: 'CSTD', name: 'Custodia Asset Trust', sector: 'Finance', product: 'finance', basePrice: 83, marketCapBn: 22, priceEarnings: 16, netMargin: 0.25, volatility: 0.28, beta: 1.15, dividendYield: 0.027 }),

  // Consumer
  listStock({ id: 'hrth', ticker: 'HRTH', name: 'Hearth & Home Stores', sector: 'Consumer', product: 'retail', basePrice: 61, marketCapBn: 34, priceEarnings: 18, netMargin: 0.05, volatility: 0.24, beta: 0.8, dividendYield: 0.024 }),
  listStock({ id: 'brew', ticker: 'BREW', name: 'Brewhaven Drinks', sector: 'Consumer', product: 'food', basePrice: 49, marketCapBn: 47, priceEarnings: 21, netMargin: 0.19, volatility: 0.17, beta: 0.55, dividendYield: 0.033 }),
  listStock({ id: 'luxe', ticker: 'LUXE', name: 'Maison Luxel', sector: 'Consumer', product: 'clothing', basePrice: 320, marketCapBn: 88, priceEarnings: 29, netMargin: 0.2, volatility: 0.3, beta: 1.1, dividendYield: 0.014 }),
  listStock({ id: 'snkr', ticker: 'SNKR', name: 'Sneakline Apparel', sector: 'Consumer', product: 'clothing', basePrice: 37, price: 32, marketCapBn: 5.5, priceEarnings: 24, netMargin: 0.08, volatility: 0.42, beta: 1.2, dividendYield: 0.01 }),
  listStock({ id: 'qbyt', ticker: 'QBYT', name: 'QuickByte Kitchens', sector: 'Consumer', product: 'food', basePrice: 22, marketCapBn: 2.4, priceEarnings: 30, netMargin: 0.07, volatility: 0.45, beta: 1.1, dividendYield: 0 }),
  listStock({ id: 'petz', ticker: 'PETZ', name: 'Pawsome Pets', sector: 'Consumer', product: 'retail', basePrice: 8.5, marketCapBn: 0.5, priceEarnings: 27, netMargin: 0.03, volatility: 0.6, beta: 1.15, dividendYield: 0 }),

  // Industrials
  listStock({ id: 'atls', ticker: 'ATLS', name: 'Atlas Heavy Works', sector: 'Industrials', product: 'machines', basePrice: 134, marketCapBn: 52, priceEarnings: 17, netMargin: 0.11, volatility: 0.27, beta: 1.1, dividendYield: 0.021 }),
  listStock({ id: 'aerv', ticker: 'AERV', name: 'Aerovane Aviation', sector: 'Industrials', product: 'machines', basePrice: 78, marketCapBn: 31, priceEarnings: 23, netMargin: 0.08, volatility: 0.36, beta: 1.25, dividendYield: 0.011 }),
  listStock({ id: 'logi', ticker: 'LOGI', name: 'Logistix Freight', sector: 'Industrials', product: 'transport', basePrice: 45, marketCapBn: 11, priceEarnings: 16, netMargin: 0.06, volatility: 0.3, beta: 1.05, dividendYield: 0.019 }),
  listStock({ id: 'robx', ticker: 'ROBX', name: 'Robotrix Automation', sector: 'Industrials', product: 'machines', basePrice: 102, price: 115, marketCapBn: 15, priceEarnings: 39, netMargin: 0.13, volatility: 0.45, beta: 1.35, dividendYield: 0.002 }),
  listStock({ id: 'hydr', ticker: 'HYDR', name: 'Hydroflow Pumps', sector: 'Industrials', product: 'machines', basePrice: 33, marketCapBn: 2.8, priceEarnings: 18, netMargin: 0.1, volatility: 0.28, beta: 0.95, dividendYield: 0.022 }),

  // Materials
  listStock({ id: 'irnc', ticker: 'IRNC', name: 'Ironcrest Mining', sector: 'Materials', product: 'ore', basePrice: 29, price: 25, marketCapBn: 26, priceEarnings: 9, netMargin: 0.18, volatility: 0.38, beta: 1.2, dividendYield: 0.06 }),
  listStock({ id: 'lith', ticker: 'LITH', name: 'Lithiora Metals', sector: 'Materials', product: 'ore', basePrice: 17, marketCapBn: 2, priceEarnings: 14, netMargin: 0.14, volatility: 0.62, beta: 1.4, dividendYield: 0.005 }),
  listStock({ id: 'chmx', ticker: 'CHMX', name: 'Chemaxis Group', sector: 'Materials', product: 'chemicals', basePrice: 72, marketCapBn: 18, priceEarnings: 15, netMargin: 0.1, volatility: 0.27, beta: 1, dividendYield: 0.03 }),
  listStock({ id: 'tmbr', ticker: 'TMBR', name: 'Timberline Paper', sector: 'Materials', product: 'paper', basePrice: 38, marketCapBn: 4.6, priceEarnings: 14, netMargin: 0.08, volatility: 0.27, beta: 0.85, dividendYield: 0.036 }),
  listStock({ id: 'aurm', ticker: 'AURM', name: 'Aurum Ridge Gold', sector: 'Materials', product: 'ore', basePrice: 55, marketCapBn: 14, priceEarnings: 20, netMargin: 0.21, volatility: 0.34, beta: 0.4, dividendYield: 0.016 }),

  // Utilities
  listStock({ id: 'aqua', ticker: 'AQUA', name: 'Aquavale Water', sector: 'Utilities', product: 'power', basePrice: 47, marketCapBn: 12, priceEarnings: 22, netMargin: 0.17, volatility: 0.15, beta: 0.4, dividendYield: 0.035 }),
  listStock({ id: 'grdn', ticker: 'GRDN', name: 'Gridnorth Power', sector: 'Utilities', product: 'power', basePrice: 63, marketCapBn: 33, priceEarnings: 17, netMargin: 0.13, volatility: 0.16, beta: 0.45, dividendYield: 0.042 }),
  listStock({ id: 'thrm', ticker: 'THRM', name: 'Thermalis Heating', sector: 'Utilities', product: 'power', basePrice: 24, marketCapBn: 2.2, priceEarnings: 14, netMargin: 0.09, volatility: 0.2, beta: 0.5, dividendYield: 0.05 }),
  listStock({ id: 'sunl', ticker: 'SUNL', name: 'Sunledger Solar', sector: 'Utilities', product: 'power', basePrice: 16, price: 19, marketCapBn: 1.4, priceEarnings: 26, netMargin: 0.07, volatility: 0.42, beta: 0.9, dividendYield: 0.01 }),

  // Real Estate
  listStock({ id: 'ofcr', ticker: 'OFCR', name: 'Officium REIT', sector: 'Real Estate', product: 'property', basePrice: 36, price: 32, marketCapBn: 6.8, priceEarnings: 15, netMargin: 0.3, volatility: 0.27, beta: 0.9, dividendYield: 0.062 }),
  listStock({ id: 'ware', ticker: 'WARE', name: 'Warehouse One REIT', sector: 'Real Estate', product: 'property', basePrice: 91, marketCapBn: 39, priceEarnings: 29, netMargin: 0.42, volatility: 0.24, beta: 0.85, dividendYield: 0.034 }),
  listStock({ id: 'resi', ticker: 'RESI', name: 'Residia Homes REIT', sector: 'Real Estate', product: 'property', basePrice: 54, marketCapBn: 9.5, priceEarnings: 24, netMargin: 0.32, volatility: 0.2, beta: 0.7, dividendYield: 0.041 }),
  listStock({ id: 'hotl', ticker: 'HOTL', name: 'Hotelier Group', sector: 'Real Estate', product: 'property', basePrice: 26, marketCapBn: 3.4, priceEarnings: 19, netMargin: 0.1, volatility: 0.4, beta: 1.2, dividendYield: 0.015 }),

  // Communication
  listStock({ id: 'tlvx', ticker: 'TLVX', name: 'Televox Mobile', sector: 'Communication', product: 'telecom', basePrice: 34, marketCapBn: 58, priceEarnings: 12, netMargin: 0.14, volatility: 0.18, beta: 0.55, dividendYield: 0.058 }),
  listStock({ id: 'strm', ticker: 'STRM', name: 'Streamhouse Media', sector: 'Communication', product: 'media', basePrice: 128, price: 140, marketCapBn: 46, priceEarnings: 36, netMargin: 0.13, volatility: 0.4, beta: 1.15, dividendYield: 0 }),
  listStock({ id: 'newz', ticker: 'NEWZ', name: 'Newsline Press', sector: 'Communication', product: 'media', basePrice: 11, marketCapBn: 0.8, priceEarnings: 10, netMargin: 0.06, volatility: 0.36, beta: 0.9, dividendYield: 0.045 }),
  listStock({ id: 'satl', ticker: 'SATL', name: 'Satelink Orbit', sector: 'Communication', product: 'telecom', basePrice: 23, marketCapBn: 3.9, priceEarnings: 33, netMargin: 0.09, volatility: 0.5, beta: 1.2, dividendYield: 0 }),
]
