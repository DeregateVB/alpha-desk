import type { ContributionView, TeamworkView } from '../engine/influence'
import { formatMoney, formatSigned } from './format'

function Money({ value }: { value: number }) {
  const { text, className } = formatSigned(value, formatMoney)
  return <span className={className}>{text}</span>
}

/** Who helped with something, what that did, and their part in the result. */
export function Contributions({ parts }: { parts: readonly ContributionView[] }) {
  return parts.map(({ key, helper, effect, isDecisive, money }) => (
    <span key={key} className="block sm:truncate">
      {effect && <span className={isDecisive ? 'text-amber' : ''}>{effect}. </span>}
      {money !== null && <>{helper}&rsquo;s part: <Money value={money} /></>}
    </span>
  ))
}

/** What two people have done together so far. */
export function Teamwork({ links }: { links: readonly TeamworkView[] }) {
  if (links.length === 0) return null
  return (
    <div className="text-xs tabular-nums">
      <h4
        className="mb-1 text-muted"
        title="Changed: without the help, the trader would have missed it or decided otherwise"
      >
        Teamwork
      </h4>
      <ul className="flex flex-col gap-1">
        {links.map(({ key, name, isHelped, verb, times, decisive, money }) => (
          <li key={key} className="flex flex-wrap gap-x-2">
            <span>{isHelped ? `Helps ${name} ${verb}` : `${name} helps to ${verb}`}</span>
            <span className="text-muted">changed {decisive} of {times} trades</span>
            {money !== 0 && <span className="ml-auto"><Money value={money} /></span>}
          </li>
        ))}
      </ul>
    </div>
  )
}
