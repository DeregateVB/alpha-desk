import { useId, useState } from 'react'
import { foundCompany, openGarage } from '../engine/actions'
import { getIndustryViews, type IndustryView } from '../engine/factoryView'
import { getBeginning } from '../engine/startup'
import { getHelpers } from '../engine/helpers'
import { gameStore } from '../engine/store'
import { isFeatureOn } from '../engine/switches'
import type { GameState, StartupHelper } from '../types/game'
import { Fact } from './Fact'
import { formatArea, formatPercent, formatRate, formatWholeMoney, PER } from './format'
import { Section } from './Section'

const MAIN_BUTTON = 'rounded border border-amber px-3 py-1.5 text-xs text-amber hover:bg-raised'

/** The choice of what to make, and who helps on the first day. */
export function Founding({ state, error }: { state: GameState; error: string | null }) {
  const helpers = getHelpers(state)
  const [name, setName] = useState('')
  const [helperId, setHelperId] = useState(helpers[0]?.id ?? '')
  const id = useId()
  const industries = getIndustryViews()
  const isSmall = isFeatureOn('startup')
  const pick = { name, helperId: isSmall ? helperId : null }
  return (
    <Section title={isSmall ? 'Start in your garage' : 'Found your own company'} help={isSmall ? 'startup' : 'ownCompany'}>
      <p className="mb-4 max-w-prose text-xs text-muted">
        {isSmall
          ? 'A workbench at home, a little saved money and one person who helps you. Small orders come first, then a rented workshop, and one day a hall of your own. Your trading firm stays out of it, because the two never share cash.'
          : 'A bank lends the money to start, so your trading firm stays out of it. The two never share cash. You decide where to build and who runs it, and the manager does the rest.'}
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
      {isSmall && <Helpers helpers={helpers} picked={helperId} onPick={setHelperId} />}
      <p role="alert" className="mt-2 min-h-5 text-sm text-down">{error}</p>
      <Industries
        title="Make an end product"
        hint="You sell to people. Once you have a factory, a brand brings customers and higher prices, and marketing pushes it."
        industries={industries.filter(({ isSupplier }) => !isSupplier)}
        {...pick}
      />
      <Industries
        title="Start as a supplier"
        hint="Later you sell to other companies. Marketing does nothing there. Quality and filled orders build your reputation, and word gets around faster the better it is."
        industries={industries.filter(({ isSupplier }) => isSupplier)}
        {...pick}
      />
    </Section>
  )
}

function Helpers({ helpers, picked, onPick }: { helpers: StartupHelper[]; picked: string; onPick: (id: string) => void }) {
  return (
    <div role="group" aria-label="Who helps you" className="mt-6">
      <h3 className="text-sm font-semibold">Who helps you?</h3>
      <p className="mt-1 mb-3 max-w-prose text-xs text-muted">
        They work on their own, and keep a share of what their orders bring instead of a wage.
      </p>
      <div className="grid gap-4 md:grid-cols-3">
        {helpers.map((helper) => (
          <button
            key={helper.id}
            type="button"
            aria-pressed={helper.id === picked}
            onClick={() => onPick(helper.id)}
            className={`rounded border bg-panel p-4 text-left text-sm hover:bg-raised ${helper.id === picked ? 'border-amber' : 'border-line'}`}
          >
            <span className={`font-semibold ${helper.id === picked ? 'text-amber' : ''}`}>{helper.name}</span>
            <span className="mt-1 mb-3 block text-xs text-muted">{helper.story}</span>
            <HelperFacts helper={helper} />
          </button>
        ))}
      </div>
    </div>
  )
}

/** What makes one helper different from another. */
export function HelperFacts({ helper }: { helper: StartupHelper }) {
  const { skill, speed, care, share, learning = 1 } = helper
  const notes = [
    speed > 1.05 ? 'fast' : speed < 0.95 ? 'slow' : null,
    care > 0 ? 'careful' : care < 0 ? 'careless' : null,
    learning > 1 ? 'learns quickly' : null,
  ].filter(Boolean)
  return (
    <span className="block text-xs tabular-nums">
      Skill {skill}, keeps {formatPercent(share, 0)}
      {notes.length > 0 && `, ${notes.join(', ')}`}
    </span>
  )
}

interface IndustriesProps {
  title: string
  hint: string
  industries: IndustryView[]
  name: string
  /** Null: founds a factory with a loan at once. */
  helperId: string | null
}

function Industries({ title, hint, industries, name, helperId }: IndustriesProps) {
  return (
    <>
      <h3 className="mt-6 text-sm font-semibold">{title}</h3>
      <p className="mt-1 mb-3 max-w-prose text-xs text-muted">{hint}</p>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {industries.map((industry) => (
          <IndustryCard key={industry.id} industry={industry} name={name} helperId={helperId} />
        ))}
      </ul>
    </>
  )
}

function IndustryCard({ industry, name, helperId }: Pick<IndustriesProps, 'name' | 'helperId'> & { industry: IndustryView }) {
  const id = useId()
  const [picked, setPicked] = useState(0)
  const product = industry.products[picked]
  if (!product) return null
  const { line, goodId } = product
  return (
    <li className="flex flex-col gap-3 rounded border border-line bg-panel p-4 text-sm">
      <h4 className="font-semibold">{industry.name}</h4>
      {helperId && <p className="text-xs">{getBeginning(goodId).start}</p>}
      <p className="text-xs text-muted">
        {helperId && 'As a factory: '}
        {industry.description}
      </p>
      {industry.products.length > 1 && (
        <div className="text-xs">
          <label htmlFor={id} className="mb-1 block text-muted">Start with</label>
          <select
            id={id}
            value={picked}
            onChange={(event) => setPicked(Number(event.target.value))}
            className="w-full rounded border border-line bg-raised px-2 py-1.5"
          >
            {industry.products.map((entry, index) => (
              <option key={entry.goodId} value={index}>{entry.name}</option>
            ))}
          </select>
          <p className="mt-2 text-muted">{product.description}</p>
        </div>
      )}
      {!helperId && (
        <dl className="grid grid-cols-2 gap-3 tabular-nums">
          <Fact label="Founding loan" help="loan">{formatWholeMoney(industry.foundingLoan)}</Fact>
          <Fact label="Margin before fixed costs">{formatPercent(product.netMargin, 0)}</Fact>
          <Fact label="Price of one line">{formatWholeMoney(line.cost)}</Fact>
          <Fact label="Space for one line">{formatArea(line.area)}</Fact>
          <Fact label={`Customers in reach ${PER}`} help="orders">{formatRate(product.marketAnnual)}</Fact>
        </dl>
      )}
      {!helperId && (
        <p className="text-xs text-muted">
          Spends most on{' '}
          {product.inputs
            .slice(0, 3)
            .map((input) => `${input.name.toLowerCase()} (${formatPercent(input.share, 0)})`)
            .join(', ')}
          .
        </p>
      )}
      <button
        type="button"
        aria-label={`Found a company: ${industry.name}`}
        onClick={() =>
          gameStore.dispatch((s) =>
            helperId ? openGarage(s, industry.id, name, helperId, goodId) : foundCompany(s, industry.id, name, goodId),
          )
        }
        className={`${MAIN_BUTTON} mt-auto self-start`}
      >
        {helperId ? 'Open the garage' : 'Found a company'}
      </button>
    </li>
  )
}
