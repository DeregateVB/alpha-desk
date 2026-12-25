import { useState } from 'react'
import type { ActionResult } from '../engine/actions'
import { giveLevels, giveMoney, giveSkillPoints, startTestGame } from '../engine/actions/dev'
import { parseSave } from '../engine/save'
import { gameStore } from '../engine/store'
import type { GameState } from '../types/game'
import { formatMoney } from './format'
import { useGame } from '../hooks/useGame'

/** The ready-made firms that the balance tool makes. Fetched only when one is picked. */
const STATIONS = Object.entries(
  import.meta.glob<string>('../../balance/stations/*.gz', { query: '?url', import: 'default', eager: true }),
)
  .map(([path, url]) => {
    const [, hours = 0, firm = 0] = path.match(/firm-(\d+)h-(\d+)/)?.map(Number) ?? []
    return { url, label: `${hours} hours, firm ${firm}` }
  })

const MONEY = [1e4, 1e6, 1e8, 1e10]
const LEVELS = [1, 5, 20]
const POINTS = [1, 5, 20]

const BUTTON = 'rounded border border-line px-3 py-1.5 text-xs hover:bg-raised disabled:opacity-50'

async function fetchStation(url: string) {
  const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer())
  // Some servers say that a .gz is only packed for the way, and then the browser unpacks it.
  const isPacked = bytes[0] === 0x1f && bytes[1] === 0x8b
  const body = new Blob([bytes]).stream()
  return parseSave(await new Response(isPacked ? body.pipeThrough(new DecompressionStream('gzip')) : body).text())
}

function give(action: (state: GameState) => ActionResult) {
  if (gameStore.dispatch(action).ok) gameStore.save()
}

/** Only in dev mode: jumps ahead, to look at what comes late in the game. */
export function DevConsole() {
  const { state } = useGame()
  const [message, setMessage] = useState('')

  const load = async (url: string) => {
    setMessage('Loading…')
    const loaded = await fetchStation(url).catch(() => null)
    if (!loaded) return setMessage('This firm could not be loaded.')
    give((s) => startTestGame(s, loaded))
    setMessage('')
  }

  const row = <T,>(label: string, values: readonly T[], text: (value: T) => string, pick: (value: T) => void) => (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="w-28 text-muted">{label}</span>
      {values.map((value) => (
        <button key={text(value)} type="button" onClick={() => pick(value)} className={BUTTON}>
          {text(value)}
        </button>
      ))}
    </div>
  )

  return (
    <>
      {state.testGame && (
        <p className="fixed bottom-2 left-2 z-50 rounded border border-line bg-panel px-2 py-1 text-xs font-semibold">
          Test game
        </p>
      )}
      <details className="mt-10 rounded border border-line bg-panel p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Console for testing</summary>
        <p className="mt-3 max-w-prose text-xs text-muted">
          Whatever you use here turns this into a test game with a save of its own. Your real game
          stays as it is.
        </p>
        {row('Load a firm', STATIONS, (s) => s.label, (s) => void load(s.url))}
        {row('Give money', MONEY, (n) => `+${formatMoney(n)}`, (n) => give((s) => giveMoney(s, n)))}
        {row('Give levels', LEVELS, (n) => `+${n}`, (n) => give((s) => giveLevels(s, n)))}
        {row('Skill points', POINTS, (n) => `+${n}`, (n) => give((s) => giveSkillPoints(s, n)))}
        <p role="status" className="mt-2 text-xs text-muted">{message}</p>
        <button type="button" disabled={!state.testGame} onClick={gameStore.leaveTestGame} className={BUTTON}>
          Delete the test game and go back to mine
        </button>
      </details>
    </>
  )
}
