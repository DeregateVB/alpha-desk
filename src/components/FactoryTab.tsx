import { useId, useState, type ReactNode } from 'react'
import {
  applyForPermit,
  buyLines,
  closeOwnCompany,
  foundCompany,
  hireManager,
  openSite,
  repayLoan,
  setDepartmentBudget,
} from '../engine/actions'
import {
  getFactoryView,
  getIndustryViews,
  type DepartmentView,
  type FactoryView,
  type IndustryView,
  type SiteView,
} from '../engine/factoryView'
import { gameStore, type GameSnapshot } from '../engine/store'
import { ConfirmButton } from './ConfirmButton'
import { Fact } from './Fact'
import { formatPercent, formatSigned, formatWholeMoney } from './format'
import { Meter } from './Meter'

const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs tabular-nums hover:bg-raised'
const MAIN_BUTTON =
  'rounded border border-amber px-3 py-1.5 text-xs text-amber tabular-nums hover:bg-raised disabled:border-line disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent'

const LINE_QUANTITIES = [1, 10, 'max'] as const

const formatArea = (area: number) => `${area.toLocaleString('en-US')} m²`

/** The player's own company, or the choice of what to found. */
export function FactoryTab({ snapshot }: { snapshot: GameSnapshot }) {
  const view = getFactoryView(snapshot.state)
  return (
    <div className="flex flex-col gap-8">
      {view ? <Company view={view} error={snapshot.error} /> : <Founding error={snapshot.error} />}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-2 text-sm font-semibold">{title}</h2>
      {children}
    </section>
  )
}

const ErrorLine = ({ error }: { error: string | null }) => (
  <p role="alert" className="mt-2 min-h-5 text-sm text-down">{error}</p>
)

// Founding --------------------------------------------------------------------

function Founding({ error }: { error: string | null }) {
  const [name, setName] = useState('')
  const id = useId()
  return (
    <Section title="Found your own company">
      <p className="mb-4 max-w-prose text-xs text-muted">
        A bank lends the money to start, so your trading firm stays out of it. The two never share
        cash. You decide where to build and who runs it, and the manager does the rest.
      </p>
      <label htmlFor={id} className="mb-1 block text-xs text-muted">Name of the company</label>
      <input
        id={id}
        value={name}
        maxLength={24}
        placeholder="Brightline Works"
        onChange={(event) => setName(event.target.value)}
        className="w-64 rounded border border-line bg-raised px-2 py-1.5 text-sm"
      />
      <ErrorLine error={error} />
      <ul className="mt-2 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {getIndustryViews().map((industry) => (
          <IndustryCard key={industry.id} industry={industry} name={name} />
        ))}
      </ul>
    </Section>
  )
}

function IndustryCard({ industry, name }: { industry: IndustryView; name: string }) {
  const { line } = industry
  return (
    <li className="flex flex-col gap-3 rounded border border-line bg-panel p-4 text-sm">
      <h3 className="font-semibold">{industry.name}</h3>
      <p className="text-xs text-muted">{industry.description}</p>
      <dl className="grid grid-cols-2 gap-3 tabular-nums">
        <Fact label="Founding loan">{formatWholeMoney(industry.foundingLoan)}</Fact>
        <Fact label="Margin before fixed costs">{formatPercent(industry.netMargin, 0)}</Fact>
        <Fact label="Price of one line">{formatWholeMoney(line.cost)}</Fact>
        <Fact label="Space for one line">{formatArea(line.area)}</Fact>
        <Fact label="Customers in reach / year">{formatWholeMoney(industry.marketAnnual)}</Fact>
      </dl>
      <p className="text-xs text-muted">
        Spends most on{' '}
        {industry.inputs
          .slice(0, 3)
          .map((input) => `${input.name.toLowerCase()} (${formatPercent(input.share, 0)})`)
          .join(', ')}
        .
      </p>
      <button
        type="button"
        aria-label={`Found a company: ${industry.name}`}
        onClick={() => gameStore.dispatch((s) => foundCompany(s, industry.id, name))}
        className={`${MAIN_BUTTON} mt-auto self-start`}
      >
        Found a company
      </button>
    </li>
  )
}

// Running ---------------------------------------------------------------------

function Company({ view, error }: { view: FactoryView; error: string | null }) {
  return (
    <>
      <Section title={`${view.name}, ${view.industry.name.toLowerCase()}`}>
        <Overview view={view} />
        <ErrorLine error={error} />
      </Section>
      <Section title="Sites and lines">
        <Sites view={view} />
      </Section>
      <Section title="Factory manager">
        <Manager view={view} />
      </Section>
      <div>
        <ConfirmButton
          label={`Close ${view.name}`}
          onConfirm={() => gameStore.dispatch(closeOwnCompany)}
          className={BUTTON}
        >
          Close the company
        </ConfirmButton>
        <p className="mt-2 text-xs text-muted">
          Everything it owns goes to the bank. You can found another one after that.
        </p>
      </div>
    </>
  )
}

function Overview({ view }: { view: FactoryView }) {
  const profit = formatSigned(view.profitAnnual, formatWholeMoney)
  return (
    <div className="grid rounded border border-line bg-panel text-sm lg:grid-cols-[3fr_2fr]">
      <div className="flex flex-col gap-4 p-4">
        <p className="text-amber">{view.advice}</p>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 tabular-nums sm:grid-cols-3">
          <Fact label="Company cash">{formatWholeMoney(view.cash)}</Fact>
          <Fact label="Orders / year">{formatWholeMoney(view.ordersAnnual)}</Fact>
          <Fact label="Sales / year">{formatWholeMoney(view.revenueAnnual)}</Fact>
          <Fact label="Profit / year">
            <span className={profit.className}>{profit.text}</span>
          </Fact>
          <Fact label={`Price of ${view.productName.toLowerCase()}`}>
            {formatPercent(view.productPrice, 0)} of normal
          </Fact>
          <Fact label="Pace of the lines">{formatPercent(view.pace, 0)}</Fact>
        </dl>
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
          <Fact label="Owed to the bank">{formatWholeMoney(view.loan)}</Fact>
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
              <th scope="col" className="py-1.5 text-right font-normal">Per year</th>
            </tr>
          </thead>
          <tbody>
            {view.costs.map(({ label, annual }) => (
              <tr key={label} className="border-t border-line">
                <th scope="row" className="py-1.5 text-left font-normal">{label}</th>
                <td className="py-1.5 text-right">{formatWholeMoney(annual)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Sites({ view }: { view: FactoryView }) {
  return (
    <>
      {view.sites.length > 0 && (
        <ul className="mb-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {view.sites.map((site) => (
            <SiteCard key={site.id} site={site} line={view.industry.line} />
          ))}
        </ul>
      )}
      <div className="overflow-x-auto rounded border border-line bg-panel px-4 py-2">
        <table className="w-full text-xs tabular-nums">
          <thead className="text-muted">
            <tr>
              {['New site', 'Space', 'Room for', 'Permit', 'Then to build', 'Upkeep / year', ''].map((label) => (
                <th key={label} scope="col" className="py-1.5 pr-4 text-left font-normal">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.permits.map(({ tier, days, slots, canApply }) => (
              <tr key={tier.id} className="border-t border-line">
                <th scope="row" className="py-2 pr-4 text-left">{tier.name}</th>
                <td className="py-2 pr-4">{formatArea(tier.area)}</td>
                <td className="py-2 pr-4">{slots > 0 ? `${slots} lines` : 'Too small'}</td>
                <td className="py-2 pr-4">{days} days</td>
                <td className="py-2 pr-4">{formatWholeMoney(tier.cost)}</td>
                <td className="py-2 pr-4">{formatWholeMoney(tier.upkeepAnnual)}</td>
                <td className="py-2 text-right">
                  <button
                    type="button"
                    aria-label={`Apply for a ${tier.name.toLowerCase()}`}
                    disabled={!canApply}
                    onClick={() => gameStore.dispatch((s) => applyForPermit(s, tier.id))}
                    className={MAIN_BUTTON}
                  >
                    Apply for {formatWholeMoney(tier.permitFee)}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function SiteCard({ site, line }: { site: SiteView; line: FactoryView['industry']['line'] }) {
  return (
    <li className="flex flex-col gap-3 rounded border border-line bg-panel p-4 text-sm">
      <div>
        <h3 className="font-semibold">{site.name}</h3>
        <div className="text-xs text-muted">{formatArea(site.area)}</div>
      </div>
      {site.status === 'applied' && (
        <p className="text-xs">Permit arrives in {site.daysLeft} days.</p>
      )}
      {site.status === 'permitted' && (
        <button
          type="button"
          disabled={!site.canOpen}
          onClick={() => gameStore.dispatch((s) => openSite(s, site.id))}
          className={`${MAIN_BUTTON} self-start`}
        >
          Build for {formatWholeMoney(site.cost)}
        </button>
      )}
      {site.status === 'open' && (
        <>
          <Meter
            label="Lines"
            share={(site.lines + site.building) / site.slots}
            text={`${site.lines + site.building} / ${site.slots}`}
          />
          <p className="min-h-4 text-xs text-muted">
            {site.nextLineDays !== null &&
              `${site.building} being built, the next is ready in ${site.nextLineDays} days.`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs tabular-nums">
              {line.name}, {formatWholeMoney(line.cost)}
            </span>
            {LINE_QUANTITIES.map((quantity) => (
              <button
                key={quantity}
                type="button"
                aria-label={`Buy ${quantity} for the ${site.name.toLowerCase()}`}
                disabled={site.maxBuy < (quantity === 'max' ? 1 : quantity)}
                onClick={() => gameStore.dispatch((s) => buyLines(s, site.id, quantity))}
                className={MAIN_BUTTON}
              >
                {quantity === 'max' ? `Max (${site.maxBuy})` : `Buy ${quantity}`}
              </button>
            ))}
          </div>
        </>
      )}
    </li>
  )
}

function Manager({ view }: { view: FactoryView }) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="overflow-x-auto rounded border border-line bg-panel px-4 py-2">
        <table className="w-full text-xs tabular-nums">
          <thead className="text-muted">
            <tr>
              {['Candidate', 'Skill', 'Wage / year', ''].map((label) => (
                <th key={label} scope="col" className="py-1.5 pr-4 text-left font-normal">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.candidates.map(({ manager, hireCost, status }) => (
              <tr key={manager.id} className="border-t border-line">
                <th scope="row" className="py-2 pr-4 text-left">{manager.name}</th>
                <td className="py-2 pr-4">{manager.skill}</td>
                <td className="py-2 pr-4">{formatWholeMoney(manager.salaryAnnual)}</td>
                <td className="py-2 text-right">
                  {status === 'hired' ? (
                    <span className="text-amber">Runs your factory</span>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Hire ${manager.name}`}
                      disabled={status === 'tooExpensive'}
                      onClick={() => gameStore.dispatch((s) => hireManager(s, manager.id))}
                      className={MAIN_BUTTON}
                    >
                      Hire for {formatWholeMoney(hireCost)}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-3 rounded border border-line bg-panel p-4 text-xs">
        <p className="text-muted">
          {view.manager
            ? `${view.manager.name} makes these decisions. More skill means better ones, and workers who get more done.`
            : 'A manager hires the workers and sets the pace of the lines. You cannot do that yourself.'}
        </p>
        {view.departments.map((department) => (
          <Department key={department.id} department={department} />
        ))}
      </div>
    </div>
  )
}

function Department({ department }: { department: DepartmentView }) {
  const { id, name, description, budgetAnnual, budgetOptions } = department
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
      <div>
        <div className="font-semibold">{name}</div>
        <div className="text-muted">{description}</div>
      </div>
      {budgetOptions && (
        <select
          aria-label={`${name} budget`}
          value={budgetAnnual}
          onChange={(event) => {
            const budget = Number(event.target.value)
            gameStore.dispatch((s) => setDepartmentBudget(s, id, budget))
          }}
          className="rounded border border-line bg-raised px-2 py-1.5"
        >
          {budgetOptions.map((budget) => (
            <option key={budget} value={budget}>
              {budget === 0 ? 'No budget' : `${formatWholeMoney(budget)} / year`}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}
