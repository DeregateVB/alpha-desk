import { useState } from 'react'
import type { PageId } from '../data/tabs'
import {
  DEPOT_SORTS,
  getDepotCurve,
  getDepotEntries,
  getDepotOptions,
  getDepotStock,
  getDepotSummary,
  getRangeOptions,
  type DepotEntry,
  type LotView,
} from '../engine/selectors'
import type { GameSnapshot } from '../engine/store'
import type { GameState } from '../types/game'
import { useKept } from '../hooks/useKept'
import { DepotChart, type CurveKind } from './DepotChart'
import { Fact } from './Fact'
import { formatAgo, formatDays, formatMoney, formatPercent, formatShares, formatSigned, formatWholeMoney } from './format'
import { cutList, ListDetail, ShowMore } from './ListDetail'
import type { Navigation } from './screens'
import { Sparkline } from './Sparkline'
import { TabPages } from './TabPages'
import { TabStrip } from './TabStrip'
import { Term } from './Term'
import { StoryLines, TradeStory } from './TradeStory'

const FIELD = 'rounded border border-line bg-raised px-2 py-1.5 text-text'
const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised'
const CARD = 'rounded border border-line bg-panel p-4 text-sm'
/** Entries at first, and how many more each click brings. */
const PAGE_SIZE = 40

type Page = PageId<'depot'>
const BACK: Record<Page, string> = { stocks: 'All stocks', traders: 'All traders', teams: 'All teams', industries: 'All industries' }

interface DepotTabProps {
  snapshot: GameSnapshot
  navigation: Navigation
}

/** All shares of the firm in one place. Only for looking: the people of the firm trade. */
export function DepotTab({ snapshot, navigation }: DepotTabProps) {
  const { state } = snapshot
  const [pickedAccount, setAccount] = useState('')
  const accounts = getDepotOptions(state)
  const accountId = accounts.find(({ id }) => id === pickedAccount)?.id ?? accounts[0]?.id ?? ''
  const show = (page: Page) => () => <Entries key={`${page}:${accountId}`} page={page} state={state} accountId={accountId} navigation={navigation} />
  return (
    <>
      {accounts.length > 1 && (
        <label className="mb-3 flex items-center gap-2 text-xs text-muted">
          Shares of
          <select value={accountId} onChange={(event) => setAccount(event.target.value)} className={FIELD}>
            {accounts.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
      )}
      {/* A phone shows only what was tapped. */}
      <div className={navigation.pickedId ? 'max-md:hidden' : ''}>
        <Summary state={state} accountId={accountId} />
      </div>
      <TabPages
        tabId="depot"
        snapshot={snapshot}
        navigation={navigation}
        pages={{ stocks: show('stocks'), traders: show('traders'), teams: show('teams'), industries: show('industries') }}
      />
    </>
  )
}

function Summary({ state, accountId }: { state: GameState; accountId: string }) {
  const [rangeId, setRange] = useKept<string>('depot-range', 'hour')
  const [kind, setKind] = useKept<CurveKind>('depot-curve', 'worth')
  const { worth, cash, gain, growth, count, largestStock, largestIndustry } = getDepotSummary(state, accountId)
  const ranges = getRangeOptions().map(({ id, days }) => ({ id, label: days === null ? 'All' : formatDays(days) }))
  const range = ranges.find(({ id }) => id === rangeId) ?? ranges[0]
  const curve = range ? getDepotCurve(state, accountId, range.id) : null
  const change = curve && formatSigned(curve.gain, formatWholeMoney)
  return (
    <section aria-label="Depot" className={`${CARD} mb-4 grid gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]`}>
      <div>
        <p className="text-xs text-muted"><Term id="depot">All shares are worth</Term></p>
        <p className="flex flex-wrap items-baseline gap-x-3 tabular-nums">
          <span className="text-2xl font-semibold">{formatMoney(worth)}</span>
          <Gain gain={gain} growth={growth} />
        </p>
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
          {curve && change && (
            <Fact label={`Earned in the last ${formatDays(curve.days)}`}><span className={change.className}>{change.text}</span></Fact>
          )}
          <Fact label="Stocks and funds">{count}</Fact>
          <Fact label="Cash beside it">{formatWholeMoney(cash)}</Fact>
          {largestStock && <Fact label="Most in one stock">{largestStock.title}, {formatPercent(largestStock.share, 0)}</Fact>}
          {largestIndustry && <Fact label="Most in one industry">{largestIndustry.title}, {formatPercent(largestIndustry.share, 0)}</Fact>}
        </dl>
      </div>
      <div className="min-w-0">
        <div className="mb-2 flex flex-wrap justify-between gap-2">
          <TabStrip label="How far back" look="page" tabs={ranges} open={range?.id} onOpen={setRange} />
          <TabStrip
            label="What the curve shows"
            look="page"
            tabs={[{ id: 'worth', label: 'Worth' }, { id: 'gain', label: 'Earned' }]}
            open={kind}
            onOpen={(id) => setKind(id)}
          />
        </div>
        {curve ? <DepotChart curve={curve} kind={kind} /> : <p className="text-xs text-muted">The curve starts in a few seconds.</p>}
      </div>
    </section>
  )
}

interface EntriesProps {
  page: Page
  state: GameState
  accountId: string
  navigation: Navigation
}

function Entries({ page, state, accountId, navigation }: EntriesProps) {
  const { pickedId, pick, openTab } = navigation
  const [sortId, setSort] = useKept<string>('depot-sort', 'worth')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const entries = getDepotEntries(state, accountId, page).sort(DEPOT_SORTS.find(({ id }) => id === sortId)?.compare)
  if (entries.length === 0) return <p className="text-sm text-muted">Nothing at the moment. Everything is in cash.</p>
  const openStock = (picked: string) => openTab('depot', { page: 'stocks', picked })
  return (
    <>
      <label className={`mb-3 flex items-center gap-2 text-xs text-muted ${pickedId ? 'max-md:hidden' : ''}`}>
        Sort by
        <select value={sortId} onChange={(event) => setSort(event.target.value)} className={FIELD}>
          {DEPOT_SORTS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <ListDetail
        label={BACK[page]}
        back={BACK[page]}
        items={cutList(entries, limit, pickedId)}
        openId={pickedId}
        onOpen={pick}
        row={(entry) => <EntryRow entry={entry} />}
        detail={(entry) =>
          page === 'stocks' ? (
            <Stock key={entry.id} entry={entry} state={state} accountId={accountId} openTab={openTab} />
          ) : (
            <Shares key={entry.id} entry={entry} page={page} onOpenStock={openStock} openTab={openTab} />
          )
        }
        more={entries.length > limit && <ShowMore count={Math.min(PAGE_SIZE, entries.length - limit)} onClick={() => setLimit(limit + PAGE_SIZE)} />}
      />
    </>
  )
}

function Gain({ gain, growth }: { gain: number; growth: number }) {
  const { text, className } = formatSigned(gain, formatWholeMoney)
  return <span className={className}>{text} ({formatPercent(Math.abs(growth), 1)})</span>
}

function EntryRow({ entry: { title, note, worth, gain, growth, share, lots } }: { entry: DepotEntry }) {
  return (
    <span className="tabular-nums">
      <span className="flex justify-between gap-2">
        <span className="truncate font-semibold">{title}</span>
        <span className="shrink-0">{formatWholeMoney(worth)}</span>
      </span>
      <span className="flex justify-between gap-2 text-muted">
        <span className="truncate">{note || `${lots.length} ${lots.length === 1 ? 'holding' : 'holdings'}`}</span>
        <span className="shrink-0"><Gain gain={gain} growth={growth} /></span>
      </span>
      <span className="mt-1.5 flex items-center gap-2 text-muted">
        <span className="h-1 grow bg-line"><span className="block h-full bg-amber" style={{ width: `${share * 100}%` }} /></span>
        <span className="w-8 shrink-0 text-right">{formatPercent(share, 0)}</span>
      </span>
    </span>
  )
}

/** The numbers of one entry, on every page the same. */
function Numbers({ entry: { worth, paid, gain, growth, share } }: { entry: DepotEntry }) {
  return (
    <>
      <Fact label="Worth">{formatMoney(worth)}</Fact>
      <Fact label="Paid">{formatMoney(paid)}</Fact>
      <Fact label="Gain so far"><Gain gain={gain} growth={growth} /></Fact>
      <Fact label="Part of the depot">{formatPercent(share, 0)}</Fact>
    </>
  )
}

interface StockProps {
  entry: DepotEntry
  state: GameState
  accountId: string
  openTab: Navigation['openTab']
}

function Stock({ entry, state, accountId, openTab }: StockProps) {
  const { price, history, throughFunds, stories, opinions } = getDepotStock(state, accountId, entry.id)
  const shares = entry.lots.reduce((sum, lot) => sum + lot.shares, 0)
  const hasTeams = state.teams.list.length > 0
  return (
    <article aria-label={entry.note} className={`${CARD} flex flex-col gap-5`}>
      <header className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">{entry.note}</h2>
          <p className="text-xs text-muted">{entry.title}</p>
        </div>
        <Sparkline points={history} label={`${entry.title} price`} width={280} height={56} />
        <button type="button" className={BUTTON} onClick={() => openTab('market', { page: 'assets', picked: entry.id })}>
          Show it in the market
        </button>
      </header>
      <dl className="flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
        <Numbers entry={entry} />
        <Fact label="Shares">{formatShares(shares)}</Fact>
        <Fact label="Price paid, on average">{formatMoney(entry.paid / shares)}</Fact>
        <Fact label="Price now">{formatMoney(price)}</Fact>
        {throughFunds !== 0 && <Fact label="More of it through funds" help="depot">{formatMoney(throughFunds)}</Fact>}
      </dl>
      <section aria-label="Who holds it">
        <h3 className="mb-2 text-xs text-muted">Who holds it, and why</h3>
        <ul className="grid gap-3 text-xs tabular-nums xl:grid-cols-2">
          {entry.lots.map((lot) => {
            const story = stories.get(lot.key)
            const opinion = opinions.get(lot.holder.id)
            return (
              <li key={lot.key} className="rounded border border-line bg-raised p-3">
                <Holder lot={lot} hasTeams={hasTeams} openTab={openTab} />
                {story && <TradeStory story={story} />}
                {opinion && (
                  <div className="mt-2">
                    <h4>What they think now</h4>
                    <StoryLines lines={opinion.lines} />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    </article>
  )
}

function Holder({ lot, hasTeams, openTab }: { lot: LotView; hasTeams: boolean; openTab: Navigation['openTab'] }) {
  const { holder, worth, gain, growth, shares, heldDays } = lot
  return (
    <>
      <p className="flex justify-between gap-3">
        {!holder.open ? (
          <span className="font-semibold">{holder.title}</span>
        ) : (
          <button
            type="button"
            className="truncate font-semibold underline decoration-line underline-offset-4 hover:text-amber"
            onClick={() => holder.open && openTab(holder.open.tab, holder.open)}
          >
            {holder.title}
          </button>
        )}
        <span className="shrink-0">{formatMoney(worth)}</span>
      </p>
      <p className="flex justify-between gap-3 text-muted">
        <span>{formatShares(shares)} shares{heldDays !== null && `, bought ${formatAgo(heldDays)}`}</span>
        <span className="shrink-0"><Gain gain={gain} growth={growth} /></span>
      </p>
      {(heldDays === null || hasTeams) && <p className="text-muted">{hasTeams ? lot.team : holder.note}</p>}
    </>
  )
}

interface SharesProps {
  entry: DepotEntry
  page: Page
  onOpenStock: (id: string) => void
  openTab: Navigation['openTab']
}

/** Everything that one trader or team holds, or that is in one industry. */
function Shares({ entry, page, onOpenStock, openTab }: SharesProps) {
  const { open } = entry
  return (
    <article aria-label={entry.title} className={`${CARD} flex flex-col gap-5`}>
      <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">{entry.title}</h2>
          {entry.note && <p className="text-xs text-muted">{entry.note}</p>}
        </div>
        {open && (
          <button type="button" className={BUTTON} onClick={() => openTab(open.tab, open)}>
            {page === 'teams' ? 'Show this team' : 'Show this person'}
          </button>
        )}
      </header>
      <dl className="flex flex-wrap gap-x-8 gap-y-3 tabular-nums"><Numbers entry={entry} /></dl>
      <ul aria-label="Shares" className="divide-y divide-line border-y border-line text-xs tabular-nums">
        {entry.lots.map((lot) => (
          <li key={lot.key}>
            <button type="button" onClick={() => onOpenStock(lot.assetId)} className="w-full px-1 py-2 text-left hover:bg-raised">
              <span className="flex justify-between gap-3">
                <span className="truncate"><span className="font-semibold">{lot.ticker}</span> <span className="text-muted">{lot.name}</span></span>
                <span className="shrink-0">{formatMoney(lot.worth)}</span>
              </span>
              <span className="flex justify-between gap-3 text-muted">
                <span className="truncate">
                  {page === 'traders' ? `${formatShares(lot.shares)} shares` : lot.holder.title}
                  {lot.heldDays !== null && `, bought ${formatAgo(lot.heldDays)}`}
                </span>
                <span className="shrink-0"><Gain gain={lot.gain} growth={lot.growth} /></span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </article>
  )
}
