import { setMarketing } from '../engine/actions'
import type { BrandView } from '../engine/brandView'
import { gameStore } from '../engine/store'
import { Fact } from './Fact'
import { formatPercent, formatSigned, formatWholeMoney } from './format'
import { Meter } from './Meter'

/** How well liked the player's company is, why, and what is spent on it. */
export function BrandCard({ brand }: { brand: BrandView }) {
  const { kind, level, usual, deserved, premium, word, reasons, marketing } = brand
  return (
    <div className="grid rounded border border-line bg-panel text-sm lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-4">
        <p className="max-w-prose text-xs text-muted">
          {kind === 'brand'
            ? 'A strong brand wins customers and lets you ask higher prices. It grows slowly and is lost quickly, for example in a scandal.'
            : 'You supply other companies, and they choose by facts. A good reputation wins customers, and the better it is, the faster word gets around. Good work is the only way to get it.'}
        </p>
        <Meter label="Level, up to 100" share={level / 100} text={String(Math.round(level))} tone="up" />
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 tabular-nums sm:grid-cols-3">
          <Fact label="Heading for">{Math.round(deserved)}</Fact>
          <Fact label="Usual for this product">{Math.round(usual)}</Fact>
          {premium !== null && (
            <Fact label="Your prices">
              {formatPercent(Math.abs(premium), 1)} {premium < 0 ? 'below' : 'above'} usual
            </Fact>
          )}
          {word !== null && (
            <Fact label="Word gets around">
              {formatPercent(Math.abs(word), 0)} {word < 0 ? 'slower' : 'faster'}
            </Fact>
          )}
        </dl>
      </div>
      <div className="flex flex-col gap-4 border-t border-line p-4 text-xs lg:border-t-0 lg:border-l">
        <table className="w-full tabular-nums">
          <thead className="text-muted">
            <tr>
              <th scope="col" className="py-1.5 text-left font-normal">What counts</th>
              <th scope="col" className="py-1.5 text-right font-normal">Points</th>
            </tr>
          </thead>
          <tbody>
            {reasons.map(({ id, label, points }) => {
              const signed = formatSigned(Math.round(points), String)
              return (
                <tr key={id} className="border-t border-line">
                  <th scope="row" className="py-1.5 text-left font-normal">{label}</th>
                  <td className={`py-1.5 text-right ${signed.className}`}>{signed.text}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {marketing && (
          <label className="flex flex-wrap items-center justify-between gap-2">
            <span>
              <span className="block font-semibold">Marketing</span>
              <span className="text-muted">Works best for products that are better than usual.</span>
            </span>
            <select
              value={marketing.effort}
              onChange={(event) => {
                const effort = Number(event.target.value)
                gameStore.dispatch((s) => setMarketing(s, effort))
              }}
              className="rounded border border-line bg-raised px-2 py-1.5"
            >
              {marketing.options.map(({ effort, annual }) => (
                <option key={effort} value={effort}>
                  {effort === 1
                    ? 'Usual amount'
                    : `${effort === 0 ? 'None' : formatPercent(effort, 0)}, ${annual < 0 ? 'saves' : 'costs'} ${formatWholeMoney(Math.abs(annual))} / year`}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </div>
  )
}
