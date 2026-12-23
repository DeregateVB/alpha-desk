import { useEffect, useRef, useState } from 'react'
import { importSave } from '../engine/actions'
import { gameStore } from '../engine/store'
import type { GameState } from '../types/game'
import { hint } from './hints'

/** Moves a game between the browser and the desktop app, or keeps a copy of it. */
export function SaveFileButtons({ state, className }: { state: GameState; className: string }) {
  const input = useRef<HTMLInputElement>(null)
  /** A chosen file that waits for the player's OK, because it replaces the game. */
  const [chosen, setChosen] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (chosen === null) return
    const timer = setTimeout(() => setChosen(null), 8000)
    return () => clearTimeout(timer)
  }, [chosen])

  const onImport = () => {
    setError(null)
    if (chosen === null) return input.current?.click()
    const result = gameStore.dispatch((s) => importSave(s, chosen))
    if (result.ok) gameStore.save()
    else setError(result.error)
    setChosen(null)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => download(state)}
        className={className}
        {...hint('Saves your game as a file, to keep it or to open it elsewhere')}
      >
        Export
      </button>
      <button
        type="button"
        onClick={onImport}
        className={chosen === null ? className : `${className} border-down text-down`}
        {...hint('Goes on with a game from a file. It replaces the game you have here.')}
      >
        {chosen === null ? 'Import' : 'Replace this game?'}
      </button>
      {error && (
        <span role="alert" className="text-xs text-down">
          {error}
        </span>
      )}
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="Save file"
        className="hidden"
        onChange={async ({ target }) => {
          const file = target.files?.[0]
          // The same file can then be chosen again.
          target.value = ''
          if (file) setChosen(await file.text())
        }}
      />
    </>
  )
}

function download(state: GameState): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `alpha-desk-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
