import {
  getActiveNews,
  getEarlyNews,
  getPastNews,
  type ActiveNews,
  type EarlyNews,
  type PastNews,
} from '../engine/news'
import type { GameSnapshot } from '../engine/store'
import { Explain } from './Explain'
import { getPeopleNews, type PeopleNote } from '../engine/briefingView'
import { formatAgo, formatDays, formatMoney } from './format'
import { NewsTone } from './NewsTone'
import type { Navigation } from './screens'
import { TabPages } from './TabPages'
import { Term } from './Term'

interface NewsTabProps {
  snapshot: GameSnapshot
  navigation: Navigation
}

export function NewsTab({ snapshot, navigation }: NewsTabProps) {
  const { state } = snapshot
  const isFirm = navigation.world === 'firm'
  return (
    <TabPages
      tabId="news"
      snapshot={snapshot}
      navigation={navigation}
      pages={{
        now: () => (
          <>
            {isFirm && <PeopleNews notes={getPeopleNews(state).slice(0, PEOPLE_SHOWN_NOW)} />}
            <CurrentNews active={getActiveNews(state)} />
          </>
        ),
        early: () => <EarlyNewsList early={getEarlyNews(state)} />,
        past: () => <PastNewsPage past={getPastNews(state)} people={isFirm ? getPeopleNews(state) : []} />,
      }}
    />
  )
}

/** On the first page only the latest, so that the running stories stay in view. */
const PEOPLE_SHOWN_NOW = 5

/** Next to each other where there is room. */
const CARDS = 'grid items-start gap-3 lg:grid-cols-2 wide:grid-cols-3'

/** So many stocks of a story are listed without a tap. */
const HELD_SHOWN = 3

function CurrentNews({ active }: { active: readonly ActiveNews[] }) {
  return (
    <>
      <Explain id="news">
        Prices react hardest at first, then the effect fades. How strong a story really
        is stays open, but an analyst who covers it can give you an opinion.
      </Explain>
      {active.length === 0 && (
        <p className="text-sm text-muted">Nothing right now. News comes up all the time.</p>
      )}
      <ul className={CARDS}>
        {active.map((news) => (
          <NewsCard key={news.id} news={news} />
        ))}
      </ul>
    </>
  )
}

/** What happened to the player's own people, above and apart from the market's news. */
function PeopleNews({ notes }: { notes: readonly PeopleNote[] }) {
  if (notes.length === 0) return null
  return (
    <section aria-label="Your people" className="mb-4 rounded border border-amber/50 bg-panel px-4 py-3 text-sm">
      <h3 className="mb-1 font-semibold text-amber">Your people</h3>
      <ul className="gap-x-10 lg:columns-2">
        {notes.map(({ key, text, tone, daysAgo }) => (
          <li key={key} className="flex break-inside-avoid items-baseline gap-3 py-1">
            <span className="grow">
              <NewsTone tone={tone} isStory>{text}</NewsTone>
            </span>
            <span className="text-xs whitespace-nowrap text-muted tabular-nums">{formatAgo(daysAgo)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function PastNewsPage({ past, people }: { past: readonly PastNews[]; people: readonly PeopleNote[] }) {
  // What is told about own people is not told a second time below.
  const told = new Set(people.map(({ newsKey }) => newsKey))
  const market = past.filter(({ key }) => !told.has(key))
  return (
    <>
      <PeopleNews notes={people} />
      {people.length > 0 && <h3 className="text-sm font-semibold">The market</h3>}
      {market.length === 0 && <p className="text-sm text-muted">No earlier news yet.</p>}
      <div className="gap-x-10 lg:columns-2 wide:columns-3">
        <PastNewsList past={market} />
      </div>
    </>
  )
}

/** Only the trading firm has analysts. */
function EarlyNewsList({ early }: { early: readonly EarlyNews[] }) {
  return (
    <>
      <Explain id="early-news">
        Analysts sometimes hear a <Term id="news">story</Term> before it is public. An analyst
        with one sector hears more about it than one who watches everything. Weak ones also
        fall for rumours.
      </Explain>
      {early.length === 0 && <p className="text-sm text-muted">Nothing at the moment.</p>}
      <ul className={CARDS}>
        {early.map((news) => (
          <EarlyNewsCard key={news.key} news={news} />
        ))}
      </ul>
    </>
  )
}

function EarlyNewsCard({ news }: { news: EarlyNews }) {
  const { opinion, record } = news
  const total = record.right + record.wrong
  return (
    <li className="rounded border border-dashed border-line px-4 py-3">
      <div className="flex items-baseline gap-3">
        <h3 className="grow font-semibold">
          <NewsTone tone={news.tone}>{news.targetName}</NewsTone>: {news.title}?
        </h3>
        <span className="text-xs whitespace-nowrap text-muted tabular-nums">
          {formatAgo(news.daysAgo)}
        </span>
      </div>
      <p className="mt-1 text-sm">
        {opinion.analystName} heard this and thinks it is {opinion.verdict}.
      </p>
      <p className="mt-1 text-xs text-muted tabular-nums">
        Not confirmed.{' '}
        {total > 0
          ? `Right about ${record.right} of ${total} early stories so far.`
          : 'No track record yet.'}
      </p>
    </li>
  )
}

export function PastNewsList({ past }: { past: readonly PastNews[] }) {
  return (
    <ul className="text-sm">
      {past.map((news) => (
        <li key={news.key} className="flex break-inside-avoid items-baseline gap-3 border-b border-line py-2">
          <div className="grow">
            <div>{news.title}</div>
            <div className="text-xs">
              <NewsTone tone={news.tone}>{news.targetName ?? 'New market phase'}</NewsTone>
            </div>
          </div>
          <span className="text-xs whitespace-nowrap text-muted tabular-nums">
            {formatAgo(news.daysAgo)}
          </span>
        </li>
      ))}
    </ul>
  )
}

export function NewsCard({ news }: { news: ActiveNews }) {
  return (
    <li className="rounded border border-line bg-panel px-4 py-3">
      <div className="flex items-baseline gap-3">
        <h3 className="grow font-semibold">
          {news.targetName}: {news.title}
        </h3>
        <span className="text-xs whitespace-nowrap text-muted tabular-nums">
          {formatDays(news.daysLeft)} left
        </span>
      </div>
      <p className="mt-1 text-sm text-muted">{news.description}</p>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs">
        {news.impacts.map((impact) => (
          <li key={impact.targetName}>
            <NewsTone tone={impact.tone}>{impact.targetName}</NewsTone>
            {impact.swingsMore && <span className="text-muted"> · wilder swings</span>}
            {impact.changesBusiness && <span className="text-muted"> · changes the business</span>}
          </li>
        ))}
      </ul>
      {news.opinions.map(({ analystId, analystName, verdict }) => (
        <p key={analystId} className="mt-2 text-xs">
          <span className="text-muted">{analystName}: </span>
          {verdict}
        </p>
      ))}
      {news.held.length > 0 && <Held held={news.held} />}
    </li>
  )
}

/** What the player owns of a story. A long list shows its sum, with every stock behind a tap. */
function Held({ held }: { held: readonly { ticker: string; value: number }[] }) {
  const list = held.map(({ ticker, value }) => `${ticker} ${formatMoney(value)}`).join(', ')
  if (held.length <= HELD_SHOWN) {
    return (
      <p className="mt-2 text-xs tabular-nums">
        <span className="text-muted">You hold: </span>
        {list}
      </p>
    )
  }
  return (
    <details className="mt-2 text-xs tabular-nums">
      <summary className="w-fit cursor-pointer">
        <span className="text-muted">You hold: </span>
        {formatMoney(held.reduce((sum, { value }) => sum + value, 0))} in {held.length} stocks
      </summary>
      <p className="mt-1">{list}</p>
    </details>
  )
}
