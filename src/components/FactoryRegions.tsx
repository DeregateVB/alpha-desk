import { SaveFor } from './SaveFor'
import { useState } from 'react'
import { applyForPermit, setLeaderSpending, setLeaderWish } from '../engine/actions'
import type { ConstructionView } from '../engine/factoryView'
import type { MindView, RegionView } from '../engine/regionView'
import { gameStore } from '../engine/store'
import { BonusList } from './BonusList'
import { Seat } from './FactoryPeople'
import { formatArea, formatDays, formatPercent, formatRate, formatWholeMoney, PER } from './format'
import { Meter } from './Meter'
import { TabStrip } from './TabStrip'
import { Term } from './Term'

const TAB =
  'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised aria-pressed:border-amber aria-pressed:text-amber'
const MAIN_BUTTON =
  'rounded border border-amber px-3 py-1.5 text-xs text-amber tabular-nums hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'

/** Where to build next, and who leads the plants there. */
export function FactoryRegions({ regions, construction }: { regions: RegionView[]; construction: ConstructionView }) {
  const [chosenId, setChosenId] = useState<string | null>(null)
  const chosen = regions.find(({ id }) => id === chosenId) ?? regions[0]
  if (!chosen) return null
  return (
    <div className="flex flex-col gap-4">
      <TabStrip
        label="Regions"
        look="part"
        tabs={regions.map(({ id, name, plantCount, leaderSeat }) => ({
          id,
          label: plantCount > 0 ? `${name}, ${plantCount} ${plantCount === 1 ? 'plant' : 'plants'}` : name,
          waiting: leaderSeat && !leaderSeat.person ? 1 : 0,
          note: 'The plants here have no leader',
        }))}
        open={chosen.id}
        onOpen={setChosenId}
      />
      <Region region={chosen} />
      <Materials construction={construction} />
    </div>
  )
}

/** Why a new site costs what it costs today. */
function Materials({ construction: { priceChange, materials } }: { construction: ConstructionView }) {
  if (materials.length === 0) return null
  const isUsual = Math.abs(priceChange) < 0.005
  return (
    <div className="flex flex-col gap-2 rounded border border-line bg-panel p-4 text-xs">
      <h3 className="text-sm font-semibold"><Term id="buildingMaterials">Building materials</Term></h3>
      <p className="max-w-prose text-muted">
        {isUsual
          ? 'Building costs as much as usual now.'
          : `Building costs ${formatPercent(Math.abs(priceChange), 0)} ${priceChange > 0 ? 'more' : 'less'} than usual now.`}{' '}
        Scarce materials arrive later. What you or a subsidiary make is cheaper and always there.
      </p>
      <ul className="flex flex-wrap gap-x-6 gap-y-1 tabular-nums">
        {materials.map(({ name, priceChange: change, isScarce, isOwn }) => (
          <li key={name}>
            {name} <span className={change > 0 ? 'text-down' : 'text-up'}>{`${change < 0 ? '−' : '+'}${formatPercent(Math.abs(change), 0)}`}</span>
            {isScarce && <span className="text-amber"> scarce</span>}
            {isOwn && <span className="text-muted"> your own</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Region({ region }: { region: RegionView }) {
  const { name, description, isHome, bonuses, permits, leaderSeat, mind, managerSpending, decided } = region
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-3 rounded border border-line bg-panel p-4 text-xs">
        <h3 className="text-sm font-semibold">{name}</h3>
        <p className="max-w-prose text-muted">{description}</p>
        {bonuses.length > 0 && <BonusList bonuses={bonuses} />}
        <Permits regionId={region.id} permits={permits} guidance={region.guidance} />
      </div>
      {leaderSeat ? (
        <div className="flex min-w-0 flex-col gap-4">
          <Seat key={leaderSeat.slot} seat={leaderSeat} />
          {mind && <Wishes regionId={region.id} mind={mind} />}
          {decided.length > 0 && <Decided decided={decided} />}
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-4 text-xs">
          <div className="flex flex-col gap-3 rounded border border-line bg-panel p-4">
            <p className="max-w-prose text-muted">
              {isHome
                ? 'You run this region yourself, and your main plant stands here. You pick every manager.'
                : 'Build a plant here, then pick a leader for the region. The leader hires the teams and orders lines and buildings for all plants here, so you do not have to.'}
            </p>
            {managerSpending && (
              <>
                <p className="max-w-prose">
                  {managerSpending.managerName} can order lines and buildings here for you. A better manager chooses better.
                </p>
                <Spending regionId={region.id} value={managerSpending.value} options={managerSpending.options} />
              </>
            )}
          </div>
          {decided.length > 0 && <Decided decided={decided} />}
        </div>
      )}
    </div>
  )
}

/** The player asks, and the leader listens as far as they trust the player. */
function Wishes({ regionId, mind }: { regionId: string; mind: MindView }) {
  const { character, wishId, wishes, trust, deserved, reasons, spending, spendingOptions } = mind
  const current = wishes.find(({ id }) => id === wishId)
  const trend = Math.abs(deserved - trust) < 0.02 ? '' : deserved > trust ? ', rising' : ', falling'
  return (
    <div className="flex flex-col gap-3 rounded border border-line bg-panel p-4 text-xs">
      <h4 className="text-sm font-semibold"><Term id="wishes">What you ask for</Term></h4>
      {character && <p className="text-muted">{character}.</p>}
      <div className="flex flex-wrap gap-2">
        {[{ id: null, name: 'Decide yourself' }, ...wishes].map(({ id, name }) => (
          <button
            key={name}
            type="button"
            aria-pressed={id === wishId}
            onClick={() => gameStore.dispatch((s) => setLeaderWish(s, regionId, id))}
            className={TAB}
          >
            {name}
          </button>
        ))}
      </div>
      <p className="text-muted">
        {current?.description ?? 'A free hand builds trust.'} Each new wish costs a little trust.
      </p>
      <Meter label="Trusts you" help="wishes" share={trust} text={`${formatPercent(trust, 0)}${trend}`} tone="up" />
      {reasons.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {reasons.map(({ label, change }) => (
            <li key={label} className={change > 0 ? 'text-up' : 'text-down'}>{label}</li>
          ))}
        </ul>
      )}
      <Spending regionId={regionId} value={spending} options={spendingOptions} />
    </div>
  )
}

/** How much of the cash someone may use for lines and buildings without asking. */
function Spending({ regionId, value, options }: { regionId: string; value: number; options: readonly number[] }) {
  return (
    <label className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
      Most of the free cash they may spend on lines or buildings at once
      <select
        value={value}
        onChange={(event) => {
          const share = Number(event.target.value)
          gameStore.dispatch((s) => setLeaderSpending(s, regionId, share))
        }}
        className="rounded border border-line bg-raised px-2 py-1.5"
      >
        {options.map((share) => (
          <option key={share} value={share}>{share === 0 ? 'Nothing' : formatPercent(share, 0)}</option>
        ))}
      </select>
    </label>
  )
}

const Decided = ({ decided }: Pick<RegionView, 'decided'>) => (
  <div className="rounded border border-line bg-panel p-4 text-xs">
    <h4 className="mb-1 font-semibold">Decided lately</h4>
    <ul className="flex flex-col gap-1 text-muted">
      {decided.map(({ key, text }) => <li key={key}>{text}</li>)}
    </ul>
  </div>
)

function Permits({ regionId, permits, guidance }: { regionId: string } & Pick<RegionView, 'permits' | 'guidance'>) {
  return (
    <div className="overflow-x-auto">
      {guidance < 1 && (
        <p className="mb-1 text-amber">
          <Term id="handledLines">Nobody has enough time</Term> for one more plant here. It would run {Math.round(guidance * 100)}% of the lines that its manager could.
        </p>
      )}
      <table className="w-full tabular-nums">
        <thead className="text-muted">
          <tr>
            {['New site', 'Room for', 'Permit', 'Smallest start', 'All at once', `Upkeep ${PER}`, ''].map((label) => (
              <th key={label} scope="col" className="py-1.5 pr-3 text-left font-normal">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {permits.map(({ tier, days, first, full, slots, canApply }) => (
            <tr key={tier.id} className="border-t border-line">
              <th scope="row" className="py-2 pr-3 text-left">
                {tier.name}
                <div className="font-normal text-muted">up to {formatArea(tier.area)}</div>
              </th>
              <td className="py-2 pr-3">{slots > 0 ? `${slots} ${slots === 1 ? 'line' : 'lines'}` : 'Too small'}</td>
              <td className="py-2 pr-3">{formatDays(days)}</td>
              <td className="py-2 pr-3">
                {formatWholeMoney(first.cost)}
                <div className="text-muted">{formatArea(first.area)} in {formatDays(first.days)}</div>
              </td>
              <td className="py-2 pr-3">
                {formatWholeMoney(full.cost)}
                <div className="text-muted">in {formatDays(full.days)}</div>
              </td>
              <td className="py-2 pr-3">
                {formatRate(first.upkeepAnnual)}
                {full.upkeepAnnual > first.upkeepAnnual && (
                  <div className="text-muted">to {formatRate(full.upkeepAnnual)}</div>
                )}
              </td>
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
                <SaveFor world="company" kind="permit" args={[tier.id, regionId]} label={`a ${tier.name.toLowerCase()}`} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
