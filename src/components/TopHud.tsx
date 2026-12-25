import { useEffect, useState, type ReactNode } from 'react'
import { resetGame, setGameSpeed, startAfk } from '../engine/actions'
import type { WorldId } from '../data/tabs'
import { getOfferedSpeeds } from '../engine/devMode'
import { getCompanyHud } from '../engine/factoryView'
import { getStartupView } from '../engine/startupView'
import { getNeeds } from '../engine/needs'
import { getHudView } from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import type { TopicId } from '../help'
import type { GameState } from '../types/game'
import { BuildLabel } from './BuildLabel'
import { formatMinuteRate, formatMoney, formatPercent, formatRate, PER } from './format'
import { hint, topicHint } from './hints'
import { Menu } from './Menu'
import { NumberStyleButton } from './NumberStyleButton'
import { PAGE_WIDTH } from './layout'
import { SaveWindow } from './SaveWindow'
import { Term } from './Term'
import { Waiting } from './Waiting'

const BUTTON = 'rounded border border-line px-3 py-1.5 text-sm hover:bg-raised'

interface TopHudProps {
  snapshot: GameSnapshot
  worlds: readonly { id: WorldId; label: string }[]
  world: WorldId
  onOpenWorld: (id: WorldId) => void
  /** Missing where the wiki cannot be opened. */
  onOpenWiki?: () => void
}

export function TopHud({ snapshot, worlds, world, onOpenWorld, onOpenWiki }: TopHudProps) {
  const { state, saveStatus } = snapshot
  const [isSavesOpen, setSavesOpen] = useState(false)
  const Stats = STATS[world]

  return (
    <header className="border-b border-line bg-panel">
      <div className={`mx-auto flex flex-wrap items-center gap-x-2 gap-y-2 px-4 py-2 sm:gap-x-3 xl:gap-x-5 wide:gap-x-8 wide:py-3.5 ${PAGE_WIDTH}`}>
        <div className="max-sm:hidden">
          <h1 className="text-base leading-5 font-bold text-amber">Alpha Desk</h1>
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
                className={`px-1.5 py-1.5 text-xs whitespace-nowrap -outline-offset-2 sm:px-3 sm:text-sm ${
                  id === world ? 'bg-amber font-semibold text-ink' : 'text-amber hover:bg-raised'
                }`}
              >
                {label}
                <Waiting count={id === world ? 0 : (getNeeds(state, id)?.length ?? 0)} note="Things that need you there" isTight />
              </button>
            ))}
          </div>
        )}

        {/* Below the buttons until there is room for one line with everything. */}
        <dl className="grid grow grid-cols-2 gap-x-6 gap-y-1 max-xl:order-last max-xl:w-full sm:flex sm:flex-wrap wide:gap-x-10">
          <Stats state={state} />
        </dl>

        <div className="ml-auto flex items-center gap-2">
          <div role="group" aria-label="Game speed" className="flex overflow-hidden rounded border border-line">
            {getOfferedSpeeds().map((speed) => (
              <button
                key={speed}
                type="button"
                aria-pressed={state.speed === speed}
                onClick={() => gameStore.dispatch((s) => setGameSpeed(s, speed))}
                className={`px-2 py-1.5 text-xs -outline-offset-2 sm:px-3 sm:text-sm ${
                  state.speed === speed ? 'bg-amber font-semibold text-ink' : 'hover:bg-raised'
                }`}
              >
                {speed === 0 ? 'Pause' : speed === 1 ? 'Play' : `${speed}x`}
              </button>
            ))}
          </div>
          <Menu label="Menu" isAlarmed={saveStatus === 'failed'}>
            <div className="sm:hidden"><BuildLabel /></div>
            {onOpenWiki && (
              <button type="button" onClick={onOpenWiki} className={BUTTON} {...hint('Explains everything in the game')}>
                Wiki
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                gameStore.save()
                setSavesOpen(true)
              }}
              className={saveStatus === 'failed' ? `${BUTTON} border-down text-down` : BUTTON}
              {...hint('Saves the game now. Here you also download, copy or import a save.')}
            >
              {saveStatus === 'failed' ? 'Save failed' : 'Save / Load'}
            </button>
            {!state.afk.run && (
              <button type="button" onClick={() => gameStore.dispatch(startAfk)} className={BUTTON} {...topicHint('afk')}>
                AFK mode
              </button>
            )}
            <NumberStyleButton className={BUTTON} />
            <ResetButton />
          </Menu>
        </div>
      </div>
      {isSavesOpen && <SaveWindow snapshot={snapshot} onClose={() => setSavesOpen(false)} />}
    </header>
  )
}

function FirmStats({ state }: { state: GameState }) {
  const hud = getHudView(state)
  return (
    <>
      <Stat label="Net worth" help="netWorth" value={formatMoney(hud.netWorth)} />
      <Stat label="Cash" help="cash" value={formatMoney(hud.cash)} />
      <Stat
        label={<>Dividends<span className="max-sm:hidden"> {PER}</span></>}
        value={formatMinuteRate(hud.dividendsPerMinute)}
        help="dividends"
      />
      <Stat
        label={<><span className="max-sm:hidden">Overhead c</span><span className="sm:hidden">C</span>overage</>}
        value={formatPercent(hud.overheadCoverage, 0)}
        help="coverage"
        warn={hud.overheadCoverage < 1}
      />
      {hud.unpaid > 0 && (
        <Stat
          label="Unpaid costs"
          value={formatMoney(hud.unpaid)}
          help="unpaid"
          warn
        />
      )}
      {hud.loan > 0 && (
        <Stat
          label="Loan left"
          value={formatMoney(hud.loan)}
          help="rescue"
        />
      )}
    </>
  )
}

function CompanyStats({ state }: { state: GameState }) {
  const hud = getCompanyHud(state)
  const startup = getStartupView(state)
  if (!hud && startup) {
    return (
      <>
        <Stat label="Company" help="startup" value={startup.name} />
        <Stat label="Cash" help="accounts" value={formatMoney(startup.cash)} />
        <Stat label={`Left over ${PER}`} help="startup" value={formatMinuteRate(startup.flow.profit)} warn={startup.flow.profit < 0} />
      </>
    )
  }
  if (!hud) return <Stat label="Company" help="ownCompany" value="Not founded yet" />
  return (
    <>
      <Stat label="Company" help="ownCompany" value={hud.name} />
      <Stat label="Cash" help="accounts" value={formatMoney(hud.cash)} />
      <Stat label={`Profit ${PER}`} help="ownCompany" value={formatRate(hud.profitAnnual)} warn={hud.profitAnnual < 0} />
      {hud.loan > 0 && <Stat label="Owed to the bank" help="loan" value={formatMoney(hud.loan)} />}
    </>
  )
}

/** The numbers of each world. They never mix, because the money does not either. */
const STATS: Record<WorldId, (props: { state: GameState }) => ReactNode> = {
  firm: FirmStats,
  company: CompanyStats,
}

interface StatProps {
  label: ReactNode
  value: string
  help: TopicId
  warn?: boolean
}

function Stat({ label, value, help, warn = false }: StatProps) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs xl:block">
      <dt className="text-muted">
        <Term id={help}>{label}</Term>
      </dt>
      <dd className={`font-semibold tabular-nums sm:text-sm xl:text-base wide:text-lg ${warn ? 'text-down' : ''}`}>{value}</dd>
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
