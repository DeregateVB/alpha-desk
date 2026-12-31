import { refreshRecruits, scoutRecruits } from '../engine/actions'
import { gameStore } from '../engine/store'
import type { HiringBoardView } from '../engine/views/hiringBoard'
import type { StaffRole } from '../types/game'
import { ConfirmButton } from './ConfirmButton'
import { Explain } from './Explain'
import { Fact } from './Fact'
import { formatDays, formatMoney, formatPercent } from './format'

/** When new people come, and what the player can do to get other ones. */
export function HiringBoard({ view }: { view: HiringBoardView }) {
  const { taken, places, nextInDays, growth, openDay, ad, pins, scout } = view
  return (
    <section aria-label="New people" className="rounded border border-line bg-panel p-4 text-sm">
      <Explain id="hiringPool">
        New people come by on their own. The better the name of your firm, the more of them come, and the more they
        can do already.
      </Explain>
      <dl className="flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
        <Fact label="Recruits now">{taken} of {places}</Fact>
        <Fact label="Next one">{nextInDays === null ? 'When a place is free' : `In ${formatDays(nextInDays)}`}</Fact>
        <Fact label="Open day">{openDay ? `In ${formatDays(openDay.inDays)}, ${openDay.guests} ${openDay.guests === 1 ? 'guest' : 'guests'}` : 'Once people know your firm'}</Fact>
        <Fact label="Name of your firm">{formatPercent(growth, 0)}</Fact>
        <Fact label="Pinned">{pins.used} of {pins.all}</Fact>
      </dl>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line pt-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {ad.problem === null ? (
            <ConfirmButton
              label={`Run an ad for ${formatMoney(ad.price)}. Everybody goes who is neither pinned nor waits for you`}
              onConfirm={() => gameStore.dispatch(refreshRecruits)}
              className="rounded border border-line px-3 py-1.5 tabular-nums hover:bg-raised"
            >
              Run an ad for new people, {formatMoney(ad.price)}
            </ConfirmButton>
          ) : (
            <span className="text-muted tabular-nums">
              Ad for new people, {formatMoney(ad.price)}. {ad.waitDays > 0 ? `The next one can run in ${formatDays(ad.waitDays)}.` : `${ad.problem}.`.replace('..', '.')}
            </span>
          )}
        </div>
        {scout ? (
          <label className="flex flex-wrap items-center gap-2">
            {scout.manager} looks first for
            <select
              value={scout.role ?? ''}
              onChange={(event) => {
                const role = event.target.value as StaffRole | ''
                gameStore.dispatch((s) => scoutRecruits(s, role === '' ? null : role))
              }}
              className="rounded border border-line bg-raised px-2 py-1.5"
            >
              <option value="">Whoever is good</option>
              {scout.options.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        ) : (
          <span className="text-muted">An HR manager can look for one job first, and lets you pin more people.</span>
        )}
      </div>
    </section>
  )
}
