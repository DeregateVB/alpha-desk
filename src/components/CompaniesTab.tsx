import { useState } from 'react'
import { countHiddenCompanies, getCompanyDirectory, getCompanyPage } from '../engine/companyPage'
import { getAssetLabel } from '../engine/listings'
import type { GameSnapshot } from '../engine/store'
import { CompanyLink } from './CompanyLink'
import { CompanyPageView } from './CompanyPage'

interface CompaniesTabProps {
  snapshot: GameSnapshot
  /** Null: the list. */
  companyId: string | null
  onOpen: (id: string | null) => void
}

/** The list of all companies to look up, or the page of one. */
export function CompaniesTab({ snapshot, companyId, onOpen }: CompaniesTabProps) {
  if (companyId === null) return <Directory snapshot={snapshot} onOpen={onOpen} />
  const page = getCompanyPage(snapshot.state, companyId)
  return (
    <>
      <button
        type="button"
        onClick={() => onOpen(null)}
        className="mb-4 rounded border border-line px-3 py-1.5 text-xs hover:bg-raised"
      >
        All companies
      </button>
      {page ? (
        <CompanyPageView key={companyId} page={page} onOpen={onOpen} />
      ) : (
        <p className="text-sm text-muted">
          {getAssetLabel(snapshot.state, companyId).name} is no longer on the stock market.
        </p>
      )}
    </>
  )
}

function Directory({ snapshot, onOpen }: Pick<CompaniesTabProps, 'snapshot' | 'onOpen'>) {
  const [search, setSearch] = useState('')
  const wanted = search.trim().toLowerCase()
  const found = getCompanyDirectory(snapshot.state).filter(({ name, ticker, sector }) =>
    [name, ticker, sector].some((text) => text.toLowerCase().includes(wanted)),
  )
  const sectors = [...new Set(found.map(({ sector }) => sector))].sort()
  return (
    <section aria-label="Companies">
      <label className="mb-5 flex items-center gap-3 text-xs text-muted">
        Look up
        <input
          type="search"
          value={search}
          placeholder="Name, ticker or sector"
          onChange={(event) => setSearch(event.target.value)}
          className="w-64 rounded border border-line bg-raised px-2 py-1.5 text-text"
        />
        <span className="tabular-nums">{found.length} companies</span>
      </label>
      <p className="mb-5 max-w-prose text-sm text-muted">
        Another {countHiddenCompanies(snapshot.state)} small companies work in the background. The best
        of them go public one day, and then they show up here.
      </p>
      {found.length === 0 && <p className="text-sm text-muted">No company matches.</p>}
      <div className="grid gap-x-8 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
        {sectors.map((sector) => (
          <section key={sector} aria-label={sector}>
            <h2 className="mb-1 text-sm font-semibold">{sector}</h2>
            <ul>
              {found
                .filter((entry) => entry.sector === sector)
                .map((entry) => (
                  <li key={entry.id} className="border-b border-line">
                    <CompanyLink entry={entry} onOpen={onOpen} />
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  )
}
