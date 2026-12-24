import { useState } from 'react'
import { countHiddenCompanies, getCompanyDirectory, getCompanyPage, type CompanyEntry } from '../engine/companyPage'
import { getAssetLabel } from '../engine/listings'
import type { GameSnapshot } from '../engine/store'
import { CompanyPageView } from './CompanyPage'
import { Explain } from './Explain'
import { formatMoney } from './format'
import { cutList, ListDetail, ShowMore } from './ListDetail'
import { Row } from './Row'

/** Entries at first, and how many more each click brings. */
const PAGE_SIZE = 40
const FIELD = 'rounded border border-line bg-raised px-2 py-1.5 text-text'

interface CompaniesTabProps {
  snapshot: GameSnapshot
  /** Null: the list. */
  companyId: string | null
  onOpen: (id: string | null) => void
}

/** All companies to look up, and the page of one. */
export function CompaniesTab({ snapshot: { state }, companyId, onOpen }: CompaniesTabProps) {
  const [search, setSearch] = useState('')
  const [sector, setSector] = useState('')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const wanted = search.trim().toLowerCase()
  const all = [...getCompanyDirectory(state)].sort((a, b) => b.marketCap - a.marketCap)
  const picked = all.find(({ id }) => id === companyId)
  const fits = (entry: CompanyEntry) =>
    (sector === '' || entry.sector === sector) &&
    [entry.name, entry.ticker, entry.sector].some((text) => text.toLowerCase().includes(wanted))
  const found = all.filter(fits)
  // Whoever sent the player to a company does not know what is in the search field.
  const items = picked && !fits(picked) ? [picked, ...found] : found
  return (
    <section aria-label="Companies">
      <Explain id="companies">
        Another {countHiddenCompanies(state)} small companies work in the background. The best
        of them go public one day, and then they show up here.
      </Explain>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
        <label className="flex items-center gap-2">
          Look up
          <input
            type="search"
            value={search}
            placeholder="Name, ticker or sector"
            onChange={(event) => setSearch(event.target.value)}
            className={`w-52 ${FIELD}`}
          />
        </label>
        <label className="flex items-center gap-2">
          Sector
          <select value={sector} onChange={(event) => setSector(event.target.value)} className={FIELD}>
            <option value="">All</option>
            {[...new Set(all.map((entry) => entry.sector))].sort().map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </label>
        <span className="tabular-nums">{found.length} companies, the largest first</span>
      </div>
      {companyId !== null && !picked && (
        <p className="mb-3 text-sm text-muted">
          {getAssetLabel(state, companyId).name} is no longer on the stock market.
        </p>
      )}
      {items.length === 0 && <p className="text-sm text-muted">No company matches.</p>}
      <ListDetail
        label="Companies"
        back="All companies"
        items={cutList(items, limit, companyId)}
        openId={companyId}
        onOpen={onOpen}
        row={({ ticker, name, sector: field, marketCap }) => (
          <Row title={ticker} value={formatMoney(marketCap)} note={name} end={field} />
        )}
        detail={({ id }) => {
          const page = getCompanyPage(state, id)
          return page && <CompanyPageView key={id} page={page} onOpen={onOpen} />
        }}
        more={items.length > limit && (
          <ShowMore count={Math.min(PAGE_SIZE, items.length - limit)} onClick={() => setLimit(limit + PAGE_SIZE)} />
        )}
      />
    </section>
  )
}
