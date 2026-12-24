import { takeRescueLoan } from '../engine/actions'
import { getRescueView } from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import { formatMoney } from './format'

/** Offers the loan on the first tab. A short line on every other one leads there. */
export function RescueBanner({ snapshot }: { snapshot: GameSnapshot }) {
  const offer = getRescueView(snapshot.state).offer
  if (!offer) return null
  return (
    <section
      aria-label="Rescue loan"
      className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-3 rounded border border-amber bg-panel p-4 text-sm"
    >
      <p className="max-w-prose grow tabular-nums">
        Your firm is out of money. A bank offers {formatMoney(offer.cash)} in cash
        {offer.settles > 0 && `, and pays your unpaid costs of ${formatMoney(offer.settles)}`}. You
        owe {formatMoney(offer.owed)}, and pay it back bit by bit once your firm is worth more than{' '}
        {formatMoney(offer.repayFrom)}. You only get this once.
      </p>
      <button
        type="button"
        onClick={() => gameStore.dispatch(takeRescueLoan)}
        className="rounded border border-amber px-4 py-2 text-amber hover:bg-raised"
      >
        Take the loan
      </button>
    </section>
  )
}
