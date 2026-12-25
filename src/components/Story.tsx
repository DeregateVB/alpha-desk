import type { CompanyPage } from '../engine/companyPage'
import { formatAgo } from './format'
import { Term } from './Term'

/** How a company came to be, and what that says about it. */
export function Story({ story }: { story: NonNullable<CompanyPage['story']> }) {
  const { text, clue, daysAgo } = story
  return (
    <>
      <p>{text}</p>
      <p className="text-xs text-muted">
        <Term id="origins">Its story</Term>
        {daysAgo !== null && ` began ${formatAgo(daysAgo)}`}. {clue}
      </p>
    </>
  )
}
