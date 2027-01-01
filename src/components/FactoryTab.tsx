import { useState } from 'react'
import {
  buyLines,
  buySiteUpgrade,
  closeOwnCompany,
  listOwnCompany,
  buildSections,
  removeSiteUpgrade,
  repayLoan,
  foundLogisticsFirm,
  setFleetLimit,
} from '../engine/actions'
import {
  getFactoryView,
  type ConditionsView,
  type FactoryView,
  type FreightView,
  type SectionOffer,
  type SiteUpgradeView,
  type SiteView,
  type StockView,
} from '../engine/factoryView'
import { getStartupView } from '../engine/startupView'
import { gameStore, type GameSnapshot } from '../engine/store'
import { BigOrders } from './BigOrders'
import { BrandCard } from './BrandCard'
import { ConfirmButton } from './ConfirmButton'
import { Explain } from './Explain'
import { Fact } from './Fact'
import { FactoryRegions } from './FactoryRegions'
import {
  formatArea,
  formatDays,
  formatMoney,
  formatPercent,
  formatRate,
  formatShareRate,
  formatSigned,
  formatWholeMoney,
  formatYears,
  PER,
  PER_LONG,
} from './format'
import { topicHint } from './hints'
import { ListDetail } from './ListDetail'
import { Meter } from './Meter'
import { Products, SiteProduct } from './Products'
import { Founding } from './Founding'
import { Row } from './Row'
import { SaveFor } from './SaveFor'
import type { Navigation } from './screens'
import { Startup } from './Startup'
import { Section } from './Section'
import { TabPages } from './TabPages'
import { Term } from './Term'

const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs tabular-nums hover:bg-raised'
const MAIN_BUTTON =
  'rounded border border-amber px-3 py-1.5 text-xs text-amber tabular-nums hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'

const LINE_QUANTITIES = [1, 10, 'max'] as const

interface FactoryTabProps {
  snapshot: GameSnapshot
  navigation: Navigation
}

/** The player's own company, or the choice of what to found. */
export function FactoryTab({ snapshot, navigation }: FactoryTabProps) {
  const { state, error } = snapshot
  const view = getFactoryView(state)
  if (view) return <Company view={view} snapshot={snapshot} navigation={navigation} />
  const startup = getStartupView(state)
  return (
    <div className="flex flex-col gap-8">
      {startup ? <Startup view={startup} error={error} /> : <Founding state={state} error={error} />}
    </div>
  )
}

// Running ---------------------------------------------------------------------

function Company({ view, snapshot, navigation }: FactoryTabProps & { view: FactoryView }) {
  const { openCompany, pickedId, pick } = navigation
  return (
    <TabPages
      tabId="factory"
      snapshot={snapshot}
      navigation={navigation}
      aside={<p className="text-xs text-amber">{view.advice}</p>}
      pages={{
        sites: () => <Sites view={view} pickedId={pickedId} onPick={pick} />,
        regions: () => <FactoryRegions regions={view.regions} construction={view.construction} />,
        sales: () => (
          <div className="flex flex-col gap-6">
            <Section title={view.brand.kind === 'brand' ? 'Brand' : 'Reputation'} help="brand">
              <BrandCard brand={view.brand} />
            </Section>
            {view.bigOrders && (
              <Section title="Big orders" help="bigOrders">
                <BigOrders orders={view.bigOrders} />
              </Section>
            )}
            {view.branches.length > 0 && (
              <Section title="Products" help="products">
                <Products branches={view.branches} onOpenCompany={openCompany} />
              </Section>
            )}
          </div>
        ),
        work: () => (
          <div className="flex flex-col gap-6">
            <Section title="Working conditions" help="mood">
              <Conditions conditions={view.conditions} />
            </Section>
            <Section title="Shipping" help="shipping">
              <Freight freight={view.freight} />
            </Section>
          </div>
        ),
        money: () => (
          <div className="flex flex-col gap-6">
            <Section title={`${view.name}, ${view.industry.name.toLowerCase()}`}>
              <Money view={view} />
            </Section>
            <Section title="Stock market" help="goingPublic">
              <Stock stock={view.stock} onOpenCompany={openCompany} />
            </Section>
            <Close view={view} />
          </div>
        ),
      }}
    />
  )
}

function Close({ view }: { view: FactoryView }) {
  return (
    <div>
      <ConfirmButton
        label={`Close ${view.name}`}
        onConfirm={() => gameStore.dispatch(closeOwnCompany)}
        className={BUTTON}
      >
        Close the company
      </ConfirmButton>
      <p className="mt-2 text-xs text-muted">
        Everything it owns goes to the bank.
        {view.stock.isListed && ' Its shares are worth nothing then, also yours.'} You can found another one after that.
      </p>
    </div>
  )
}

function Money({ view }: { view: FactoryView }) {
  const profit = formatSigned(view.profitAnnual, formatRate)
  return (
    <div className="grid rounded border border-line bg-panel text-sm lg:grid-cols-[3fr_2fr]">
      <div className="flex flex-col gap-4 p-4">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 tabular-nums sm:grid-cols-3">
          <Fact label="Company cash">{formatWholeMoney(view.cash)}</Fact>
          <Fact label={`Orders ${PER}`} help="orders">{formatRate(view.ordersAnnual)}</Fact>
          <Fact label={`Sales ${PER}`}>{formatRate(view.revenueAnnual)}</Fact>
          <Fact label={`Profit ${PER}`}>
            <span className={profit.className}>{profit.text}</span>
          </Fact>
          {view.groupIncome !== null && (
            <Fact label={`From subsidiaries ${PER}`} help="subsidiaries">{formatRate(view.groupIncome)}</Fact>
          )}
          <Fact label={`Price of ${view.productName.toLowerCase()}`}>
            {formatPercent(view.productPrice, 0)} of normal
          </Fact>
          <Fact label="Pace of the lines" help="pace">{formatPercent(view.pace, 0)}</Fact>
        </dl>
        {view.inputNotes.map((note) => (
          <p key={note} className="text-xs text-muted tabular-nums"><Term id="commodities">Raw materials</Term>: {note}</p>
        ))}
        <div className="flex flex-col gap-1.5">
          <Meter label="Orders filled" share={view.delivered} tone={view.delivered < 1 ? 'amber' : 'up'} />
          <Meter
            label="Lines"
            share={view.linesShare}
            text={String(view.lineCount)}
            tone={view.linesShare < 1 ? 'amber' : 'up'}
          />
          <Meter
            label="Workers"
            share={view.workers.needed > 0 ? view.workers.count / view.workers.needed : 1}
            text={String(view.workers.count)}
            tone={view.workers.count < view.workers.needed ? 'amber' : 'up'}
          />
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t border-line p-4 lg:border-t-0 lg:border-l">
        <dl className="tabular-nums">
          <Fact label="Owed to the bank" help="loan">{formatWholeMoney(view.loan)}</Fact>
        </dl>
        {view.loan > 0 && (
          <div className="flex flex-wrap gap-2">
            {[0.25, 1].map((share) => (
              <button
                key={share}
                type="button"
                disabled={view.repayable <= 0}
                onClick={() => gameStore.dispatch((s) => repayLoan(s, view.repayable * share))}
                className={MAIN_BUTTON}
              >
                Pay back {formatWholeMoney(view.repayable * share)}
              </button>
            ))}
          </div>
        )}
        <table className="w-full text-xs tabular-nums">
          <thead className="text-muted">
            <tr>
              <th scope="col" className="py-1.5 text-left font-normal">Fixed costs</th>
              <th scope="col" className="py-1.5 text-right font-normal">{PER}</th>
            </tr>
          </thead>
          <tbody>
            {view.costs.map(({ label, annual }) => (
              <tr key={label} className="border-t border-line">
                <th scope="row" className="py-1.5 text-left font-normal">{label}</th>
                <td className="py-1.5 text-right">{formatRate(annual)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

interface SitesProps {
  view: FactoryView
  pickedId: string | null
  onPick: (id: string | null) => void
}

function Sites({ view: { sites }, pickedId, onPick }: SitesProps) {
  if (sites.length === 0) {
    return <p className="text-sm text-muted">You have no site yet. Apply for a permit under “Regions & new sites”.</p>
  }
  return (
    <ListDetail
      label="Your sites"
      back="Sites"
      items={sites.map((site) => ({ id: String(site.id), site }))}
      openId={pickedId}
      onOpen={onPick}
      row={({ site }) => <SiteRow site={site} />}
      detail={({ site }) => <SiteCard key={site.id} site={site} />}
    />
  )
}

/** One line about a site, for the list. */
function SiteRow({ site }: { site: SiteView }) {
  const { name, regionName, status, lines, building, slots, product, daysLeft, work } = site
  const next = status === 'applied' ? daysLeft : (site.nextLineDays ?? work?.nextDays ?? null)
  return (
    <Row
      title={name}
      value={status === 'open' ? `${lines + building} / ${slots}` : SITE_STATUS[status]}
      note={`${product.name}, ${regionName}`}
      end={next !== null && formatDays(next)}
    />
  )
}

const SITE_STATUS: Record<SiteView['status'], string> = {
  applied: 'Permit applied',
  permitted: 'Ready to build',
  building: 'Being built',
  open: 'Open',
}

/** What a site makes and its upgrades on one side, and what can be built next on the other. */
function SiteCard({ site }: { site: SiteView }) {
  const { line } = site.product
  return (
    <article aria-label={site.name} className="@container rounded border border-line bg-panel p-4 text-sm">
      <div className="grid items-start gap-x-8 gap-y-4 @3xl:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div>
            <h3 className="font-semibold">{site.name}</h3>
            <div className="text-xs text-muted">{site.siteName}, {formatArea(site.builtArea)} of {formatArea(site.area)}, {site.regionName}</div>
          </div>
          <SiteProduct site={site} />
          {site.status === 'applied' && (
            <p className="text-xs">Permit arrives in {formatDays(site.daysLeft)}.</p>
          )}
          {site.status === 'open' && (
            <>
              <Meter
                label="Lines"
                share={(site.lines + site.building) / site.slots}
                text={`${site.lines + site.building} / ${site.slots}`}
              />
              {site.handled !== null && (
                <p className={`text-xs ${site.lines + site.building > site.handled ? 'text-amber' : 'text-muted'}`}>
                  <Term id="handledLines">Runs well</Term> with up to {Math.floor(site.handled)} {Math.floor(site.handled) === 1 ? 'line' : 'lines'}
                  {site.lines + site.building > site.handled && '. With more, everyone here gets less done'}.
                </p>
              )}
              <p className="min-h-4 text-xs text-muted">
                {site.nextLineDays !== null &&
                  `${site.building} being built, the next is ready in ${formatDays(site.nextLineDays)}.`}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs tabular-nums">
                  <Term id="regionRoom">{line.name}</Term>, {formatWholeMoney(site.lineCost)}
                </span>
                {LINE_QUANTITIES.map((quantity) => (
                  <button
                    key={quantity}
                    type="button"
                    aria-label={`Buy ${quantity} for ${site.name}`}
                    disabled={site.maxBuy < (quantity === 'max' ? 1 : quantity)}
                    onClick={() => gameStore.dispatch((s) => buyLines(s, site.id, quantity))}
                    className={MAIN_BUTTON}
                  >
                    {quantity === 'max' ? `Max (${site.maxBuy})` : `Buy ${quantity}`}
                  </button>
                ))}
                <SaveFor world="company" kind="lines" args={[site.id, 1]} label={`a line in ${site.name}`} />
              </div>
            </>
          )}
          {site.work && (
            <p className="text-xs">
              Building {formatArea(site.work.area)}. The next part opens in {formatDays(site.work.nextDays)}
              {site.work.allDays > site.work.nextDays && `, all of it in ${formatDays(site.work.allDays)}`}.
            </p>
          )}
          {site.offers.length > 0 && <Extension site={site} offers={site.offers} />}
        </div>
        {site.upgrades.length > 0 && (
          <div className="text-xs">
            <h4 className="mb-2 font-semibold">
              <Term id="siteUpgrades">Upgrades</Term>{' '}
              <span className="font-normal text-muted">
                {site.upgrades.filter(({ isOwned }) => isOwned).length} of {site.upgrades.length}
              </span>
            </h4>
            <ul className="flex flex-col">
              {site.upgrades.map((entry) => (
                <Upgrade key={entry.upgrade.id} siteId={site.id} entry={entry} />
              ))}
            </ul>
          </div>
        )}
      </div>
    </article>
  )
}

/** Picks how much to build next, and shows what that costs and what it could bring. */
function Extension({ site, offers }: { site: SiteView; offers: SectionOffer[] }) {
  const [picked, setPicked] = useState(1)
  const [crews, setCrews] = useState(1)
  const isFirst = site.builtArea === 0 && !site.work
  // What was picked may be more than what is left.
  const offer = offers.findLast(({ count }) => count <= picked) ?? offers[0]
  const way = offer?.ways.find((option) => option.crews === crews) ?? offer?.ways[0]
  if (!offer || !way) return null
  const { count, area, ways, upkeepAnnual, lines, linesCost, profitAnnual } = offer
  const { cost, days, canPay } = way
  const figures = (
    <dl className="grid grid-cols-2 gap-3">
      <Fact label="Ready in">{formatDays(days)}</Fact>
      <Fact label={`Upkeep ${PER}`}>{formatRate(upkeepAnnual)}</Fact>
      <Fact label="Room for">{lines} {lines === 1 ? 'line' : 'lines'}</Fact>
      <Fact label="These lines cost">{formatWholeMoney(linesCost)}</Fact>
      <Fact label={`Profit ${PER} if they are busy`} help="extension">{formatRate(profitAnnual)}</Fact>
      <Fact label="Then pays for itself in">
        {profitAnnual > 0 ? formatYears((cost + linesCost) / profitAnnual) : 'Never'}
      </Fact>
    </dl>
  )
  const content = (
    <div className="flex flex-col items-start gap-3 text-xs">
      <div role="group" aria-label={`How much to build for ${site.name}`} className="flex flex-wrap gap-2">
        {offers.map((option) => (
          <button
            key={option.count}
            type="button"
            aria-pressed={option.count === count}
            onClick={() => setPicked(option.count)}
            className={`${BUTTON} ${option.count === count ? 'bg-raised text-amber' : ''}`}
          >
            {formatArea(option.area)}
          </button>
        ))}
      </div>
      {ways.length > 1 && (
        <div role="group" aria-label={`Crews for ${site.name}`} className="flex flex-wrap gap-2">
          {ways.map((option) => (
            <button
              key={option.crews}
              type="button"
              {...topicHint('crews')}
              aria-pressed={option === way}
              onClick={() => setCrews(option.crews)}
              className={`${BUTTON} ${option === way ? 'bg-raised text-amber' : ''}`}
            >
              {option.crews} {option.crews === 1 ? 'crew' : 'crews'}, {formatWholeMoney(option.cost)}
            </button>
          ))}
        </div>
      )}
      {figures}
      <p className="text-muted">
        {site.linesWanted > 0
          ? `Customers wait for ${site.linesWanted} more ${site.linesWanted === 1 ? 'line' : 'lines'} now.`
          : 'Nobody waits for more lines now. New ones have to win customers first.'}
      </p>
      <button
        type="button"
        disabled={!canPay}
        onClick={() => gameStore.dispatch((s) => buildSections(s, site.id, count, way.crews))}
        className={MAIN_BUTTON}
      >
        Build {formatArea(area)} for {formatWholeMoney(cost)}
      </button>
      <SaveFor
        world="company"
        kind="sections"
        args={[site.id, count, way.crews]}
        label={`${formatArea(area)} more for ${site.name}`}
      />
      <SaveFor
        world="company"
        kind="lines"
        args={[site.id, lines]}
        label="the lines for it"
        texts={['Save for its lines', 'Its lines are on your savings list']}
      />
    </div>
  )
  if (isFirst) return content
  return (
    <details className="text-xs">
      <summary className="cursor-pointer">
        Build more <span className="text-muted">up to {formatArea(site.area)}</span>
      </summary>
      <div className="mt-3">{content}</div>
    </details>
  )
}

function Upgrade({ siteId, entry }: { siteId: number; entry: SiteUpgradeView }) {
  const { upgrade, cost, upkeepAnnual, lines, isOwned, problem } = entry
  const { id, name, description } = upgrade
  const count = `${Math.abs(lines)} ${Math.abs(lines) === 1 ? 'line' : 'lines'}`
  return (
    <li className="border-t border-line">
      <details>
        <summary className="cursor-pointer py-2">
          <span className={isOwned ? 'text-amber' : ''}>{name}</span>
          <span className="float-right text-muted tabular-nums">{isOwned ? 'Built' : formatWholeMoney(cost)}</span>
        </summary>
        <div className="flex flex-col items-start gap-1 pb-3">
          <span className="text-muted">{description}</span>
          <span className="tabular-nums">
            {formatRate(upkeepAnnual)} {PER_LONG}
            {lines > 0 && `, takes the space of ${count}`}
            {lines < 0 && `, room for ${count} more`}
          </span>
          {isOwned ? (
            <ConfirmButton
              label={`Remove ${name}`}
              onConfirm={() => gameStore.dispatch((s) => removeSiteUpgrade(s, siteId, id))}
              className={BUTTON}
            >
              Remove
            </ConfirmButton>
          ) : (
            <button
              type="button"
              aria-label={`Add ${name}`}
              disabled={problem !== null}
              onClick={() => gameStore.dispatch((s) => buySiteUpgrade(s, siteId, id))}
              className={MAIN_BUTTON}
            >
              Add for {formatWholeMoney(cost)}
            </button>
          )}
          <SaveFor world="company" kind="siteUpgrade" args={[siteId, id]} label={name} />
          {problem && <span className="text-muted">{problem}</span>}
        </div>
      </details>
    </li>
  )
}

function Conditions({ conditions }: { conditions: ConditionsView }) {
  const { mood, cleanliness, cleaners, quitRate, reasons } = conditions
  return (
    <div className="grid rounded border border-line bg-panel text-sm lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-4">
        <Explain id="conditions">
          People in a good mood get more done and stay longer. Whoever quits takes their training
          along. Dirt costs output, wears out the lines and spoils the mood, so your hiring manager
          takes on cleaners.
        </Explain>
        <div className="flex flex-col gap-1.5">
          <Meter label="Mood" help="mood" share={mood} tone={mood < 0.4 ? 'amber' : 'up'} />
          <Meter label="Cleanliness" help="factoryCleanliness" share={cleanliness} tone={cleanliness < 0.6 ? 'amber' : 'up'} />
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 tabular-nums">
          <Fact label="Cleaners">{cleaners.toLocaleString('en-US')}</Fact>
          <Fact label={`Workers who quit ${PER}`}>{formatShareRate(quitRate, 1)}</Fact>
        </dl>
      </div>
      <div className="border-t border-line p-4 text-xs lg:border-t-0 lg:border-l">
        <h3 className="mb-1 text-muted">What moves the mood</h3>
        {reasons.length > 0 ? (
          <ul className="tabular-nums">
            {reasons.map(({ label, change }) => {
              const { text, className } = formatSigned(change, (value) => formatPercent(value, 0))
              return (
                <li key={label} className="flex justify-between border-t border-line py-1.5">
                  {label}
                  <span className={className}>{text}</span>
                </li>
              )
            })}
          </ul>
        ) : (
          <p>Nothing special.</p>
        )}
      </div>
    </div>
  )
}

function Freight({ freight }: { freight: FreightView }) {
  const { price, needed, own, booked, spot, costAnnual, contracts, fleet, firm } = freight
  const covered = own + booked
  return (
    <div className="grid rounded border border-line bg-panel text-sm lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-4">
        <Explain id="shipping">
          A partner ships what your own trucks do not. Dearer oil makes trucks dearer. Booked
          trucks keep their price and are paid even if they stand still. Trucks booked at
          the last minute cost more. Whoever runs your logistics decides.
        </Explain>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 tabular-nums">
          <Fact label="Price of transport">{formatPercent(price, 0)} of normal</Fact>
          <Fact label={`Shipping ${PER}`} help="shipping">{formatRate(costAnnual)}</Fact>
        </dl>
        <Meter
          label="Trucks"
          share={needed > 0 ? covered / needed : 0}
          text={`${covered} / ${needed}`}
          tone={covered > needed ? 'amber' : 'up'}
        />
        <p className="min-h-4 text-xs text-muted">
          {own} own, {booked} booked by contract
          {covered > needed
            ? `. ${covered - needed} more than needed.`
            : spot > 0 && `, ${spot} booked at the last minute.`}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-xs">
          <div className="max-w-prose">
            <div className="font-semibold">Own trucks</div>
            <p className="text-muted">
              {formatWholeMoney(fleet.truckPrice)} each. Cheaper to run than booked ones, but
              drivers are always paid, and the yard costs {formatRate(fleet.yardAnnual)}{' '}
              {PER_LONG}. That is too much for a few trucks. If you allow fewer, the others wear out in
              about {formatYears(fleet.lifeYears)}.
            </p>
          </div>
          <select
            aria-label="Own trucks allowed"
            value={fleet.limit}
            onChange={(event) => {
              const limit = Number(event.target.value)
              gameStore.dispatch((s) => setFleetLimit(s, limit))
            }}
            className="rounded border border-line bg-raised px-2 py-1.5"
          >
            {fleet.limits.map((limit) => (
              <option key={limit} value={limit}>
                {limit === 0 ? 'Buy none' : `Up to ${formatPercent(limit, 0)} of the need`}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-xs">
          <div className="max-w-prose">
            <div className="font-semibold">Own logistics firm</div>
            <p className="text-muted">
              All your trucks go to a new subsidiary with a CEO. It ships for others too and can
              grow, but you pay it like any other partner, and a bad CEO makes that dear.
            </p>
            {firm.problem ? (
              <p className="mt-1">{firm.problem}</p>
            ) : (
              <p className="mt-1 tabular-nums">
                Starts with sales of {formatRate(firm.salesAnnual)} {PER_LONG}. Customers want{' '}
                {formatPercent(firm.demand, 0)} of that.
              </p>
            )}
          </div>
          {!firm.problem && (
            <ConfirmButton
              label="Found a logistics firm"
              onConfirm={() => gameStore.dispatch(foundLogisticsFirm)}
              className="rounded border border-line px-3 py-1.5 tabular-nums hover:bg-raised"
            >
              Found for {formatWholeMoney(firm.fee)}
            </ConfirmButton>
          )}
          <SaveFor world="company" kind="logisticsFirm" args={[]} label="a logistics firm" />
        </div>
      </div>
      <div className="border-t border-line p-4 lg:border-t-0 lg:border-l">
        {contracts.length > 0 ? (
          <div className="max-h-48 overflow-y-auto">
            <table className="w-full text-xs tabular-nums">
              <thead className="text-muted">
                <tr>
                  <th scope="col" className="py-1.5 text-left font-normal">Trucks</th>
                  <th scope="col" className="py-1.5 text-right font-normal">Price</th>
                  <th scope="col" className="py-1.5 text-right font-normal">Ends in</th>
                </tr>
              </thead>
              <tbody>
                {contracts.map(({ trucks, rate, daysLeft }, index) => (
                  <tr key={index} className="border-t border-line">
                    <td className="py-1.5">{trucks}</td>
                    <td className="py-1.5 text-right">{formatPercent(rate, 0)}</td>
                    <td className="py-1.5 text-right">{formatDays(daysLeft)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-muted">No contracts yet.</p>
        )}
      </div>
    </div>
  )
}

function Stock({ stock, onOpenCompany }: { stock: StockView } & { onOpenCompany: Navigation['openCompany'] }) {
  if (!stock.isListed) {
    return (
      <div className="flex flex-col gap-3 rounded border border-line bg-panel p-4 text-sm">
        <Explain id="goingPublic">
          Take your company public once. Investors buy a part of it, and the money goes to the
          company. From then on your trading firm and its traders can buy the shares like any other.
          The fewer are left, the more they cost and the more orders the company gets. When they are
          sold again, both go back. A public company can also get into the news, good or bad.
        </Explain>
        {stock.options.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {stock.options.map(({ share, proceeds }) => (
              <ConfirmButton
                key={share}
                label={`Sell ${formatPercent(share, 0)} of the company`}
                onConfirm={() => gameStore.dispatch((s) => listOwnCompany(s, share))}
                className={MAIN_BUTTON}
              >
                Sell {formatPercent(share, 0)} for {formatWholeMoney(proceeds)}
              </ConfirmButton>
            ))}
          </div>
        ) : (
          <p className="text-xs">
            Investors want to see a profit of {formatRate(stock.minProfit)} {PER_LONG} first.
          </p>
        )}
      </div>
    )
  }
  const { ticker, price, marketCap, float, floatShare, heldShare, priceGain, ordersGain } = stock
  return (
    <div className="flex flex-col gap-4 rounded border border-line bg-panel p-4 text-sm">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 tabular-nums sm:grid-cols-4">
        <Fact label={`Price of ${ticker}`}>{formatMoney(price)}</Fact>
        <Fact label="Worth of the company">{formatWholeMoney(marketCap)}</Fact>
        <Fact label="Shares on the market">
          {Math.round(float).toLocaleString('en-US')} ({formatPercent(floatShare, 0)})
        </Fact>
        <Fact label="Orders from your trades" help="goingPublic">+{formatPercent(ordersGain, 1)}</Fact>
      </dl>
      <Meter label="Your firm holds" share={heldShare} text={formatPercent(heldShare, 0)} tone="up" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-xs text-muted">
          The shares that your firm and its traders hold lift the price by{' '}
          {formatPercent(priceGain, 1)}, and bring the company more orders over time.
        </p>
        <button type="button" onClick={() => onOpenCompany(stock.id)} className={BUTTON}>
          Company page
        </button>
      </div>
    </div>
  )
}

