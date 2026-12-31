import type { ReactNode } from 'react'
import type { CompanyFact, CompanyPage, ContractView, GoodView, MergerView, QualityView } from '../engine/companyPage'
import type { BossView } from '../engine/bosses'
import { useKept } from '../hooks/useKept'
import { CompanyLink } from './CompanyLink'
import { Fact } from './Fact'
import {
  formatAgo,
  formatDays,
  formatExactRate,
  formatMoney,
  formatPercent,
  formatShareRate,
  formatShares,
  formatSigned,
  HISTORY_SPAN,
} from './format'
import { yearlyToGrowth } from '../engine/realTime'
import { hint } from './hints'
import { NewsCard, PastNewsList } from './NewsTab'
import { Section } from './Section'
import { Sparkline } from './Sparkline'
import { Sprite } from './Sprite'
import { TabStrip } from './TabStrip'
import { Story } from './Story'
import { Term } from './Term'

interface SectionProps {
  page: CompanyPage
  onOpen: (id: string) => void
}

/** The parts of the page, in order. Append or delete one, and nothing else changes. */
const SECTIONS: readonly { id: string; label: string; render: (props: SectionProps) => ReactNode }[] = [
  { id: 'figures', label: 'Key figures', render: Figures },
  { id: 'people', label: 'Who runs it', render: People },
  { id: 'goods', label: 'Makes and buys', render: Goods },
  { id: 'contracts', label: 'Contracts', render: Contracts },
  { id: 'news', label: 'News', render: News },
  { id: 'sector', label: 'Its sector by size', render: Sector },
]

export function CompanyPageView({ page, onOpen }: SectionProps) {
  const [sectionId, setSectionId] = useKept<string>('company-page', 'figures')
  const { id: open, render: Content } = SECTIONS.find(({ id }) => id === sectionId) ?? { id: 'figures', render: Figures }
  const { entry, position } = page
  const change = formatSigned(page.change, formatPercent)
  const pnl = position && formatSigned(position.unrealizedPnl, formatMoney)
  return (
    <article aria-labelledby="company-name">
      <header className="mb-4 flex flex-wrap items-center gap-x-8 gap-y-4">
        <div className="flex items-center gap-4">
          <Sprite id={entry.spriteId} size={56} />
          <div>
            <h2 id="company-name" className="text-xl font-semibold">{entry.name}</h2>
            <p className="text-sm text-muted">
              {entry.ticker} · {entry.sector} · number {page.sectorRank} of {page.sector.length} by size
            </p>
          </div>
        </div>
        <div className="tabular-nums">
          <div className="text-xl font-semibold">{formatMoney(page.price)}</div>
          <div className="text-xs">
            <span className={change.className}>{change.text}</span>
            <span className="text-muted"> in {HISTORY_SPAN}</span>
          </div>
        </div>
        <Sparkline points={page.history} label={`${entry.ticker} price`} width={280} height={56} />
        {position && pnl && (
          <div className="text-xs tabular-nums">
            <div className="text-muted">You hold {formatShares(position.shares)} shares</div>
            <div className="text-sm font-semibold">{formatMoney(position.value)}</div>
            <div className={pnl.className}>{pnl.text}</div>
          </div>
        )}
      </header>
      {page.story && (
        <div className="mb-4 max-w-2xl text-sm">
          <Story story={page.story} />
        </div>
      )}
      <Profile page={page} />
      {page.merger && <Deal merger={page.merger} />}
      <TabStrip label={entry.name} look="part" tabs={SECTIONS} open={open} onOpen={setSectionId} />
      <div className="pt-4">
        <Content page={page} onOpen={onOpen} />
      </div>
    </article>
  )
}

const FORMATS: Record<CompanyFact['format'], (value: number) => string> = {
  money: formatMoney,
  rate: formatExactRate,
  percent: (value) => formatPercent(value, 1),
  shareRate: (value) => formatShareRate(value),
  growth: (value) => formatPercent(yearlyToGrowth(value), 1),
  ratio: (value) => value.toFixed(1),
  shares: (value) => formatShares(Math.round(value)),
  points: (value) => String(Math.round(value)),
}

function Profile({ page: { profile, outlook, chronicle } }: Pick<SectionProps, 'page'>) {
  return (
    <div className="mb-4 max-w-2xl text-xs text-muted">
      <p>
        {profile.size} from <Term id="homeCities">{profile.home}</Term>
        {profile.tags.map(({ name, text }) => (
          <span key={name} className="ml-2 rounded border border-line px-1.5 py-0.5" {...hint(text)}>
            {name}
          </span>
        ))}
      </p>
      {outlook && <p className="mt-2">{outlook}</p>}
      {chronicle.length > 0 && (
        <ul className="mt-2">
          {chronicle.map(({ key, text, daysAgo }) => (
            <li key={key}>
              {text} · {formatAgo(daysAgo)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Deal({ merger }: { merger: MergerView }) {
  const { text, buyer, target, worth, shares, daysLeft, isRumour } = merger
  if (isRumour) {
    return (
      <p className="mb-4 max-w-2xl border-l-2 border-line pl-3 text-sm">
        People say: {text} <span className="text-muted">Nobody knows if this <Term id="dealTalk">talk</Term> is true. It shows in {formatDays(daysLeft)}.</span>
      </p>
    )
  }
  return (
    <div className="mb-4 max-w-2xl border-l-2 border-amber pl-3 text-sm">
      <p>
        {text} Each share of {target}{' '}
        {shares === null
          ? `brings ${formatMoney(worth)} in cash.`
          : `turns into ${formatShares(shares)} of ${buyer}, worth ${formatMoney(worth)} now.`}
      </p>
      <p className="text-xs text-muted">
        <Term id="mergers">The deal</Term> is done in {formatDays(daysLeft)}.
      </p>
    </div>
  )
}

function Figures({ page }: SectionProps) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded border border-line bg-panel px-4 py-4 text-sm tabular-nums sm:grid-cols-3 lg:grid-cols-5">
      {page.facts.map(({ id, label, hint: meaning, value, format, sectorValue }) => (
        <div key={id} {...hint(meaning)}>
          <Fact label={label}>
            {value === null ? 'None' : FORMATS[format](value)}
            {sectorValue !== null && (
              <div className="text-xs font-normal text-muted">Rivals {FORMATS[format](sectorValue)}</div>
            )}
          </Fact>
        </div>
      ))}
    </dl>
  )
}

function People({ page }: SectionProps) {
  const { bosses, verdict } = page
  if (!bosses) return <p className="text-sm text-muted">Its owners run it themselves and look for a CEO.</p>
  const { ceo, salesChange, team, changes } = bosses
  const sales = formatSigned(salesChange, (value) => formatPercent(value, 0))
  return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
      <Section title="Its people">
        <ul className="text-sm">
          <Person person={ceo} grade={verdict && (verdict.grades[ceo.postId] ?? '')}>
            Sales since then <span className={`tabular-nums ${sales.className}`}>{sales.text}</span>
          </Person>
          {team.map((person) => (
            <Person key={person.postId} person={person} grade={verdict && (verdict.grades[person.postId] ?? '')} />
          ))}
        </ul>
        {verdict ? (
          <p className="mt-3 text-xs">
            <Term id="verdicts">{verdict.analyst}</Term> looked into them {formatAgo(verdict.daysAgo)} and is {verdict.sure}.{' '}
            <span className="text-muted">{verdict.outlook}</span>
          </p>
        ) : (
          <p className="mt-3 text-xs text-muted">
            Nobody can see how good <Term id="bosses">they</Term> are. It shows in the results, and those move the
            price. An <Term id="verdicts">analyst</Term> can find out sooner.
          </p>
        )}
      </Section>
      <Section title="What happened">
        {changes.length === 0 ? (
          <p className="text-sm text-muted">Nobody came or left yet.</p>
        ) : (
          <ul className="text-sm">
            {changes.map(({ key, daysAgo, text, reason }) => (
              <li key={key} className="border-b border-line py-2">
                {text}
                <div className="mt-1 text-xs text-muted">
                  {reason} · {formatAgo(daysAgo)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}

function Person({ person, grade, children }: { person: BossView; /** Null: no analyst looked into the company. Empty: not into this person. */ grade: string | null; children?: ReactNode }) {
  const { post, name, daysAgo, from, description } = person
  return (
    <li className="border-b border-line py-2">
      <div className="flex items-baseline gap-3">
        <span className="grow">{name ?? <span className="text-muted">Nobody. The CEO does it on the side.</span>}</span>
        <span className="text-xs text-muted" {...hint(description)}>
          {post}
        </span>
        {grade !== null && <span className="w-24 shrink-0 text-right text-amber">{grade}</span>}
      </div>
      {daysAgo !== null && (
        <div className="mt-1 text-xs text-muted">
          Started {formatAgo(daysAgo)}
          {from && ` · before at ${from}`}
          {children && <> · {children}</>}
        </div>
      )}
    </li>
  )
}

function Goods(props: SectionProps) {
  return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
      <Section title="What it makes"><Products {...props} /></Section>
      <Section title="What it buys"><Inputs {...props} /></Section>
    </div>
  )
}

function Products({ page, onOpen }: SectionProps) {
  return (
    <>
      <GoodList goods={page.products} shareOf="of its business" makersLabel="Also made by" qualityLabel="Quality" onOpen={onOpen} />
      {page.customers.length > 0 && (
        <>
          <h4 className="mt-4 mb-1 text-xs text-muted">
            Needed by {page.customers.length} listed companies, the largest first
          </h4>
          <Tickers entries={page.customers.slice(0, 10)} onOpen={onOpen} />
        </>
      )}
    </>
  )
}

function Inputs({ page, onOpen }: SectionProps) {
  return (
    <>
      <GoodList goods={page.inputs} shareOf="of its costs" makersLabel="Made by" qualityLabel="Needs quality" onOpen={onOpen} />
      <p className="mt-3 text-xs text-muted">
        The rest of its costs has a steady price. When an input gets more expensive, profit falls.
      </p>
    </>
  )
}

function Contracts({ page, onOpen }: SectionProps) {
  const { buys, sells } = page.contracts
  if (buys.length + sells.length === 0) {
    return <p className="text-sm text-muted">It has no contracts and trades on the open market.</p>
  }
  return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
      <Section title="Who supplies it">
        <ContractList contracts={buys} shareOf="of its costs" none="Nobody. It buys day by day." onOpen={onOpen} />
      </Section>
      <Section title="Whom it supplies">
        <ContractList contracts={sells} shareOf="of its sales" none="Nobody. It sells day by day." onOpen={onOpen} />
      </Section>
      <p className="text-xs text-muted lg:col-span-2">
        Look at the companies on the other side of <Term id="companyContracts">a contract</Term>. If one of them is in trouble, this one feels it next.
      </p>
    </div>
  )
}

interface ContractListProps {
  contracts: readonly ContractView[]
  shareOf: string
  none: string
  onOpen: (id: string) => void
}

function ContractList({ contracts, shareOf, none, onOpen }: ContractListProps) {
  if (contracts.length === 0) return <p className="text-sm text-muted">{none}</p>
  return (
    <ul className="text-sm">
      {contracts.map(({ key, partner, good, share, priceChange, daysLeft, isBroken }) => (
        <li key={key} className="border-b border-line py-2">
          <div className="flex items-baseline gap-3">
            <span className="grow">
              {partner.isListed ? (
                <button
                  type="button"
                  onClick={() => onOpen(partner.id)}
                  className="text-left underline decoration-line underline-offset-4 hover:text-amber"
                >
                  {partner.name}
                </button>
              ) : (
                partner.name
              )}
            </span>
            <span className="text-xs text-muted tabular-nums">
              {formatPercent(share, 1)} {shareOf}
            </span>
            {isBroken ? <span className="w-36 text-right text-xs text-amber">Broken</span> : <PriceLevel change={priceChange} base="market" />}
          </div>
          <div className="mt-1 text-xs text-muted tabular-nums">
            {good} · {isBroken ? 'looks for somebody else' : `ends in ${formatDays(daysLeft)}`}
          </div>
        </li>
      ))}
    </ul>
  )
}

interface GoodListProps {
  goods: readonly GoodView[]
  shareOf: string
  makersLabel: string
  qualityLabel: string
  onOpen: (id: string) => void
}

function GoodList({ goods, shareOf, makersLabel, qualityLabel, onOpen }: GoodListProps) {
  return (
    <ul className="text-sm">
      {goods.map((good) => (
        <li key={good.id} className="border-b border-line py-2">
          <div className="flex items-baseline gap-3">
            <span className="grow">{good.name}</span>
            <span className="text-xs text-muted tabular-nums">
              {formatPercent(good.share, 0)} {shareOf}
            </span>
            <PriceLevel change={good.priceChange} />
          </div>
          {good.quality && <Quality quality={good.quality} label={qualityLabel} />}
          {good.makers.length > 0 && (
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 text-xs text-muted">
              {makersLabel}
              <Tickers entries={good.makers.slice(0, 6)} onOpen={onOpen} />
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

const DEMAND_LABELS: Record<QualityView['demand'], string | null> = {
  soldOut: 'More buyers than sellers',
  normal: null,
  unwanted: 'More on sale than anyone needs',
}

export function Quality({ quality, label }: { quality: QualityView; label: string }) {
  const { level, usual, best, demand, waitsForInputs } = quality
  const notes = [
    `average ${usual.toFixed(1)}`,
    `best ${best}`,
    DEMAND_LABELS[demand],
    waitsForInputs && 'Could be better with better inputs',
  ]
  return (
    <div className="mt-1 text-xs text-muted tabular-nums">
      <span className="font-semibold text-text">
        <Term id="quality">{label}</Term> {level}
      </span>
      {notes.filter(Boolean).map((note) => ` · ${note}`)}
    </div>
  )
}

/** The price compared to normal, without red or green: a high price is good for the seller and bad for the buyer. */
function PriceLevel({ change, base = 'normal' }: { change: number; base?: 'normal' | 'market' }) {
  const size = formatPercent(Math.abs(change), 1)
  return (
    <span className="w-36 text-right text-xs tabular-nums">
      {size === '0.0%' ? (base === 'market' ? 'Market price' : 'Normal price') : `${size} ${change > 0 ? 'above' : 'below'} ${base}`}
    </span>
  )
}

function Tickers({ entries, onOpen }: { entries: CompanyPage['customers']; onOpen: (id: string) => void }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
      {entries.map(({ id, ticker, name }) => (
        <button
          key={id}
          type="button"
          {...hint(name)}
          onClick={() => onOpen(id)}
          className="text-text underline decoration-line underline-offset-4 hover:text-amber"
        >
          {ticker}
        </button>
      ))}
    </span>
  )
}

function News({ page }: SectionProps) {
  const { activeNews, pastNews } = page
  if (activeNews.length + pastNews.length === 0) {
    return <p className="text-sm text-muted">No news about it yet.</p>
  }
  return (
    <>
      <ul className="grid gap-3">
        {activeNews.map((news) => (
          <NewsCard key={news.id} news={news} />
        ))}
      </ul>
      <PastNewsList past={pastNews} />
    </>
  )
}

function Sector({ page, onOpen }: SectionProps) {
  return (
    <ul>
      {page.sector.map((entry) => (
        <li key={entry.id} className="border-b border-line">
          <CompanyLink entry={entry} current={entry.id === page.entry.id} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  )
}
