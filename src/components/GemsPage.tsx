import { declineFind, investInFind, sellStake } from '../engine/actions'
import {
  getScoutingView,
  type CompanyBooks,
  type FindView,
  type ScoutingView,
  type StakeView,
} from '../engine/scoutingView'
import { gameStore } from '../engine/store'
import type { GameState } from '../types/game'
import { ConfirmButton } from './ConfirmButton'
import { Explain } from './Explain'
import { Fact } from './Fact'
import {
  formatDays,
  formatGrowth,
  formatMoney,
  formatRate,
  formatSigned,
  formatWholeMoney,
  formatYears,
  PER,
} from './format'
import { ListDetail } from './ListDetail'
import { Row } from './Row'
import { Sparkline } from './Sparkline'
import { Story } from './Story'

const PANEL = 'rounded border border-line bg-panel p-4 text-sm'
const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised'
const MAIN_BUTTON = 'rounded border border-amber px-3 py-1.5 text-xs text-amber hover:bg-raised'

type Gem = { id: string } & ({ find: FindView } | { stake: StakeView })

interface GemsPageProps {
  state: GameState
  pickedId: string | null
  onPick: (id: string | null) => void
}

/** What analysts found among small companies, and what the firm owns of them. */
export function GemsPage({ state, pickedId, onPick }: GemsPageProps) {
  const view = getScoutingView(state)
  const gems: Gem[] = [
    ...view.finds.map((find) => ({ id: `find-${find.id}`, find })),
    ...view.stakes.map((stake) => ({ id: `stake-${stake.companyId}`, stake })),
  ]
  return (
    <>
      <Explain id="gems">
        Hundreds of small companies work where nobody looks. An analyst who covers a sector or the
        whole portfolio looks around among them, and tells you about the best one roughly every{' '}
        {formatDays(view.intervalDays)}. Good analysts see what a company is worth. Weak ones fall for sales that
        shoot up and then collapse. A part you buy cannot be traded on the market. You can sell it to other
        investors, or wait: if the company goes public, it turns into normal shares.
      </Explain>
      <Scouts scouts={view.scouts} />
      {gems.length > 0 ? (
        <ListDetail
          label="Small companies"
          back="Small companies"
          items={gems}
          openId={pickedId}
          onOpen={onPick}
          row={(gem) => ('find' in gem ? <FindRow find={gem.find} /> : <StakeRow stake={gem.stake} />)}
          detail={(gem) =>
            'find' in gem ? (
              <FindCard find={gem.find} horizonYears={view.horizonYears} />
            ) : (
              <StakeCard stake={gem.stake} />
            )
          }
        />
      ) : (
        <p className="text-sm text-muted">Nothing found yet, and you own no part of a small company.</p>
      )}
    </>
  )
}

const FindRow = ({ find }: { find: FindView }) => (
  <Row
    title={find.books.name}
    value={formatWholeMoney(find.asked)}
    note={`Found by ${find.analystName}`}
    end={<span className="text-amber">{formatDays(find.daysLeft)} left</span>}
  />
)

function StakeRow({ stake }: { stake: StakeView }) {
  const gain = formatSigned(stake.worth - stake.paid, formatWholeMoney)
  return (
    <Row
      title={stake.name}
      value={formatWholeMoney(stake.worth)}
      note={`You own ${formatShare(stake.share)}`}
      end={<span className={gain.className}>{gain.text}</span>}
    />
  )
}

function Scouts({ scouts }: Pick<ScoutingView, 'scouts'>) {
  if (scouts.length === 0) {
    return <p className="mb-3 text-sm">Nobody looks around right now. Hire an analyst for your firm.</p>
  }
  return (
    <ul className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-xs">
      {scouts.map(({ id, name, skill, isWorking }) => (
        <li key={id}>
          {name} {isWorking ? 'looks around' : 'is resting'}{' '}
          <span className="text-muted">· skill {skill} at judging small companies</span>
        </li>
      ))}
    </ul>
  )
}

function Books({ books }: { books: CompanyBooks }) {
  const growth = formatGrowth(books.growthAnnual)
  return (
    <>
      <Fact label={`Sales ${PER}`}>{formatRate(books.revenueAnnual)}</Fact>
      <Fact label={`Profit ${PER}`}>
        <span className={books.profitAnnual < 0 ? 'text-down' : ''}>
          {formatRate(books.profitAnnual)}
        </span>
      </Fact>
      <Fact label={`Growth of sales ${PER}`} help="growth"><span className={growth.className}>{growth.text}</span></Fact>
    </>
  )
}

function FindCard({ find, horizonYears }: { find: FindView; horizonYears: number }) {
  const { books, expected, options } = find
  return (
    <article className={PANEL}>
      <div className="flex items-baseline gap-3">
        <h3 className="grow font-semibold">{books.name}</h3>
        <span className="text-xs whitespace-nowrap text-muted tabular-nums">
          {formatDays(find.daysLeft)} left
        </span>
      </div>
      <p className="text-xs text-muted">{books.product}</p>
      {books.story && (
        <div className="mt-3 max-w-prose text-sm">
          <Story story={books.story} />
        </div>
      )}
      <blockquote className="mt-3 max-w-prose border-l-2 border-amber pl-3">
        <p>
          {find.text} In {formatYears(horizonYears)}, I expect $1,000 to become{' '}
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
    </article>
  )
}

function StakeCard({ stake }: { stake: StakeView }) {
  const { books, worth, paid, saleValue } = stake
  const gain = formatSigned(worth - paid, formatMoney)
  return (
    <article className={PANEL}>
      <div className="flex items-start gap-3">
        <div className="grow">
          <h3 className="font-semibold">{stake.name}</h3>
          <p className="text-xs text-muted tabular-nums">
            {books?.product} · you own {formatShare(stake.share)} for {formatYears(stake.yearsHeld)}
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
    </article>
  )
}

/** Parts of a company are tiny, so two decimals are not enough. */
const formatShare = (share: number) => `${Number((share * 100).toPrecision(2))}%`
