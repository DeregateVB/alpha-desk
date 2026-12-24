import { useState, type ReactNode } from 'react'
import { SECTORS } from '../data/sectors'
import { buyAsset, sellAsset, type TradeQuantity } from '../engine/actions'
import { isDevMode } from '../engine/devMode'
import {
  getMarketRows,
  getRegimeView,
  MARKET_SORTS,
  matchesSearch,
  type MarketRow,
} from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import { getOpinionViews, type OpinionView } from '../engine/tradeStory'
import type { TopicId } from '../help'
import type { GameState } from '../types/game'
import { Fact } from './Fact'
import {
  formatGrowth,
  formatMoney,
  formatPercent,
  formatShareRate,
  formatShares,
  formatSigned,
  formatWholeMoney,
  HISTORY_SPAN,
  PER,
  PER_LONG,
} from './format'
import { GemsPage } from './GemsPage'
import { hint } from './hints'
import { cutList, ListDetail, ShowMore } from './ListDetail'
import { RegimeBar } from './RegimeBar'
import type { Navigation } from './screens'
import { Sparkline } from './Sparkline'
import { Sprite } from './Sprite'
import { TabPages } from './TabPages'
import { Term } from './Term'
import { StoryLines } from './TradeStory'

const QUANTITIES: readonly TradeQuantity[] = [1, 10, 'max']
/** What the list can be narrowed to, besides a sector. */
const VIEWS: readonly { id: string; label: string; shows: (row: MarketRow) => boolean }[] = [
  { id: 'all', label: 'All assets', shows: () => true },
  { id: 'owned', label: 'Owned', shows: (row) => row.shares > 0 },
  { id: 'funds', label: 'Funds', shows: (row) => row.def.kind === 'etf' },
  ...SECTORS.map(({ id }) => ({ id, label: id, shows: (row: MarketRow) => row.def.sector === id })),
]
/** Entries at first, and how many more each click brings. */
const PAGE_SIZE = 40
const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised'
const FIELD = 'rounded border border-line bg-raised px-2 py-1.5 text-text'
interface MarketTabProps {
  snapshot: GameSnapshot
  navigation: Navigation
}

export function MarketTab({ snapshot, navigation }: MarketTabProps) {
  const { pickedId, pick } = navigation
  const props = { state: snapshot.state, pickedId, onPick: pick }
  return (
    <TabPages
      tabId="market"
      snapshot={snapshot}
      navigation={navigation}
      pages={{
        assets: () => <Assets {...props} onOpenCompany={navigation.openCompany} />,
        gems: () => <GemsPage {...props} />,
      }}
    />
  )
}

interface AssetsProps {
  state: GameState
  pickedId: string | null
  onPick: (id: string | null) => void
  onOpenCompany: (id: string) => void
}

/** Everything that can be traded, and all about the one that is picked. */
function Assets({ state, pickedId, onPick, onOpenCompany }: AssetsProps) {
  const [viewId, setViewId] = useState('all')
  const [sortId, setSortId] = useState('size')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const shows = VIEWS.find(({ id }) => id === viewId)?.shows ?? (() => true)
  const compare = MARKET_SORTS.find(({ id }) => id === sortId)?.compare
  const all = getMarketRows(state).map((row) => ({ ...row, id: row.def.id }))
  const rows = all.filter((row) => shows(row) && matchesSearch(row, search)).sort(compare)
  const getFigure = SORT_FIGURES[sortId]
  return (
    <>
      <RegimeBar regime={getRegimeView(state)} />
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
        <label className="flex items-center gap-2">
          Show
          <select value={viewId} onChange={(event) => setViewId(event.target.value)} className={FIELD}>
            {VIEWS.map(({ id, label }) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          Sort by
          <select value={sortId} onChange={(event) => setSortId(event.target.value)} className={FIELD}>
            {MARKET_SORTS.map(({ id, label }) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          Find
          <input
            type="search"
            value={search}
            placeholder="Name or ticker"
            onChange={(event) => setSearch(event.target.value)}
            className={FIELD}
          />
        </label>
        <span className="tabular-nums"><Term id="stocks">{rows.length} listed</Term></span>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">
          {search ? 'Nothing here has that name.' : 'Your firm owns nothing yet.'}
        </p>
      ) : (
        <ListDetail
          label="Stocks and funds"
          back="All assets"
          items={cutList(rows, limit, pickedId)}
          openId={pickedId}
          onOpen={onPick}
          row={(row) => <AssetRow row={row} figure={getFigure?.(row)} />}
          detail={(row) => <Asset key={row.id} row={row} opinions={getOpinionViews(state, row.id)} onOpenCompany={onOpenCompany} />}
          more={rows.length > limit && <ShowMore count={Math.min(PAGE_SIZE, rows.length - limit)} onClick={() => setLimit(limit + PAGE_SIZE)} />}
        />
      )}
      <p className="mt-4 max-w-prose text-xs text-muted">
        Your traders and your automation rules buy and sell here.
      </p>
    </>
  )
}

/** The number that the list is sorted by, where the row does not show it anyway. */
const SORT_FIGURES: Readonly<Record<string, (row: MarketRow) => string | null>> = {
  size: ({ company }) => company && formatMoney(company.marketCap),
  yield: ({ netYield }) => formatShareRate(netYield),
  cheap: ({ company, fund }) => `P/E ${(company ?? fund?.figures)?.priceEarnings?.toFixed(1) ?? 'none'}`,
}

function AssetRow({ row, figure }: { row: MarketRow; figure: string | null | undefined }) {
  const change = formatSigned(row.change, formatPercent)
  const pnl = formatSigned(row.unrealizedPnl, formatWholeMoney)
  return (
    <span className="tabular-nums">
      <span className="flex justify-between gap-2">
        <span className="font-semibold">{row.def.ticker}</span>
        {figure && <span className="ml-auto text-muted">{figure}</span>}
        <span className="w-20 shrink-0 text-right">{formatMoney(row.price)}</span>
      </span>
      <span className="flex justify-between gap-2 text-muted">
        <span className="truncate">{row.def.name}</span>
        <span className={`shrink-0 ${change.className}`}>{change.text}</span>
      </span>
      {row.shares > 0 && (
        <span className="flex justify-between gap-2 text-muted">
          <span>You own {formatWholeMoney(row.value)}</span>
          <span className={`shrink-0 ${pnl.className}`}>{pnl.text}</span>
        </span>
      )}
    </span>
  )
}

interface AssetProps {
  row: MarketRow
  opinions: readonly OpinionView[]
  onOpenCompany: (id: string) => void
}

function Asset({ row, opinions, onOpenCompany }: AssetProps) {
  const { def, company, fund } = row
  const change = formatSigned(row.change, formatPercent)
  const pnl = formatSigned(row.unrealizedPnl, formatMoney)
  const heldByTraders = row.shares - row.freeShares
  return (
    <article aria-label={def.name} className="@container flex flex-col gap-5 rounded border border-line bg-panel p-4 text-sm">
      <header className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <div className="flex min-w-0 items-center gap-3">
          <Sprite id={def.spriteId} size={48} state={row.shares > 0 ? 'active' : 'idle'} />
          <div className="min-w-0">
            <h2 className="text-base font-semibold">{def.name}</h2>
            <p className="text-xs text-muted">{def.ticker}, {def.sector}</p>
          </div>
        </div>
        <div className="tabular-nums">
          <div className="text-lg font-semibold"><Term id="prices">{formatMoney(row.price)}</Term></div>
          <div className="text-xs">
            <span className={change.className}>{change.text}</span>
            <span className="text-muted"> in {HISTORY_SPAN}</span>
          </div>
        </div>
        <Sparkline points={row.history} label={`${def.ticker} price`} width={280} height={56} />
        {company && (
          <button type="button" onClick={() => onOpenCompany(def.id)} className={BUTTON}>
            More about the company
          </button>
        )}
      </header>

      <Block title="What moved the price lately" help="priceChange">
        {row.reasons.length === 0 && <p className="text-xs text-muted">Nothing worth telling.</p>}
        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-xs tabular-nums">
          {row.reasons.map(({ label, change: part }) => {
            const { text, className } = formatSigned(part, formatPercent)
            return (
              <li key={label}>
                <span className="text-muted">{label}</span> <span className={className}>{text}</span>
              </li>
            )
          })}
        </ul>
      </Block>

      <Block title={fund ? 'The fund' : 'The company'} help="companyFigures">
        <dl className="flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
          <Fact label={`Yield ${PER}`} help="yield">{formatShareRate(row.netYield)}</Fact>
          {company && <Fact label="Price of the whole company">{formatMoney(company.marketCap)}</Fact>}
          {fund && <Fact label="Holds">{fund.count} stocks</Fact>}
          {fund && <Fact label="Most of it in">{fund.largest.join(', ')}</Fact>}
          <Figures figures={company ?? fund?.figures ?? null} isFund={fund !== null} />
        </dl>
      </Block>

      {opinions.length > 0 && (
        <Block title="What your traders think of it" help="opinions">
          <ul className="grid gap-3 text-xs tabular-nums @xl:grid-cols-2">
            {opinions.map(({ traderId, name, style, wants, lines }) => (
              <li key={traderId} className="rounded border border-line bg-raised p-3">
                <p className="mb-1"><span className="font-semibold">{name}</span>, {style.toLowerCase()}</p>
                <p className="mb-1">{wants > 0 ? `Would put ${formatWholeMoney(wants)} into it.` : 'Would not buy it now.'}</p>
                <StoryLines lines={lines} />
              </li>
            ))}
          </ul>
        </Block>
      )}

      <Block title="What your firm owns of it">
        {row.shares > 0 ? (
          <dl className="flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
            <Fact label="Worth">{formatMoney(row.value)}</Fact>
            <Fact label="Shares">{formatShares(row.shares)}</Fact>
            {heldByTraders > 0 && <Fact label="Held by traders">{formatShares(heldByTraders)}</Fact>}
            <Fact label="Gain so far"><span className={pnl.className}>{pnl.text}</span></Fact>
          </dl>
        ) : (
          <p className="text-xs text-muted">Nothing.</p>
        )}
      </Block>

      {/* Only for tests: in a normal game the people of the firm trade. */}
      {isDevMode() && (
        <Block title="Trade by hand">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <TradeButtons
              label="Buy"
              ticker={def.ticker}
              limit={row.maxBuy}
              onTrade={(quantity) => gameStore.dispatch((s) => buyAsset(s, def.id, quantity))}
            />
            <TradeButtons
              label="Sell"
              ticker={def.ticker}
              limit={row.freeShares}
              onTrade={(quantity) => gameStore.dispatch((s) => sellAsset(s, def.id, quantity))}
            />
          </div>
        </Block>
      )}
    </article>
  )
}

interface FiguresProps {
  figures: { priceEarnings: number | null; growthAnnual: number } | null
  isFund: boolean
}

function Figures({ figures, isFund }: FiguresProps) {
  if (!figures) return null
  const growth = formatGrowth(figures.growthAnnual)
  return (
    <>
      <div {...hint('How dear it is for what is earned. Lower is cheaper')}>
        <Fact label="P/E">{figures.priceEarnings?.toFixed(1) ?? 'none'}</Fact>
      </div>
      <div {...hint(`Growth of sales ${PER_LONG}, by the last ${isFund ? 'reports' : 'report'}`)}>
        <Fact label="Growth of sales"><span className={growth.className}>{growth.text}</span></Fact>
      </div>
    </>
  )
}

function Block({ title, help, children }: { title: string; help?: TopicId; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h3 className="mb-2 text-xs text-muted"><Term id={help}>{title}</Term></h3>
      {children}
    </section>
  )
}

interface TradeButtonsProps {
  label: 'Buy' | 'Sell'
  ticker: string
  /** Largest quantity that can be traded now. */
  limit: number
  onTrade: (quantity: TradeQuantity) => void
}

function TradeButtons({ label, ticker, limit, onTrade }: TradeButtonsProps) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-8 text-xs text-muted">{label}</span>
      {QUANTITIES.map((quantity) => {
        const text = quantity === 'max' ? 'Max' : `${quantity}x`
        return (
          <button
            key={quantity}
            type="button"
            aria-label={`${label} ${text} ${ticker}`}
            disabled={quantity === 'max' ? limit <= 0 : limit < quantity}
            onClick={() => onTrade(quantity)}
            className="w-11 rounded border border-line py-1 text-xs hover:bg-raised disabled:opacity-35 disabled:hover:bg-transparent"
          >
            {text}
          </button>
        )
      })}
    </div>
  )
}
