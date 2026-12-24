import { SaveFor } from './SaveFor'
import { setSiteProduct } from '../engine/actions'
import type { SiteView } from '../engine/factoryView'
import type { BranchView, Buyers } from '../engine/productsView'
import { gameStore } from '../engine/store'
import { ConfirmButton } from './ConfirmButton'
import { Fact } from './Fact'
import { formatPercent, formatRate, formatWholeMoney, PER } from './format'

const BUYERS: Readonly<Record<Buyers, { text: string; className: string }>> = {
  waiting: { text: 'Buyers are waiting', className: 'text-up' },
  enough: { text: 'Enough for everyone', className: 'text-muted' },
  few: { text: 'Too many makers', className: 'text-down' },
}

const BUTTON =
  'rounded border border-line px-3 py-1.5 text-xs tabular-nums hover:bg-raised disabled:opacity-60 disabled:hover:bg-transparent'

interface ProductsProps {
  branches: BranchView[]
  onOpenCompany: (id: string) => void
}

/** Everything the company could make, with the buyers and rivals of each. */
export function Products({ branches, onOpenCompany }: ProductsProps) {
  return (
    <>
      <p className="mb-3 max-w-prose text-xs text-muted">
        Each product has buyers and rivals of its own. When buyers are waiting, everyone sells more
        at a better price, until enough makers have joined. Each site makes one product. Pick it on
        the site, for a new one or for one you have.
      </p>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {branches.map((branch) => (
          <Product key={branch.product.goodId} branch={branch} onOpenCompany={onOpenCompany} />
        ))}
      </ul>
    </>
  )
}

function Product({ branch, onOpenCompany }: { branch: BranchView; onOpenCompany: ProductsProps['onOpenCompany'] }) {
  const { product, buyers, demand, price, wins, rivals, leader, own, lines, building } = branch
  return (
    <li className={`flex flex-col gap-3 rounded border bg-panel p-4 text-sm ${own ? 'border-amber' : 'border-line'}`}>
      <div>
        <h3 className="font-semibold">{product.name}</h3>
        <div className="text-xs text-muted">{buyers}</div>
      </div>
      <p className={`text-xs ${BUYERS[demand].className}`}>
        {BUYERS[demand].text}, prices at {formatPercent(price, 0)} of normal
      </p>
      <p className="text-xs text-muted">{product.description}</p>
      <dl className="grid grid-cols-2 gap-3 tabular-nums">
        <Fact label="Margin before fixed costs">{formatPercent(product.netMargin, 0)}</Fact>
        <Fact label={`Customers in reach ${PER}`} help="orders">{formatRate(product.marketAnnual)}</Fact>
        <Fact label="Counts most">{wins.join(', ') || 'nothing special'}</Fact>
        <Fact label="Rivals">
          {rivals}
          {leader && (
            <>
              , led by{' '}
              <button type="button" onClick={() => onOpenCompany(leader.id)} className="underline hover:text-amber">
                {leader.name}
              </button>
            </>
          )}
        </Fact>
      </dl>
      {own ? (
        <dl className="mt-auto grid grid-cols-2 gap-3 border-t border-line pt-3 tabular-nums">
          <Fact label={`Your orders ${PER}`}>
            {formatRate(own.salesAnnual)} ({formatPercent(own.share, 0)})
          </Fact>
          <Fact label="Your lines">
            {lines}
            {building > 0 && ` + ${building} being built`}
          </Fact>
          <Fact label="Your lines can fill">{formatPercent(Math.min(1, own.linesShare), 0)}</Fact>
          <Fact label="Quality" help="quality">
            {own.quality.level}, average {own.quality.usual.toFixed(1)}
          </Fact>
        </dl>
      ) : (
        <p className="mt-auto border-t border-line pt-3 text-xs text-muted">
          {building > 0
            ? 'You start to make this as soon as the first line is ready.'
            : 'You do not make this yet.'}
        </p>
      )}
    </li>
  )
}

/** What a site makes, and what it could make instead. Nothing in an industry with one product. */
export function SiteProduct({ site }: { site: SiteView }) {
  if (site.otherProducts.length === 0) return null
  return (
    <details className="text-xs">
      <summary className="cursor-pointer">
        Makes <span className="text-amber">{site.product.name.toLowerCase()}</span>
        <span className="text-muted">, change</span>
      </summary>
      <p className="mt-2 text-muted">
        {site.lines + site.building > 0
          ? 'All lines here are rebuilt and stand still until then. A product that no other site makes is given up.'
          : 'Free as long as there are no lines here.'}
      </p>
      <ul className="mt-2 flex flex-col gap-2">
        {site.otherProducts.map(({ product, cost, problem }) => {
          const change = () => gameStore.dispatch((s) => setSiteProduct(s, site.id, product.goodId))
          const label = `Make ${product.name.toLowerCase()} on this ${site.name.toLowerCase()}`
          return (
            <li key={product.goodId} className="flex flex-wrap items-center justify-between gap-2">
              <span>{product.name}</span>
              {problem ? (
                <span className="text-muted">{problem}</span>
              ) : cost > 0 ? (
                <ConfirmButton label={label} onConfirm={change} className={BUTTON}>
                  Change for {formatWholeMoney(cost)}
                </ConfirmButton>
              ) : (
                <button type="button" aria-label={label} onClick={change} className={BUTTON}>
                  Make this
                </button>
              )}
              <SaveFor world="company" kind="product" args={[site.id, product.goodId]} label={product.name.toLowerCase()} />
            </li>
          )
        })}
      </ul>
    </details>
  )
}
