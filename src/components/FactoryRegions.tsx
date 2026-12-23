import { useState } from 'react'
import { applyForPermit } from '../engine/actions'
import type { RegionView } from '../engine/regionView'
import { gameStore } from '../engine/store'
import { BonusList } from './BonusList'
import { Seat } from './FactoryPeople'
import { formatArea, formatDays, formatRate, formatWholeMoney, PER } from './format'

const TAB =
  'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised aria-pressed:border-amber aria-pressed:text-amber'
const MAIN_BUTTON =
  'rounded border border-amber px-3 py-1.5 text-xs text-amber tabular-nums hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'

/** Where to build next, and who leads the plants there. */
export function FactoryRegions({ regions }: { regions: RegionView[] }) {
  const [chosenId, setChosenId] = useState<string | null>(null)
  const chosen = regions.find(({ id }) => id === chosenId) ?? regions[0]
  if (!chosen) return null
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {regions.map(({ id, name, plantCount, leaderSeat }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === chosen.id}
            onClick={() => setChosenId(id)}
            className={TAB}
          >
            {name}
            {plantCount > 0 && <span className="text-muted"> · {plantCount} {plantCount === 1 ? 'plant' : 'plants'}</span>}
            {leaderSeat && !leaderSeat.person && <span className="text-amber"> · no leader</span>}
          </button>
        ))}
      </div>
      <Region region={chosen} />
    </div>
  )
}

function Region({ region }: { region: RegionView }) {
  const { name, description, isHome, bonuses, permits, leaderSeat, hired } = region
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-3 rounded border border-line bg-panel p-4 text-xs">
        <h3 className="text-sm font-semibold">{name}</h3>
        <p className="max-w-prose text-muted">{description}</p>
        {bonuses.length > 0 && <BonusList bonuses={bonuses} />}
        <Permits regionId={region.id} permits={permits} />
      </div>
      {leaderSeat ? (
        <ul className="flex min-w-0 flex-col gap-4">
          <Seat key={leaderSeat.slot} seat={leaderSeat} />
          {hired.length > 0 && (
            <li className="rounded border border-line bg-panel p-4 text-xs">
              <h4 className="mb-1 font-semibold">Hired lately</h4>
              <ul className="text-muted">
                {hired.map(({ key, text }) => <li key={key}>{text}</li>)}
              </ul>
            </li>
          )}
        </ul>
      ) : (
        <p className="max-w-prose rounded border border-line bg-panel p-4 text-xs text-muted">
          {isHome
            ? 'You run this region yourself, and your main plant stands here. You pick every manager.'
            : 'Build a plant here, then pick a leader for the region. The leader hires the teams of all plants here, so you do not have to.'}
        </p>
      )}
    </div>
  )
}

function Permits({ regionId, permits }: { regionId: string; permits: RegionView['permits'] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="text-muted">
          <tr>
            {['New site', 'Room for', 'Permit', 'Then to build', `Upkeep ${PER}`, ''].map((label) => (
              <th key={label} scope="col" className="py-1.5 pr-3 text-left font-normal">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {permits.map(({ tier, days, cost, upkeepAnnual, slots, canApply }) => (
            <tr key={tier.id} className="border-t border-line">
              <th scope="row" className="py-2 pr-3 text-left">
                {tier.name}
                <div className="font-normal text-muted">{formatArea(tier.area)}</div>
              </th>
              <td className="py-2 pr-3">{slots > 0 ? `${slots} ${slots === 1 ? 'line' : 'lines'}` : 'Too small'}</td>
              <td className="py-2 pr-3">{formatDays(days)}</td>
              <td className="py-2 pr-3">{formatWholeMoney(cost)}</td>
              <td className="py-2 pr-3">{formatRate(upkeepAnnual)}</td>
              <td className="py-2 text-right">
                <button
                  type="button"
                  aria-label={`Apply for a ${tier.name.toLowerCase()}`}
                  disabled={!canApply}
                  onClick={() => gameStore.dispatch((s) => applyForPermit(s, tier.id, regionId))}
                  className={`${MAIN_BUTTON} whitespace-nowrap`}
                >
                  Apply for {formatWholeMoney(tier.permitFee)}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
