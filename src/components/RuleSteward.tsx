import { allowAllPlays, handOverRule, keepRule, setRuleStewardOn } from '../engine/actions'
import type { RuleStewardView, RuleView } from '../engine/selectors'
import { gameStore } from '../engine/store'
import { formatAgo } from './format'
import { Term } from './Term'

const TIERS = { 1: 'Knows the basics', 2: 'Reads the market', 3: 'Master of the job' } as const
const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised'

/** Who picks rules by themselves, how well, and what they changed lately. */
export function RuleSteward({ steward }: { steward: RuleStewardView }) {
  const { name, on, tier, orders, good, vetoed, log } = steward
  return (
    <section aria-label="Rules by staff" className="mb-3 rounded border border-line bg-panel p-4 text-xs tabular-nums">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex cursor-pointer items-center gap-2 py-1 text-sm">
          <input type="checkbox" checked={on} onChange={() => gameStore.dispatch((s) => setRuleStewardOn(s, !on))} className="size-4 accent-amber" />
          <span>{name} <Term id="ruleStewards">may run rules</Term></span>
        </label>
        <span className="text-muted">{TIERS[tier]}{orders > 0 && `, ${good} of ${orders} orders helped`}</span>
        {vetoed > 0 && (
          <button type="button" className={`${BUTTON} ml-auto`} onClick={() => gameStore.dispatch(allowAllPlays)}>
            Allow {vetoed === 1 ? 'the rule' : `the ${vetoed} rules`} you deleted
          </button>
        )}
      </div>
      {log.length > 0 && (
        <ol className="mt-2 flex max-h-32 flex-col gap-1 overflow-y-auto border-t border-line pt-2">
          {log.map(({ key, text, daysAgo }) => (
            <li key={key}>{text} <span className="text-muted">{formatAgo(daysAgo)}</span></li>
          ))}
        </ol>
      )}
    </section>
  )
}

/** Whose rule it is, with the button that changes that. */
export function RuleOwner({ rule: { id, name, staffName, isLocked, canHandOver } }: { rule: RuleView }) {
  return (
    <>
      <span className={`rounded border px-2 py-0.5 text-xs ${staffName ? 'border-amber text-amber' : 'border-line text-muted'}`}>
        {staffName ? `Run by ${staffName}` : isLocked ? 'Yours, locked' : 'Yours'}
      </span>
      {staffName && (
        <button type="button" aria-label={`Lock ${name}`} className={BUTTON} onClick={() => gameStore.dispatch((s) => keepRule(s, id))}>Lock</button>
      )}
      {canHandOver && (
        <button type="button" aria-label={`Let staff run ${name}`} className={BUTTON} onClick={() => gameStore.dispatch((s) => handOverRule(s, id))}>Let staff run it</button>
      )}
    </>
  )
}
