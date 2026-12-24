import {
  getActiveNews,
  getEarlyNews,
  getPastNews,
  type ActiveNews,
  type EarlyNews,
  type PastNews,
} from '../engine/news'
import type { GameSnapshot } from '../engine/store'
import type { WorldId } from '../data/tabs'
import { formatAgo, formatDays, formatMoney } from './format'
import { NewsTone } from './NewsTone'
import { Term } from './Term'

export function NewsTab({ snapshot, world }: { snapshot: GameSnapshot; world: WorldId }) {
  const active = getActiveNews(snapshot.state)
  const past = getPastNews(snapshot.state)
  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
      <section aria-labelledby="news-now">
        <h2 id="news-now" className="mb-3 text-sm font-semibold">Moving the market now</h2>
        {active.length === 0 && (
          <p className="text-sm text-muted">Nothing right now. News comes up all the time.</p>
        )}
        <ul className="grid gap-3">
          {active.map((news) => (
            <NewsCard key={news.id} news={news} />
          ))}
        </ul>
        <p className="mt-4 max-w-prose text-sm text-muted">
          Prices react hardest at first, then the effect fades. How strong a story really
          is stays open, but an analyst who covers it can give you an opinion.
        </p>
        {world === 'firm' && <EarlyNewsList early={getEarlyNews(snapshot.state)} />}
      </section>
      <section aria-labelledby="news-past">
        <h2 id="news-past" className="mb-3 text-sm font-semibold">Earlier</h2>
        {past.length === 0 && <p className="text-sm text-muted">No earlier news yet.</p>}
        <PastNewsList past={past} />
      </section>
    </div>
  )
}

/** Only the trading firm has analysts. */
function EarlyNewsList({ early }: { early: readonly EarlyNews[] }) {
  return (
    <>
      <h2 className="mt-6 mb-3 text-sm font-semibold"><Term id="news">Heard by your analysts</Term></h2>
      {early.length === 0 && (
        <p className="max-w-prose text-sm text-muted">
          Nothing at the moment. Analysts sometimes hear a story before it is public. An analyst
          with one sector hears more about it than one who watches everything. Weak ones also
          fall for rumours.
        </p>
      )}
      <ul className="grid gap-3">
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
        <li key={news.key} className="flex items-baseline gap-3 border-b border-line py-2">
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
      {news.held.length > 0 && (
        <p className="mt-2 text-xs tabular-nums">
          <span className="text-muted">You hold: </span>
          {news.held.map(({ ticker, value }) => `${ticker} ${formatMoney(value)}`).join(', ')}
        </p>
      )}
    </li>
  )
}
