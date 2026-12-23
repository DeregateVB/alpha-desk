import { useEffect, useState, type ReactNode } from 'react'
import { resetGame, setGameSpeed, startAfk } from '../engine/actions'
import type { WorldId } from '../data/tabs'
import { getOfferedSpeeds } from '../engine/devMode'
import { getCompanyHud } from '../engine/factoryView'
import { getHudView } from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import type { GameState } from '../types/game'
import { BuildLabel } from './BuildLabel'
import { formatMinuteRate, formatMoney, formatPercent, formatRate, PER } from './format'
import { SaveFileButtons } from './SaveFileButtons'

const BUTTON = 'rounded border border-line px-3 py-1.5 text-sm hover:bg-raised'

interface TopHudProps {
  snapshot: GameSnapshot
  worlds: readonly { id: WorldId; label: string }[]
  world: WorldId
  onOpenWorld: (id: WorldId) => void
}

export function TopHud({ snapshot, worlds, world, onOpenWorld }: TopHudProps) {
  const { state, saveStatus, lastSavedAt } = snapshot
  const Stats = STATS[world]

  return (
    <header className="sticky top-0 z-10 border-b border-line bg-panel">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3">
        <div>
          <h1 className="text-base font-bold text-amber">Alpha Desk</h1>
          <BuildLabel />
        </div>

        {worlds.length > 1 && (
          <div role="group" aria-label="What you look at" className="flex overflow-hidden rounded border border-amber">
            {worlds.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === world}
                onClick={() => onOpenWorld(id)}
                className={`px-3 py-1.5 text-sm whitespace-nowrap -outline-offset-2 ${
                  id === world ? 'bg-amber font-semibold text-ink' : 'text-amber hover:bg-raised'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <dl className="grid grow grid-cols-2 gap-x-8 gap-y-2 sm:flex sm:flex-wrap">
          <Stats state={state} />
        </dl>

        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Game speed" className="flex overflow-hidden rounded border border-line">
            {getOfferedSpeeds().map((speed) => (
              <button
                key={speed}
                type="button"
                aria-pressed={state.speed === speed}
                onClick={() => gameStore.dispatch((s) => setGameSpeed(s, speed))}
                className={`px-3 py-1.5 text-sm -outline-offset-2 ${
                  state.speed === speed ? 'bg-amber font-semibold text-ink' : 'hover:bg-raised'
                }`}
              >
                {speed === 0 ? 'Pause' : speed === 1 ? 'Play' : `${speed}x`}
              </button>
            ))}
          </div>
          {!state.afk.run && (
            <button
              type="button"
              onClick={() => gameStore.dispatch((s) => startAfk(s))}
              className={BUTTON}
              title="For when you leave. You earn less, but nothing bad can happen."
            >
              AFK
            </button>
          )}
          <button
            type="button"
            onClick={gameStore.save}
            className={BUTTON}
            title={lastSavedAt ? `Last saved ${new Date(lastSavedAt).toLocaleTimeString()}` : 'Saves every 10 seconds'}
          >
            Save
          </button>
          <SaveFileButtons state={state} className={BUTTON} />
          <ResetButton />
          <span role="status" className="w-24 text-xs text-muted">
            {saveStatus === 'saved' && 'Saved'}
            {saveStatus === 'failed' && <span className="text-down">Save failed</span>}
          </span>
        </div>
      </div>
    </header>
  )
}

function FirmStats({ state }: { state: GameState }) {
  const hud = getHudView(state)
  return (
    <>
      <Stat label="Net worth" value={formatMoney(hud.netWorth)} />
      <Stat label="Cash" value={formatMoney(hud.cash)} />
      <Stat
        label={`Dividends ${PER}`}
        value={formatMinuteRate(hud.dividendsPerMinute)}
        title="Average income"
      />
      <Stat
        label="Overhead coverage"
        value={formatPercent(hud.overheadCoverage, 0)}
        title={
          hud.upkeepPerMinute > 0
            ? `Dividends pay ${formatPercent(hud.overheadCoverage, 0)} of ${formatMinuteRate(hud.upkeepPerMinute)} ${PER} running costs. Cash pays the rest.`
            : 'Dividends compared with running costs. You have no running costs.'
        }
        warn={hud.overheadCoverage < 1}
      />
      {hud.unpaid > 0 && (
        <Stat
          label="Unpaid costs"
          value={formatMoney(hud.unpaid)}
          title="Dividends and cash could not cover these. Staff morale falls until they are paid."
          warn
        />
      )}
      {hud.loan > 0 && (
        <Stat
          label="Loan left"
          value={formatMoney(hud.loan)}
          title="Your rescue loan. It is paid back by itself once your firm has recovered."
        />
      )}
    </>
  )
}

function CompanyStats({ state }: { state: GameState }) {
  const hud = getCompanyHud(state)
  if (!hud) return <Stat label="Company" value="Not founded yet" />
  return (
    <>
      <Stat label="Company" value={hud.name} />
      <Stat label="Cash" value={formatMoney(hud.cash)} title="Money of the company. The trading firm has its own." />
      <Stat label={`Profit ${PER}`} value={formatRate(hud.profitAnnual)} warn={hud.profitAnnual < 0} />
      {hud.loan > 0 && <Stat label="Owed to the bank" value={formatMoney(hud.loan)} />}
    </>
  )
}

/** The numbers of each world. They never mix, because the money does not either. */
const STATS: Record<WorldId, (props: { state: GameState }) => ReactNode> = {
  firm: FirmStats,
  company: CompanyStats,
}

interface StatProps {
  label: string
  value: string
  title?: string
  warn?: boolean
}

function Stat({ label, value, title, warn = false }: StatProps) {
  return (
    <div title={title} className="sm:min-w-28">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={`text-lg font-semibold tabular-nums ${warn ? 'text-down' : ''}`}>{value}</dd>
    </div>
  )
}

/** Needs a second click within four seconds. */
function ResetButton() {
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])

  const onClick = () => {
    if (!armed) return setArmed(true)
    gameStore.dispatch(resetGame)
    gameStore.save()
    setArmed(false)
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={armed ? 'rounded border border-down px-3 py-1.5 text-sm text-down' : BUTTON}
    >
      {armed ? 'Erase game?' : 'Reset'}
    </button>
  )
}
