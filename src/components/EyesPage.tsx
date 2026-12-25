import { useState } from 'react'
import { REPORT_INTERVAL_DAYS } from '../data/config'
import { buyEye, stopWatching, watchIndustry } from '../engine/actions'
import { getEyesView, type EyeFieldView, type EyeOptionView, type EyeSourceView } from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import { ConfirmButton } from './ConfirmButton'
import { Explain } from './Explain'
import { Fact } from './Fact'
import { formatDays, formatMinuteRate, formatSigned, formatWholeMoney, PER } from './format'
import { SaveFor } from './SaveFor'
import { Term } from './Term'

const BUTTON =
  'rounded border border-line px-3 py-1.5 text-xs tabular-nums hover:bg-raised disabled:opacity-50 disabled:hover:bg-transparent'
const TONES = { up: 'text-up', down: 'text-down', none: 'text-muted' } as const
/** Longer lists fold up. */
const SHOWN = 6

/** Pictures from above. The player picks a source and an industry, and traders make of them what they can. */
export function EyesPage({ snapshot }: { snapshot: GameSnapshot }) {
  return (
    <div>
      <Explain id="eyes">
        <Term id="eyes">Pictures from above</Term> show how many customers a company has today, before any report does. You
        choose where to look, and your traders decide what it means.
      </Explain>
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        {getEyesView(snapshot.state).map((source) => (
          <Source key={source.id} source={source} />
        ))}
      </div>
    </div>
  )
}

function Source({ source }: { source: EyeSourceView }) {
  const { id, name, description, skill, owned, options } = source
  const result = owned && formatSigned(owned.record.money - owned.record.paid, formatWholeMoney)
  return (
    <section aria-label={name} className="flex flex-col gap-4 rounded border border-line bg-panel p-4 text-sm">
      <div>
        <h2 className="text-base font-semibold">{name}</h2>
        <p className="mt-1 text-xs text-muted">{description}</p>
        <p className="mt-1 text-xs text-muted">Best read by traders with a lot of {skill.toLowerCase()}.</p>
      </div>
      {owned && (
        <>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs tabular-nums">
            <Fact label="You have">{owned.name}</Fact>
            <Fact label={`Costs ${PER}`}>{formatMinuteRate(owned.costs)}</Fact>
            <Fact label="Trades it spoke for">
              {owned.record.trades === 0 ? 'None finished' : `${owned.record.good} of ${owned.record.trades} made money`}
            </Fact>
            <Fact label="Its part, less costs">
              <span className={result?.className}>{result?.text}</span>
            </Fact>
          </dl>
          {owned.fields.map((field) => (
            <Field key={field.sector} sourceId={id} field={field} options={options} />
          ))}
          {owned.free > 0 && (
            <div className="border-t border-line pt-3">
              <p className="mb-2 text-xs">
                {owned.fields.length === 0 ? 'It looks nowhere, so it costs nothing.' : `It can look at ${owned.free} more.`}
              </p>
              <Picker label={`Industry for ${name}`} options={options} button="Look there" onPick={(sector) => gameStore.dispatch((s) => watchIndustry(s, id, sector))} />
            </div>
          )}
        </>
      )}
      <Next source={source} />
    </section>
  )
}

function Field({ sourceId, field, options }: { sourceId: string; field: EyeFieldView; options: readonly EyeOptionView[] }) {
  const { sector, readyInDays, pictures, readers } = field
  const [isMoving, setMoving] = useState(false)
  const [isLong, setLong] = useState(false)
  return (
    <div className="border-t border-line pt-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{sector}</h3>
        <div className="flex gap-2">
          <button type="button" aria-expanded={isMoving} onClick={() => setMoving(!isMoving)} className={BUTTON}>
            Look elsewhere
          </button>
          <button type="button" onClick={() => gameStore.dispatch((s) => stopWatching(s, sourceId, sector))} className={BUTTON}>
            Stop
          </button>
        </div>
      </div>
      {isMoving && (
        <div className="mt-2">
          <Picker
            label={`Industry instead of ${sector}`}
            options={options}
            button="Move it"
            onPick={(next) => {
              setMoving(false)
              gameStore.dispatch((s) => watchIndustry(s, sourceId, next, sector))
            }}
          />
        </div>
      )}
      {readyInDays !== null ? (
        <p className="mt-2 text-muted">There is something to compare in {formatDays(readyInDays)}. One picture alone says nothing.</p>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-line">
            {(isLong ? pictures : pictures.slice(0, SHOWN)).map(({ id, ticker, name, look, tone }) => (
              <li key={id} className="flex items-baseline gap-3 py-1.5">
                <span className="w-12 shrink-0 font-semibold">{ticker}</span>
                <span className="min-w-0 grow truncate text-muted">{name}</span>
                <span className={`shrink-0 ${TONES[tone]}`}>{look}</span>
              </li>
            ))}
          </ul>
          {pictures.length > SHOWN && (
            <button type="button" onClick={() => setLong(!isLong)} className="py-1.5 text-muted underline underline-offset-2 hover:text-text">
              {isLong ? 'Show fewer' : `Show all ${pictures.length}`}
            </button>
          )}
        </>
      )}
      {readers.length === 0 ? (
        <p className="mt-2 text-amber">None of your traders works on this industry, so nobody uses the pictures.</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-0.5">
          {readers.map((reader) => (
            <li key={reader.id}>
              {reader.name} <span className="text-muted">{reader.text}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

interface PickerProps {
  label: string
  options: readonly EyeOptionView[]
  button: string
  onPick: (sector: string) => void
}

function Picker({ label, options, button, onPick }: PickerProps) {
  const [picked, setPicked] = useState('')
  // Where most of the traders could use it.
  const best = options.reduce<EyeOptionView | undefined>((most, option) => (!most || option.traders > most.traders ? option : most), undefined)
  const sector = options.some((option) => option.sector === picked) ? picked : (best?.sector ?? '')
  return (
    <div className="flex flex-wrap gap-2">
      <select aria-label={label} value={sector} onChange={(event) => setPicked(event.target.value)} className="min-w-0 rounded border border-line bg-bg px-2 py-1.5 text-xs">
        {options.map((option) => (
          <option key={option.sector} value={option.sector}>
            {option.sector}: {option.companies} companies, {option.traders} of your traders
          </option>
        ))}
      </select>
      <button type="button" disabled={!sector} onClick={() => onPick(sector)} className={BUTTON}>
        {button}
      </button>
    </div>
  )
}

function Next({ source: { id, name, next, owned } }: { source: EyeSourceView }) {
  if (!next) return <p className="border-t border-line pt-3 text-xs text-muted">Nobody on this planet sees more. For now.</p>
  const { level, name: levelName, description, cost, fields, reports, upkeepPerMinute, canBuy } = next
  return (
    <div className="border-t border-line pt-3">
      <h3 className="font-semibold">{owned ? `Next: ${levelName}` : levelName}</h3>
      <p className="mt-1 text-xs text-muted">{description}</p>
      <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-xs tabular-nums">
        <Fact label="Industries at once">{fields}</Fact>
        <Fact label="Looks ahead">{formatDays(reports * REPORT_INTERVAL_DAYS)}</Fact>
        <Fact label={`Each costs ${PER}`}>{formatMinuteRate(upkeepPerMinute)}</Fact>
      </dl>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {canBuy ? (
          <ConfirmButton label={`Buy ${levelName} for ${name}`} onConfirm={() => gameStore.dispatch((s) => buyEye(s, id))} className={BUTTON}>
            Buy for {formatWholeMoney(cost)}
          </ConfirmButton>
        ) : (
          <button type="button" disabled className={BUTTON}>
            Buy for {formatWholeMoney(cost)}
          </button>
        )}
        <SaveFor world="firm" kind="eye" args={[id, level]} label={`${levelName}, ${name}`} />
      </div>
    </div>
  )
}
