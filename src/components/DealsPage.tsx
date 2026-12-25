import { setDealShare } from '../engine/actions'
import { getDealsView, type DealsView, type DealView } from '../engine/dealView'
import { gameStore } from '../engine/store'
import type { GameState } from '../types/game'
import { Explain } from './Explain'
import { Fact } from './Fact'
import { formatAbout, formatAgo, formatDays, formatPercent, formatSigned, formatWholeMoney } from './format'
import { NumberField } from './NumberField'
import { Row } from './Row'
import { Term } from './Term'

const PANEL = 'rounded border border-line bg-panel p-4 text-sm'

/** What the dealmaker works on, and how the last deals went. */
export function DealsPage({ state }: { state: GameState }) {
  const view = getDealsView(state)
  return (
    <>
      <Explain id="deals">
        A dealmaker buys for less than the price, from people who must sell. In return they promise to keep it for a
        while, and nobody knows what the price does until then.
      </Explain>
      {view.dealmaker ? <Money view={view} /> : <p className="mb-4 text-sm text-muted">You have no dealmaker now.</p>}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Group title="Talks" empty="Talks to nobody at the moment." deals={view.deals.filter(({ bought }) => !bought)} />
        <Group title="Bought" empty="Nothing bought at the moment." deals={view.deals.filter(({ bought }) => bought)} />
      </div>
      <Results view={view} />
    </>
  )
}

function Money({ view: { dealmaker, money } }: { view: DealsView }) {
  if (!dealmaker || !money) return null
  return (
    <div className="mb-4 flex flex-wrap items-end gap-x-3 gap-y-1 text-xs">
      <NumberField
        field={{ label: `${dealmaker.name} may use`, value: money.sharePercent, unit: 'percent', min: 0, max: 100, step: 5 }}
        onCommit={(percent) => gameStore.dispatch((s) => setDealShare(s, dealmaker.id, percent / 100))}
      />
      <span className="text-muted sm:leading-8 tabular-nums">
        of your firm's <Term id="dealMoney">money</Term>, {formatWholeMoney(money.used)} of {formatWholeMoney(money.limit)} in
        deals. Handles {formatAbout(money.handles)} well.{dealmaker.isAway && ' Takes a break now.'}
      </span>
    </div>
  )
}

const Group = ({ title, empty, deals }: { title: string; empty: string; deals: readonly DealView[] }) => (
  <section aria-label={title}>
    <h2 className="mb-2 text-sm font-semibold">{title}</h2>
    {deals.length === 0 ? (
      <p className="text-sm text-muted">{empty}</p>
    ) : (
      <ul className="divide-y divide-line rounded border border-line bg-panel text-xs">
        {deals.map((deal) => (
          <li key={deal.id} className="px-3 py-2">
            <Deal deal={deal} />
          </li>
        ))}
      </ul>
    )}
  </section>
)

function Deal({ deal: { name, isEarly, seller, discount, daysLeft, bought } }: { deal: DealView }) {
  const off = `${formatPercent(discount, 0)} off`
  const gain = bought && formatSigned(bought.worth - bought.paid, formatWholeMoney)
  return (
    <>
      <Row
        title={name}
        value={gain ? <span className={gain.className}>{gain.text}</span> : off}
        note={bought ? `${formatWholeMoney(bought.paid)}, ${off}` : isEarly ? 'Not on the stock market yet' : 'Block of shares'}
        end={daysLeft > 0 ? `${formatDays(daysLeft)} left` : 'Waits for a buyer'}
      />
      <p className="mt-0.5 text-muted">{seller}.</p>
    </>
  )
}

function Results({ view: { results, done, earned } }: { view: DealsView }) {
  if (done === 0) return null
  const total = formatSigned(earned, formatWholeMoney)
  return (
    <div className={`${PANEL} mt-4`}>
      <dl className="flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
        <Fact label="Deals done">{done}</Fact>
        <Fact label="Earned with deals"><span className={total.className}>{total.text}</span></Fact>
      </dl>
      <ul className="mt-3 divide-y divide-line border-t border-line text-xs tabular-nums">
        {results.map(({ key, name, daysAgo, paid, profit }) => {
          const result = formatSigned(profit, formatWholeMoney)
          return (
            <li key={key} className="flex flex-wrap items-baseline gap-x-4 py-1.5">
              <span className="grow">
                {name}
                <span className="text-muted">, {formatAgo(daysAgo)}</span>
              </span>
              <span className="text-muted">for {formatWholeMoney(paid)}</span>
              <span className={`w-24 text-right ${result.className}`}>{result.text}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
