import type { ReactNode } from 'react'
import { declineFind, investInFind, sellStake } from '../engine/actions'
import {
  getScoutingView,
  type CompanyBooks,
  type FindView,
  type ScoutingView,
  type StakeView,
} from '../engine/scoutingView'
import { gameStore, type GameSnapshot } from '../engine/store'
import { ConfirmButton } from './ConfirmButton'
import { Fact } from './Fact'
import { formatMoney, formatPercent, formatSigned, formatWholeMoney } from './format'
import { Sparkline } from './Sparkline'

const PANEL = 'rounded border border-line bg-panel p-4 text-sm'
const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised'
const MAIN_BUTTON = 'rounded border border-amber px-3 py-1.5 text-xs text-amber hover:bg-raised'

/** What analysts found among small companies, and what the firm owns of them. */
export function GemsTab({ snapshot }: { snapshot: GameSnapshot }) {
  const view = getScoutingView(snapshot.state)
  return (
    <div className="grid gap-8">
      <Section title="What your analysts found">
        {view.finds.length === 0 && <NoFinds view={view} />}
        <ul className="grid gap-4 lg:grid-cols-2">
          {view.finds.map((find) => (
            <FindCard key={find.id} find={find} horizonYears={view.horizonYears} />
          ))}
        </ul>
      </Section>
      <Section title="Your parts of small companies">
        {view.stakes.length === 0 && (
          <p className="max-w-prose text-sm text-muted">
            None yet. A part you buy cannot be traded on the market. You can sell it to other
            investors, or wait: if the company goes public one day, it turns into normal shares.
          </p>
        )}
        <ul className="grid gap-4 lg:grid-cols-2">
          {view.stakes.map((stake) => (
            <StakeCard key={stake.companyId} stake={stake} />
          ))}
        </ul>
      </Section>
      <p role="alert" className="min-h-5 text-sm text-down">{snapshot.error}</p>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function NoFinds({ view: { scouts, intervalDays } }: { view: ScoutingView }) {
  return (
    <div className="max-w-prose text-sm text-muted">
      <p>
        Hundreds of small companies work where nobody looks. An analyst who covers a sector or the
        whole portfolio looks around among them, and tells you about the best one roughly every{' '}
        {intervalDays} days. Good analysts see what a company is worth. Weak ones fall for sales that
        shoot up and then collapse.
      </p>
      {scouts.length === 0 ? (
        <p className="mt-3 text-text">Nobody looks around right now. Hire an analyst for your firm.</p>
      ) : (
        <ul className="mt-3 grid gap-1 text-text">
          {scouts.map(({ id, name, skill, isWorking }) => (
            <li key={id}>
              {name} {isWorking ? 'looks around' : 'is resting'}{' '}
              <span className="text-muted">· skill {skill} at judging small companies</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Books({ books }: { books: CompanyBooks }) {
  const growth = formatSigned(books.growthAnnual, (value) => formatPercent(value, 0))
  return (
    <>
      <Fact label="Sales / year">{formatWholeMoney(books.revenueAnnual)}</Fact>
      <Fact label="Profit / year">
        <span className={books.profitAnnual < 0 ? 'text-down' : ''}>
          {formatWholeMoney(books.profitAnnual)}
        </span>
      </Fact>
      <Fact label="Sales grow by / year"><span className={growth.className}>{growth.text}</span></Fact>
    </>
  )
}

function FindCard({ find, horizonYears }: { find: FindView; horizonYears: number }) {
  const { books, expected, options } = find
  return (
    <li className={PANEL}>
      <div className="flex items-baseline gap-3">
        <h3 className="grow font-semibold">{books.name}</h3>
        <span className="text-xs whitespace-nowrap text-muted tabular-nums">
          {find.daysLeft} {find.daysLeft === 1 ? 'day' : 'days'} left
        </span>
      </div>
      <p className="text-xs text-muted">{books.product}</p>
      <blockquote className="mt-3 max-w-prose border-l-2 border-amber pl-3">
        <p>
          {find.text} In {horizonYears} years, I expect $1,000 to become{' '}
          {formatWholeMoney(expected.low * 1000)} to {formatWholeMoney(expected.high * 1000)}.
        </p>
        <footer className="mt-1 text-xs text-muted">
          {find.analystName}, skill {find.skill} at judging small companies
        </footer>
      </blockquote>
      <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
        <Books books={books} />
        <Fact label="Price of the whole company">{formatWholeMoney(find.asked)}</Fact>
      </dl>
      <div className="mt-4 flex flex-wrap items-center gap-2 tabular-nums">
        {options.map(({ amount, share }) => (
          <button
            key={amount}
            type="button"
            onClick={() => gameStore.dispatch((s) => investInFind(s, find.id, amount))}
            className={MAIN_BUTTON}
          >
            Invest {formatWholeMoney(amount)} for {formatShare(share)}
          </button>
        ))}
        {options.length === 0 && (
          <span className="text-xs text-muted">Your firm has too little cash to invest.</span>
        )}
        <button
          type="button"
          onClick={() => gameStore.dispatch((s) => declineFind(s, find.id))}
          className={BUTTON}
        >
          No thanks
        </button>
      </div>
    </li>
  )
}

function StakeCard({ stake }: { stake: StakeView }) {
  const { books, worth, paid, saleValue } = stake
  const gain = formatSigned(worth - paid, formatMoney)
  return (
    <li className={PANEL}>
      <div className="flex items-start gap-3">
        <div className="grow">
          <h3 className="font-semibold">{stake.name}</h3>
          <p className="text-xs text-muted tabular-nums">
            {books?.product} · you own {formatShare(stake.share)} for {stake.yearsHeld.toFixed(1)} years
            {stake.foundBy && ` · found by ${stake.foundBy}`}
          </p>
        </div>
        {stake.history.length > 1 && (
          <Sparkline points={[...stake.history, worth]} label={`Worth of your part of ${stake.name}`} />
        )}
      </div>
      <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
        <Fact label="Your part is worth">{formatMoney(worth)}</Fact>
        <Fact label="You paid">{formatMoney(paid)}</Fact>
        <Fact label="Gain"><span className={gain.className}>{gain.text}</span></Fact>
        {books && <Books books={books} />}
      </dl>
      <div className="mt-4 text-xs">
        {saleValue > 0 ? (
          <ConfirmButton
            label={`Sell your part of ${stake.name}`}
            onConfirm={() => gameStore.dispatch((s) => sellStake(s, stake.companyId))}
            className={BUTTON}
          >
            Sell for {formatMoney(saleValue)}
          </ConfirmButton>
        ) : (
          <p className="text-muted">It loses money, so nobody would buy your part now.</p>
        )}
      </div>
    </li>
  )
}

/** Parts of a company are tiny, so two decimals are not enough. */
const formatShare = (share: number) => `${Number((share * 100).toPrecision(2))}%`
