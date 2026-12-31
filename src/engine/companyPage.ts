import { BORROW_BPS } from '../data/mastery'
import { getBorrowBps, getCrowdingIndex } from './credit'
import type {
  AssetId,
  CatalystKind,
  CompanyId,
  CompanyState,
  GameState,
  GoodId,
  ProductLine,
  StockDefinition,
  TradeContract,
} from '../types/game'
import { TICKS_PER_DAY } from '../data/config'
import { TAGS_BY_ID } from '../data/tags'
import { getCatalyst } from './catalysts'
import { getCompanyHome } from './homes'
import { getTags } from './tags'
import { getCapTier, type CapTier } from './tastes'
import { viewBosses, type BossesView } from './bosses'
import { getVerdictView, type VerdictView } from './inquiryView'
import { getBrand } from './brand'
import { createCompany } from './company'
import { getNetYield } from './dividends'
import { getGoodName, getGoodPrice, getRecipe } from './goods'
import { getCompanyFigures, getReport, type CompanyFigures } from './investors'
import { getAssetLabel, getMarket } from './listings'
import { getModifiers } from './modifiers'
import { getActiveNews, getPastNews, type ActiveNews, type PastNews } from './news'
import { isFeatureOn } from './switches'
import { describeMerger, getOffer } from './mergers'
import { getStory, type CompanyStory } from './origins'
import { getControl } from './ownership'
import { RATE_PERIOD } from './realTime'
import { getPaid } from './positions'
import { getBestLevel, getNeededLevel, getPressure, getUsualLevel } from './quality'

/**
 * What anyone can look up about a company. It only reads what the engine already
 * works out, and never shows the fair value or how strong an event is.
 */

/** A company in a list. */
export interface CompanyEntry {
  id: CompanyId
  ticker: string
  name: string
  sector: string
  spriteId: string
  marketCap: number
}

/** Companies that make something, the largest first. */
export interface GoodView {
  id: GoodId
  name: string
  /** Of the business for a product, of all costs for an input. */
  share: number
  /** Price compared to normal. 0.05 = 5% above. */
  priceChange: number
  makers: CompanyEntry[]
  /** Null where quality plays no role. */
  quality: QualityView | null
}

/** The quality of a product, or the one that an input needs. */
export interface QualityView {
  level: number
  /** Average level of everything on sale. */
  usual: number
  /** The best level on sale. */
  best: number
  demand: 'soldOut' | 'normal' | 'unwanted'
  /** The company could make better ones, if it got better inputs. */
  waitsForInputs: boolean
}

export interface CompanyFact {
  id: string
  label: string
  /** What it means, for someone new to the market. */
  hint: string
  value: number | null
  format: 'money' | 'rate' | 'percent' | 'shareRate' | 'growth' | 'ratio' | 'shares' | 'points'
  /** The usual value among its rivals. Null where comparing says nothing. */
  sectorValue: number | null
}

export interface CompanyPage {
  entry: CompanyEntry
  price: number
  /** Change across the history. 0.05 = +5%. */
  change: number
  history: readonly number[]
  facts: CompanyFact[]
  products: GoodView[]
  inputs: GoodView[]
  /** Listed companies that need what it makes. */
  customers: CompanyEntry[]
  /** Its sector by size, with the company itself. */
  sector: CompanyEntry[]
  /** 1 = the largest of its sector. */
  sectorRank: number
  /** Where it comes from. Null if nobody knows. */
  story: (CompanyStory & { daysAgo: number | null }) | null
  /** What it has in common with others, and where it is at home. */
  profile: ProfileView
  /** What the last report said about the future, or null. */
  outlook: string | null
  /** Its last turning points, the newest first. */
  chronicle: { key: string; text: string; daysAgo: number }[]
  /** A deal that this company is part of, on either side. */
  merger: MergerView | null
  /** What it gets from others, and what it promised to deliver, the largest first. */
  contracts: { buys: ContractView[]; sells: ContractView[] }
  /** Who runs it. Null while nobody is known. */
  bosses: BossesView | null
  /** What an analyst thinks of them. Null while nobody looked into it. */
  verdict: VerdictView | null
  activeNews: ActiveNews[]
  pastNews: PastNews[]
  /** What the firm holds. Null for nothing. */
  position: { shares: number; value: number; unrealizedPnl: number } | null
}

export interface ProfileView {
  size: string
  tags: { name: string; text: string }[]
  home: string
}

export interface MergerView {
  text: string
  /** Nobody knows if it is true. */
  isRumour: boolean
  /** Tickers. */
  buyer: string
  target: string
  /** What each share of the smaller company brings now, in dollars. */
  worth: number
  /** Shares of the buyer for each share. Null: it pays cash. */
  shares: number | null
  daysLeft: number
}

/** A contract as everyone can read it. How well it goes shows only when it breaks. */
export interface ContractView {
  key: string
  /** The company on the other side. No link once it has left the market. */
  partner: { id: CompanyId; name: string; isListed: boolean }
  good: string
  /** Of the sales of the supplier, or of the costs of the customer. */
  share: number
  /** The fixed price compared with the price of today. 0.05 = 5% above. */
  priceChange: number
  daysLeft: number
  isBroken: boolean
}

interface FactSource {
  id: string
  label: string
  hint: string
  format: CompanyFact['format']
  compare?: boolean
  read: (figures: CompanyFigures, def: StockDefinition, state: GameState) => number | null
}

/** The figures on the page, in order. Append or delete one, and nothing else changes. */
const FACTS: readonly FactSource[] = [
  {
    id: 'marketCap',
    label: 'Market cap',
    hint: 'The price of the whole company',
    format: 'money',
    read: ({ marketCap }) => marketCap,
  },
  {
    id: 'priceEarnings',
    label: 'P/E',
    hint: 'How dear the stock is for what the company earns. Lower is cheaper',
    format: 'ratio',
    compare: true,
    read: ({ priceEarnings }) => priceEarnings,
  },
  {
    id: 'earningsPerShare',
    label: `Earnings per share ${RATE_PERIOD.short}`,
    hint: 'Profit that belongs to one share',
    format: 'rate',
    read: ({ earningsPerShare }) => earningsPerShare,
  },
  {
    id: 'dividendYield',
    label: `Dividend yield ${RATE_PERIOD.short}`,
    hint: 'Dividends compared to the price, with your bonuses',
    format: 'shareRate',
    compare: true,
    read: (_figures, def, state) => getNetYield(def, getModifiers(state)),
  },
  {
    id: 'revenue',
    label: `Revenue ${RATE_PERIOD.short}`,
    hint: 'What it sells, by its last report',
    format: 'rate',
    read: ({ revenueAnnual }) => revenueAnnual,
  },
  {
    id: 'growth',
    label: `Growth of sales ${RATE_PERIOD.short}`,
    hint: 'By its last report. Very fast growth can be more than a company can handle',
    format: 'growth',
    compare: true,
    read: ({ growthAnnual }) => growthAnnual,
  },
  {
    id: 'profit',
    label: `Profit ${RATE_PERIOD.short}`,
    hint: 'What is left of the revenue after all costs',
    format: 'rate',
    read: ({ profitAnnual }) => profitAnnual,
  },
  {
    id: 'margin',
    label: 'Profit margin',
    hint: 'Profit as a share of revenue. A thin margin suffers most when costs rise',
    format: 'percent',
    compare: true,
    read: ({ profitAnnual, revenueAnnual }) =>
      revenueAnnual > 0 ? profitAnnual / revenueAnnual : null,
  },
  {
    id: 'reserves',
    label: 'Reserves',
    hint: 'What is left of the money it can lose. Losses eat it up, and without any it goes bankrupt. Profits bring it back',
    format: 'percent',
    read: (_figures, def, state) =>
      isFeatureOn('reserves') ? (getReport(state, def).reserves ?? 1) : null,
  },
  {
    id: 'brand',
    label: 'Brand or reputation',
    hint: 'How well liked it is, from 1 to 100. More brings customers, and brands can ask higher prices',
    format: 'points',
    compare: true,
    read: (_figures, def, state) => getBrand(getCompany(state, def)).level,
  },
  {
    id: 'shares',
    label: 'Shares',
    hint: 'How many shares exist',
    format: 'shares',
    read: (_figures, def) => def.company.sharesOutstanding,
  },
  {
    id: 'boughtBack',
    label: 'Bought back',
    hint: 'Part of its own shares that it bought and retired. The others are worth more for it',
    format: 'percent',
    read: (_figures, def) => def.boughtBack ?? 0,
  },
  {
    id: 'crowding',
    label: 'Crowding',
    hint: 'How much of it trading firms already hold, next to the most they ever can. Much of it makes traders hesitate',
    format: 'percent',
    read: (_figures, def, state) => (isFeatureOn('crowding') ? getCrowdingIndex(state, def) : null),
  },
  {
    id: 'borrowCost',
    label: 'Cost to borrow',
    hint: 'How much dearer than usual it would be to borrow a share. 1 = usual. Crowded stocks and tight money make it dearer. Nobody sells short yet',
    format: 'ratio',
    read: (_figures, def, state) => (isFeatureOn('creditRegime') ? getBorrowBps(state, def) / BORROW_BPS.base : null),
  },
  {
    id: 'volatility',
    label: 'Swings',
    hint: 'How jumpy the price is. Higher means larger moves, up or down',
    format: 'percent',
    compare: true,
    read: (_figures, def) => def.volatility,
  },
  {
    id: 'beta',
    label: 'Moves with market',
    hint: '1 = just like the market, above 1 = more strongly',
    format: 'ratio',
    compare: true,
    read: (_figures, def) => def.beta,
  },
]

/** What each figure means, for the wiki. */
export const getFactList = () => FACTS.map(({ label, hint }) => ({ name: label, text: `${hint}.` }))

/**
 * Who has a page. Today that is every company with a stock. When there are
 * companies in the background, choose here which of them can be looked up.
 */
const getVisibleStocks = (state: GameState): readonly StockDefinition[] => getMarket(state).stocks

/** Every company with a page, the largest first. */
export const getCompanyDirectory = (state: GameState): CompanyEntry[] =>
  bySize(getVisibleStocks(state).map((def) => getEntry(state, def)))

/** Companies that work in the background, too small for a page. */
export function countHiddenCompanies(state: GameState): number {
  const visible = new Set(getVisibleStocks(state).map(({ id }) => id))
  return Object.keys(state.companies).filter(
    (id) => !visible.has(id) && getControl(state.companies, id) === 'other',
  ).length
}

/** Null for a company without a page, such as one that has left the market. */
export function getCompanyPage(state: GameState, id: AssetId): CompanyPage | null {
  const stocks = getVisibleStocks(state)
  const def = stocks.find((stock) => stock.id === id)
  const asset = state.assets[id]
  if (!def || !asset) return null

  const { makers, users } = getTrade(state, stocks)
  const company = getCompany(state, def)
  const rivals = stocks.filter(({ sector }) => sector === def.sector)
  const sector = bySize(rivals.map((stock) => getEntry(state, stock)))
  const holding = state.accounts.firm.holdings[id]
  const value = (holding?.shares ?? 0) * asset.price

  const viewGood = (goodId: GoodId, share: number, quality: QualityView | null): GoodView => ({
    id: goodId,
    name: getGoodName(goodId),
    share,
    priceChange: getGoodPrice(state, goodId) - 1,
    quality,
    makers: bySize((makers.get(goodId) ?? []).filter((maker) => maker.id !== id)),
  })

  const customers = new Map(
    company.lines
      .flatMap(({ goodId }) => users.get(goodId) ?? [])
      .filter((user) => user.id !== id)
      .map((user) => [user.id, user]),
  )

  return {
    entry: getEntry(state, def),
    price: asset.price,
    change: asset.price / (asset.history[0] ?? asset.price) - 1,
    history: [...asset.history, asset.price],
    facts: getFacts(state, def, rivals),
    products: company.lines.map((line) => viewGood(line.goodId, line.share, viewProduct(state, line))),
    inputs: [...getInputShares(company)]
      .sort(([, a], [, b]) => b - a)
      .map(([goodId, share]) => viewGood(goodId, share, viewInput(state, company, goodId))),
    customers: bySize([...customers.values()]),
    sector,
    sectorRank: sector.findIndex((entry) => entry.id === id) + 1,
    story: viewStory(state, company),
    profile: viewProfile(state, def),
    outlook: viewOutlook(state, id),
    chronicle: (company.chronicle ?? []).map(({ kind, label, tick }, i) => ({ key: `${tick}-${kind}-${i}`, text: label, daysAgo: Math.floor((state.tick - tick) / TICKS_PER_DAY) })),
    merger: viewMerger(state, id),
    contracts: viewContracts(state, id, company),
    bosses: viewBosses(state, company),
    verdict: getVerdictView(state, id),
    activeNews: getActiveNews(state, def),
    pastNews: getPastNews(state, def),
    position:
      holding && holding.shares > 0
        ? { shares: holding.shares, value, unrealizedPnl: value - getPaid(state, state.accounts.firm, id) }
        : null,
  }
}

const SIZE_WORDS: Readonly<Record<CapTier, string>> = { micro: 'Small company', mid: 'Middling company', mega: 'One of the largest' }

function viewProfile(state: GameState, def: StockDefinition): ProfileView {
  const tier = getCapTier(state, def.id)
  return {
    size: tier ? SIZE_WORDS[tier] : '',
    tags: getTags(def).flatMap((tag) => {
      const known = TAGS_BY_ID.get(tag)
      return known ? [{ name: known.name, text: known.text }] : []
    }),
    home: getCompanyHome(def).name,
  }
}

const OUTLOOK_WORDS: Partial<Record<CatalystKind, string>> = {
  guidanceUp: 'In its last report it expected more than before.',
  guidanceCut: 'In its last report it expected less than before.',
  beat: 'Its last report was better than people thought.',
  miss: 'Its last report was worse than people thought.',
}

function viewOutlook(state: GameState, id: AssetId): string | null {
  const kind = getCatalyst(state, id)
  return (kind && OUTLOOK_WORDS[kind]) ?? null
}

function viewMerger(state: GameState, id: AssetId): MergerView | null {
  const merger = state.mergers.find(({ buyerId, targetId }) => buyerId === id || targetId === id)
  if (!merger || !isFeatureOn('mergers')) return null
  const { byId } = getMarket(state)
  const [buyer, target] = [merger.buyerId, merger.targetId].map((stock) => byId.get(stock)?.ticker ?? '')
  return {
    text: describeMerger(state, merger),
    isRumour: merger.isRumour === true,
    buyer: buyer ?? '',
    target: target ?? '',
    worth: getOffer(state, merger),
    shares: merger.pay === 'shares' ? merger.amount : null,
    daysLeft: Math.max(0, Math.ceil((merger.closesTick - state.tick) / TICKS_PER_DAY)),
  }
}

function viewContracts(state: GameState, id: CompanyId, company: CompanyState): CompanyPage['contracts'] {
  if (!isFeatureOn('trade')) return { buys: [], sells: [] }
  const { byId } = getMarket(state)
  const costs = company.revenueAnnual * (1 - company.netMargin)
  const view = (contract: TradeContract, partnerId: CompanyId, whole: number): ContractView => ({
    key: `${contract.supplierId}-${contract.customerId}-${contract.goodId}-${contract.endTick}`,
    partner: { id: partnerId, name: getAssetLabel(state, partnerId).name, isListed: byId.has(partnerId) },
    good: getGoodName(contract.goodId),
    share: whole > 0 ? contract.volumeAnnual / whole : 0,
    priceChange: contract.price / getGoodPrice(state, contract.goodId) - 1,
    daysLeft: Math.max(0, Math.ceil((contract.endTick - state.tick) / TICKS_PER_DAY)),
    isBroken: contract.isBroken === true,
  })
  const byShare = (views: ContractView[]) => views.sort((a, b) => b.share - a.share)
  return {
    buys: byShare(state.trade.filter(({ customerId }) => customerId === id).map((c) => view(c, c.supplierId, costs))),
    // A customer who has left is no customer any more.
    sells: byShare(
      state.trade
        .filter(({ supplierId, isBroken }) => supplierId === id && !isBroken)
        .map((c) => view(c, c.customerId, company.revenueAnnual)),
    ),
  }
}

/** Also for companies without a page, such as hidden gems. */
export function viewStory({ tick }: GameState, company: CompanyState): CompanyPage['story'] {
  const story = getStory(company)
  if (!story) return null
  return { ...story, daysAgo: story.tick === null ? null : Math.floor((tick - story.tick) / TICKS_PER_DAY) }
}

const getCompany = (state: GameState, def: StockDefinition): CompanyState =>
  state.companies[def.id] ?? createCompany(def.name, def.company)

/** From this pressure on, buyers are clearly waiting, or clearly staying away. */
const CLEAR_PRESSURE = 0.15

function viewQuality(state: GameState, goodId: GoodId, level: number): QualityView {
  const pressure = getPressure(state.goods, goodId, level)
  return {
    level,
    usual: getUsualLevel(state.goods, goodId),
    best: getBestLevel(state.companies, goodId),
    demand: pressure > CLEAR_PRESSURE ? 'soldOut' : pressure < -CLEAR_PRESSURE ? 'unwanted' : 'normal',
    waitsForInputs: false,
  }
}

/** The quality of a product. Any screen that shows a product line can use it. */
export const viewProduct = (state: GameState, line: ProductLine): QualityView => ({
  ...viewQuality(state, line.goodId, line.quality),
  waitsForInputs: line.quality < Math.min(line.aim ?? line.technology, line.technology),
})

/** What the best product of a company needs. Null for an input that does not limit it. */
function viewInput(state: GameState, { lines }: CompanyState, goodId: GoodId): QualityView | null {
  const levels = lines
    .filter((line) => getRecipe(line.goodId).some((input) => input.key && input.goodId === goodId))
    .map(({ quality }) => getNeededLevel(quality))
  return levels.length > 0 ? viewQuality(state, goodId, Math.max(...levels)) : null
}

const getEntry = (state: GameState, def: StockDefinition): CompanyEntry => ({
  id: def.id,
  ticker: def.ticker,
  name: def.name,
  sector: def.sector,
  spriteId: def.spriteId,
  marketCap: getCompanyFigures(state, def).marketCap,
})

const bySize = (entries: CompanyEntry[]): CompanyEntry[] =>
  entries.toSorted((a, b) => b.marketCap - a.marketCap)

function getFacts(
  state: GameState,
  def: StockDefinition,
  rivals: readonly StockDefinition[],
): CompanyFact[] {
  const figures = getCompanyFigures(state, def)
  const others = rivals
    .filter(({ id }) => id !== def.id)
    .map((rival) => ({ rival, figures: getCompanyFigures(state, rival) }))
  return FACTS.map(({ read, compare, ...fact }) => ({
    ...fact,
    value: read(figures, def, state),
    sectorValue: compare
      ? getMedian(others.map((other) => read(other.figures, other.rival, state)))
      : null,
  }))
}

/** The middle one, so a single extreme rival does not bend it. */
function getMedian(values: readonly (number | null)[]): number | null {
  const sorted = values.filter((value) => value !== null).toSorted((a, b) => a - b)
  const middle = sorted.length / 2
  const upper = sorted[Math.floor(middle)]
  const lower = sorted[Math.ceil(middle) - 1]
  return upper === undefined || lower === undefined ? null : (lower + upper) / 2
}

/** What its costs are normally spent on. The rest has a fixed price. */
function getInputShares({ lines }: CompanyState): Map<GoodId, number> {
  const shares = new Map<GoodId, number>()
  for (const { goodId, share } of lines) {
    for (const input of getRecipe(goodId)) {
      shares.set(input.goodId, (shares.get(input.goodId) ?? 0) + share * input.share)
    }
  }
  return shares
}

/** Who makes and who needs each good. Looks at every company once. */
function getTrade(state: GameState, stocks: readonly StockDefinition[]) {
  const makers = new Map<GoodId, CompanyEntry[]>()
  const users = new Map<GoodId, CompanyEntry[]>()
  const add = (map: Map<GoodId, CompanyEntry[]>, goodId: GoodId, entry: CompanyEntry) => {
    const entries = map.get(goodId)
    if (entries) entries.push(entry)
    else map.set(goodId, [entry])
  }
  for (const def of stocks) {
    const company = getCompany(state, def)
    const entry = getEntry(state, def)
    for (const { goodId } of company.lines) add(makers, goodId, entry)
    for (const goodId of getInputShares(company).keys()) add(users, goodId, entry)
  }
  return { makers, users }
}
