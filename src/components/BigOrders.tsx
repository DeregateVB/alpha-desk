import type { BigOrdersView } from '../engine/factoryView'
import { Contributions } from './Contributions'
import { formatAgo, formatDays, formatSigned, formatWholeMoney } from './format'
import { Meter } from './Meter'

/** What the plant managers have agreed on, and how earlier orders went. Nothing to decide here. */
export function BigOrders({ orders: { running, done } }: { orders: BigOrdersView }) {
  return (
    <div className="flex flex-col gap-4 rounded border border-line bg-panel p-4 text-xs">
      {running.length === 0 && (
        <p className="text-muted">
          No big order now. Plant managers look for them on their own, and good ones find more.
        </p>
      )}
      {running.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2">
          {running.map(({ siteId, plantName, customer, managerName, amount, share, daysLeft, profit, shiftBy }) => (
            <li key={siteId} className="flex min-w-0 flex-col gap-1.5 tabular-nums">
              <h3 className="text-sm font-semibold">{customer}</h3>
              <p className="text-muted">
                {managerName} agreed on {formatWholeMoney(amount)} from {plantName}.
              </p>
              <Meter label="Made" share={share} tone="up" />
              <p>
                Due in {formatDays(daysLeft)}. Brings {formatWholeMoney(profit)} if it is ready in time.
              </p>
              <p className="min-h-4 text-amber">{shiftBy && `${shiftBy} runs an extra shift for it.`}</p>
            </li>
          ))}
        </ul>
      )}
      {done.length > 0 && (
        <ul className="tabular-nums">
          {done.map(({ key, plantName, customer, managerName, isInTime, profit, daysAgo, parts }) => {
            const result = formatSigned(profit, formatWholeMoney)
            return (
              <li key={key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-line py-2">
                <span className="min-w-0">
                  {customer}, {plantName}{' '}
                  <span className={isInTime ? 'text-muted' : 'text-amber'}>
                    {isInTime ? 'ready in time' : 'too late'}, by {managerName}, {formatAgo(daysAgo)}
                  </span>
                  <Contributions parts={parts} />
                </span>
                <span className={result.className}>{result.text}</span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
