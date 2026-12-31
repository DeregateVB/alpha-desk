import { useState, type ReactNode } from 'react'
import { GEAR_THEMES } from '../data/equipment'
import { downgradeOffice, moveOffice, upgradeOffice } from '../engine/actions'
import {
  getOfficeTabView,
  type BonusRow,
  type EquipmentView,
  type OfficeChoiceView,
  type OfficeDowngradeView,
  type OfficeTabView,
  type OfficeTierView,
  type OfficeUpgradeView,
} from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import { BonusList, DORMANT_HINT } from './BonusList'
import { ConfirmButton } from './ConfirmButton'
import { EquipmentCard } from './EquipmentCard'
import { Explain } from './Explain'
import { Fact } from './Fact'
import { formatBonus, formatMinuteRate, formatMoney, formatPercent, PER } from './format'
import { GearShopping } from './GearShopping'
import { hint } from './hints'
import { Meter } from './Meter'
import { EyesPage } from './EyesPage'
import { RoomsPage } from './RoomsPage'
import { SaveFor } from './SaveFor'
import type { Navigation } from './screens'
import { Section } from './Section'
import { SlotBar } from './SlotBar'
import { Sprite } from './Sprite'
import { TabPages } from './TabPages'
import { TabStrip } from './TabStrip'
import { Term } from './Term'
import { About } from './Box'

interface OfficeTabProps {
  snapshot: GameSnapshot
  navigation: Navigation
}

export function OfficeTab({ snapshot, navigation }: OfficeTabProps) {
  const view = getOfficeTabView(snapshot.state)
  const { seats, slots, upkeep } = view
  return (
    <TabPages
      tabId="office"
      snapshot={snapshot}
      navigation={navigation}
      aside={
        <p className="text-xs text-muted tabular-nums">
          {seats.used} of {seats.total} seats, {slots.used} of {slots.total} gear slots, costs{' '}
          {formatMoney(upkeep.total)} {PER}
        </p>
      }
      pages={{
        office: () => (
          <div className="flex flex-col gap-6">
            <CurrentOffice view={view} />
            {view.choices.length > 0 && <Choices choices={view.choices} />}
            <Offices tiers={view.tiers} />
          </div>
        ),
        rooms: () => <RoomsPage snapshot={snapshot} />,
        gear: () => <Gear view={view} />,
        eyes: () => <EyesPage snapshot={snapshot} />,
        seats: () => (
          <Section title="Who sits together" help="seating">
            <Seating view={view} />
          </Section>
        ),
        costs: () => (
          <div className="grid items-start gap-x-4 gap-y-8 lg:grid-cols-2">
            <Section title="Running costs" help="runningCosts"><CostTable view={view} /></Section>
            <Section title="Bonuses" help="bonuses"><BonusTable rows={view.bonusRows} /></Section>
          </div>
        ),
      }}
    />
  )
}

/** Offices beside the road. Each is better at one thing and worse at another. */
function Choices({ choices }: { choices: readonly OfficeChoiceView[] }) {
  return (
    <Section title="Or something different" help="officeChoices">
      <ul className="grid gap-4 md:grid-cols-2">
        {choices.map(({ tier, price, canMove, blockedReason, toStorage, upkeepPerMinute }) => (
          <li key={tier.id} className="flex flex-col gap-3 rounded border border-line bg-panel p-4 text-sm">
            <div className="flex items-start gap-3">
              <Sprite id={tier.spriteId} size={56} />
              <About name={<h3 className="font-semibold">{tier.name}</h3>}>{tier.description}</About>
            </div>
            <dl className="flex flex-wrap gap-x-6 gap-y-3 tabular-nums">
              <Fact label="Staff seats">{tier.staffSlots}</Fact>
              <Fact label="Gear slots">{tier.equipmentSlots}</Fact>
              <Fact label={`Rent ${PER}`}>{formatMinuteRate(tier.rentPerMinute)}</Fact>
            </dl>
            <BonusList bonuses={tier.bonuses} />
            <p className="text-xs text-muted tabular-nums">
              After the move, running costs are {formatMinuteRate(upkeepPerMinute)} {PER}.
              {toStorage > 0 && ` ${toStorage} of your gear would go to storage.`}
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-3">
              {canMove && (
                <ConfirmButton
                  label={`Move to the ${tier.name} for ${formatMoney(price)}`}
                  onConfirm={() => gameStore.dispatch((s) => moveOffice(s, tier.id))}
                  className="rounded border border-line px-3 py-1.5 text-xs tabular-nums hover:bg-raised"
                >
                  Move for {formatMoney(price)}
                </ConfirmButton>
              )}
              <SaveFor world="firm" kind="office" args={[tier.id]} label={tier.name} />
              {blockedReason && <span className="text-xs text-muted tabular-nums">{formatMoney(price)}. {blockedReason}</span>}
            </div>
          </li>
        ))}
      </ul>
    </Section>
  )
}

/** All of them, folded up, because only a few can be bought now. */
function Offices({ tiers }: { tiers: readonly OfficeTierView[] }) {
  return (
    <details className="rounded border border-line bg-panel text-sm">
      <summary className="cursor-pointer px-4 py-3 font-semibold"><Term id="office">All offices</Term></summary>
      <ol className="divide-y divide-line border-t border-line">
        {tiers.map((tier) => (
          <TierRow key={tier.id} tier={tier} />
        ))}
      </ol>
    </details>
  )
}

const GEAR_VIEWS: readonly { id: string; label: string; shows: (item: EquipmentView) => boolean }[] = [
  { id: 'all', label: 'All', shows: () => true },
  { id: 'installed', label: 'Installed', shows: ({ installed }) => installed },
  { id: 'storage', label: 'In storage', shows: ({ installed, level }) => level > 0 && !installed },
  { id: 'new', label: 'Not owned', shows: ({ level }) => level === 0 },
]

function Gear({ view }: { view: OfficeTabView }) {
  const [viewId, setViewId] = useState('all')
  const [themeId, setThemeId] = useState('all')
  const shows = GEAR_VIEWS.find(({ id }) => id === viewId)?.shows ?? (() => true)
  const ofTheme = view.equipment.filter(({ theme }) => themeId === 'all' || theme === themeId)
  const items = ofTheme.filter(shows)
  return (
    <>
      <Explain id="gear">
        Only installed <Term id="gear">gear</Term> gives bonuses and costs upkeep. Gear in storage is free to keep.
      </Explain>
      {view.shopping && <GearShopping view={view.shopping} />}
      <TabStrip
        label="Gear"
        look="part"
        tabs={GEAR_VIEWS.map(({ id, label, shows: fits }) => ({ id, label: `${label} (${ofTheme.filter(fits).length})` }))}
        open={viewId}
        onOpen={setViewId}
      />
      <TabStrip
        label="What it is for"
        look="part"
        tabs={[{ id: 'all', name: 'Everything' }, ...GEAR_THEMES].map(({ id, name }) => ({ id, label: name }))}
        open={themeId}
        onOpen={setThemeId}
      />
      {items.length === 0 && <p className="mt-4 text-sm text-muted">Nothing here.</p>}
      <ul className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3 wide:grid-cols-4">
        {items.map((item) => (
          <EquipmentCard key={item.id} item={item} />
        ))}
      </ul>
    </>
  )
}

function Seating({ view: { seating, hasOfficeManager } }: { view: OfficeTabView }) {
  if (seating.length === 0) {
    return (
      <p className="max-w-prose text-xs text-muted">
        {hasOfficeManager
          ? 'Your office manager is still looking for people who are good for each other.'
          : 'Nobody decides about it. An office manager brings people together who are good for each other.'}
      </p>
    )
  }
  return (
    <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {seating.map(({ key, names, closeness, effects }) => (
        <li key={key} className="rounded border border-line bg-panel p-4 text-sm">
          <div className="mb-2">{names.join(' and ')}</div>
          <Meter label="Used to each other" share={closeness} tone="up" />
          {effects.map((effect) => (
            <p key={effect} className="mt-1 text-xs text-muted">{effect}</p>
          ))}
        </li>
      ))}
    </ul>
  )
}

function CurrentOffice({ view }: { view: OfficeTabView }) {
  const { current, seats, slots, installed, upgrade, downgrade } = view
  const next = view.tiers.find((tier) => tier.status === 'next')
  const full = seats.used >= seats.total
  return (
    <div className="grid rounded border border-line bg-panel text-sm lg:grid-cols-[3fr_2fr]">
      <div className="flex flex-col gap-4 p-4">
        <div className="flex items-start gap-4">
          <Sprite id={current.spriteId} size={112} />
          <div className="flex min-w-0 flex-col gap-2">
            <About name={<h3 className="text-base font-semibold">{current.name}</h3>}>{current.description}</About>
            <BonusList bonuses={current.bonuses} />
          </div>
        </div>
        <div>
          <Meter
            label="Staff seats"
            share={seats.used / seats.total}
            text={`${seats.used} / ${seats.total}`}
            tone={full ? 'amber' : 'up'}
          />
          {seats.used > seats.total && (
            <p className="mt-1 text-xs text-muted">
              Your team is larger than this office seats. Everyone stays, but you cannot hire until
              there is room.
            </p>
          )}
        </div>
        <div>
          <Meter
            label="Cleanliness" help="cleanliness"
            share={view.cleanliness}
            tone={view.cleanliness < 0.5 ? 'down' : 'up'}
          />
          {view.hasOfficeManager && (
            <p className="mt-1 text-xs text-muted">
              Your office manager employs {view.cleaners} {view.cleaners === 1 ? 'cleaner' : 'cleaners'}.
            </p>
          )}
        </div>
        <SlotBar slots={slots} installed={installed} />
        {downgrade && <Downgrade downgrade={downgrade} />}
      </div>
      <div className="border-t border-line p-4 lg:border-t-0 lg:border-l">
        {upgrade && next ? (
          <Upgrade next={next} upgrade={upgrade} />
        ) : (
          <p className="text-xs text-muted">There is no larger building on this planet. For now.</p>
        )}
      </div>
    </div>
  )
}

function Downgrade({ downgrade }: { downgrade: OfficeDowngradeView }) {
  const { name, refund, canMove, blockedReason, toStorage, upkeepPerMinute } = downgrade
  return (
    <div className="mt-auto flex flex-col items-start gap-2 border-t border-line pt-4">
      <p className="text-xs text-muted tabular-nums">
        Short of money? The {name} lowers running costs to {formatMinuteRate(upkeepPerMinute)} {PER}.
        {toStorage > 0 && ` ${toStorage} of your gear would go to storage.`}
      </p>
      {canMove ? (
        <ConfirmButton
          label={`Move to the ${name} and get ${formatMoney(refund)} back`}
          onConfirm={() => gameStore.dispatch(downgradeOffice)}
          className="rounded border border-line px-3 py-1.5 text-xs tabular-nums hover:bg-raised"
        >
          Move back and get {formatMoney(refund)}
        </ConfirmButton>
      ) : (
        <p className="text-xs">{blockedReason}</p>
      )}
    </div>
  )
}

function Upgrade({ next, upgrade }: { next: OfficeTierView; upgrade: OfficeUpgradeView }) {
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-start gap-3">
        <Sprite id={next.spriteId} size={56} />
        <div>
          <div className="text-xs text-muted">Next office</div>
          <h3 className="font-semibold">{next.name}</h3>
        </div>
      </div>
      <dl className="flex flex-wrap gap-x-6 gap-y-3 tabular-nums">
        <Fact label="Staff seats">{next.staffSlots}</Fact>
        <Fact label="Gear slots">{next.equipmentSlots}</Fact>
        <Fact label={`Rent ${PER}`}>{formatMinuteRate(next.rentPerMinute)}</Fact>
      </dl>
      {next.plan && (
        <p className="text-xs">
          You plan its <Term id="rooms">rooms</Term>: {next.plan.rooms.length} places for trading floors, quiet offices, a lounge and more.
        </p>
      )}
      <BonusList bonuses={next.bonuses} />
      <p className="text-xs text-muted tabular-nums">
        After the move, running costs are {formatMinuteRate(upgrade.upkeepPerMinute)} {PER}. Dividends
        cover{' '}
        <span className={upgrade.overheadCoverage < 1 ? 'text-down' : 'text-up'}>
          {formatPercent(upgrade.overheadCoverage, 0)}
        </span>{' '}
        of that. Moving back later returns only part of the price.
      </p>
      <div className="mt-auto flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!upgrade.canUpgrade}
          onClick={() => gameStore.dispatch(upgradeOffice)}
          className="rounded border border-amber px-4 py-2 text-sm text-amber tabular-nums hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent"
        >
          Upgrade for {formatMoney(upgrade.cost)}
        </button>
        <SaveFor world="firm" kind="office" args={[next.id]} label={next.name} />
        <span className="text-xs text-muted">{upgrade.blockedReason}</span>
      </div>
    </div>
  )
}

function CostTable({ view }: { view: OfficeTabView }) {
  const { upkeep } = view
  const coverageTone = view.overheadCoverage < 1 ? 'text-down' : 'text-up'
  return (
    <Panel>
      <table className="w-full text-xs tabular-nums">
        <thead className="text-muted">
          <tr>
            <th scope="col" className="py-1.5 text-left font-normal">Cost</th>
            <th scope="col" className="py-1.5 text-right font-normal">Per minute</th>
          </tr>
        </thead>
        <tbody>
          <CostRow label="Salaries" value={formatMoney(upkeep.salaries)} />
          <CostRow label="Rent" value={formatMoney(upkeep.rent)} />
          <CostRow label="Gear upkeep" value={formatMoney(upkeep.equipment)} />
          <CostRow label="Cleaners" value={formatMoney(upkeep.cleaning)} />
          <CostRow label="Pictures from above" value={formatMoney(upkeep.pictures)} />
          <CostRow label="Total" value={formatMoney(upkeep.total)} strong />
          <CostRow label="Dividends" value={formatMinuteRate(view.dividendsPerMinute)} />
          {view.cashLasts && <CostRow label="Cash pays the rest for" value={view.cashLasts} />}
          <CostRow
            label="Overhead coverage"
            value={
              <span className={coverageTone}>{formatPercent(view.overheadCoverage, 0)}</span>
            }
            strong
          />
        </tbody>
      </table>
    </Panel>
  )
}

function CostRow({ label, value, strong = false }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <tr className={`border-t border-line ${strong ? 'font-semibold' : ''}`}>
      <th scope="row" className={`py-1.5 text-left ${strong ? '' : 'font-normal'}`}>{label}</th>
      <td className="py-1.5 text-right">{value}</td>
    </tr>
  )
}

function BonusTable({ rows }: { rows: readonly BonusRow[] }) {
  return (
    <Panel>
      <table className="w-full text-xs tabular-nums">
        <thead className="text-muted">
          <tr>
            <th scope="col" className="py-1.5 text-left font-normal">Bonus</th>
            {['Office', 'Gear', 'Staff', 'Total'].map((label) => (
              <th key={label} scope="col" className="py-1.5 pl-2 text-right font-normal">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.label}
              {...hint(row.dormant ? DORMANT_HINT : undefined)}
              className={`border-t border-line ${row.dormant ? 'text-muted' : ''}`}
            >
              <th scope="row" className="py-1.5 text-left font-normal">
                {row.label}
                {row.dormant && ' (later)'}
              </th>
              <td className="py-1.5 pl-2 text-right">{formatBonus(row.office)}</td>
              <td className="py-1.5 pl-2 text-right">{formatBonus(row.equipment)}</td>
              <td className="py-1.5 pl-2 text-right">{formatBonus(row.staff)}</td>
              <td className="py-1.5 pl-2 text-right font-semibold">{formatBonus(row.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-line py-1.5 text-xs text-muted">
        Bonuses add up. The more a cost is cut already, the less another cut brings.
      </p>
    </Panel>
  )
}

function Panel({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto rounded border border-line bg-panel px-4 py-2">{children}</div>
}

const TIER_STATUS: Readonly<Record<OfficeTierView['status'], string>> = {
  past: 'Smaller',
  current: 'You are here',
  next: 'Next',
  choice: 'Possible now',
  later: '',
}

function TierRow({ tier }: { tier: OfficeTierView }) {
  return (
    <li
      aria-current={tier.status === 'current' ? 'true' : undefined}
      className="flex items-start gap-4 p-3 text-sm"
    >
      <Sprite id={tier.spriteId} size={48} />
      <div className="flex min-w-0 grow flex-col gap-1">
        <div className="font-semibold">{tier.name}</div>
        <div className="text-xs text-muted tabular-nums">
          {tier.staffSlots} seats, {tier.equipmentSlots} gear slots, rent{' '}
          {formatMinuteRate(tier.rentPerMinute)} {PER}
        </div>
        <BonusList bonuses={tier.bonuses} />
      </div>
      <div className="shrink-0 text-right text-xs text-muted tabular-nums">
        <div>{tier.cost > 0 ? formatMoney(tier.cost) : 'Free'}</div>
        <div className={tier.status === 'current' ? 'text-amber' : ''}>{TIER_STATUS[tier.status]}</div>
      </div>
    </li>
  )
}
