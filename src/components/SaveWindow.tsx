import { useEffect, useRef, useState } from 'react'
import { importSave } from '../engine/actions'
import { getCompanyHud } from '../engine/factoryView'
import { parseSave } from '../engine/save'
import { packSave, unpackSave } from '../engine/saveText'
import { getHudView } from '../engine/selectors'
import { gameStore, type GameSnapshot } from '../engine/store'
import type { GameState } from '../types/game'
import { Dialog } from './Dialog'
import { formatWholeMoney } from './format'

const BUTTON = 'rounded border border-line px-3 py-1.5 hover:bg-raised disabled:opacity-50 disabled:hover:bg-transparent'
const TEXT_BOX = 'block w-full resize-none rounded border border-line bg-ink p-2 text-xs break-all text-muted'
const HEADING = 'mb-1 font-semibold'

/** Everything about saves: whether it worked, a copy to keep, and going on with another one. */
export function SaveWindow({ snapshot, onClose }: { snapshot: GameSnapshot; onClose: () => void }) {
  return (
    <Dialog title="Save / Load" onClose={onClose}>
      <div className="space-y-6">
        <SaveStatus snapshot={snapshot} />
        <KeepCopy />
        <LoadSave current={snapshot.state} onLoaded={onClose} />
      </div>
    </Dialog>
  )
}

function SaveStatus({ snapshot: { saveStatus, lastSavedAt } }: { snapshot: GameSnapshot }) {
  if (saveStatus === 'failed') {
    return (
      <p role="alert" className="text-down">
        The game could not be saved here. The storage may be full or blocked. Download your save below, so that
        nothing is lost.
      </p>
    )
  }
  return (
    <div>
      {lastSavedAt !== null && <p className="text-up">Saved at {new Date(lastSavedAt).toLocaleTimeString()}</p>}
      <p className="text-muted">
        The game saves itself every few seconds and when you close it. A copy keeps it safe, and moves it to another
        browser, computer or the desktop app.
      </p>
    </div>
  )
}

/** The save of the moment in which the window opened, so that the text does not change while it is copied. */
function KeepCopy() {
  const [text, setText] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const box = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    let isOpen = true
    packSave(JSON.stringify(gameStore.getSnapshot().state)).then((packed) => isOpen && setText(packed))
    return () => {
      isOpen = false
    }
  }, [])

  const copy = async () => {
    if (text === null) return
    try {
      await navigator.clipboard.writeText(text)
      setDone('Copied. Paste it somewhere safe.')
    } catch {
      box.current?.select()
      setDone('Your browser does not allow this button. The text is selected, so press Ctrl+C.')
    }
  }

  return (
    <section aria-label="Keep a copy">
      <h3 className={HEADING}>Keep a copy</h3>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={text === null}
          onClick={() => {
            if (text === null) return
            download(text)
            setDone('Download started.')
          }}
          className={BUTTON}
        >
          Download as text file
        </button>
        <button type="button" disabled={text === null} onClick={copy} className={BUTTON}>
          Copy text
        </button>
        <span role="status" className="text-up">
          {done}
        </span>
      </div>
      <textarea
        ref={box}
        readOnly
        rows={3}
        aria-label="Your save as text"
        value={text ?? ''}
        onFocus={({ target }) => target.select()}
        className={TEXT_BOX}
      />
    </section>
  )
}

const NOT_A_SAVE = 'This is not a save of Alpha Desk, a part of it is missing, or it is from a newer version.'

interface LoadSaveProps {
  current: GameState
  onLoaded: () => void
}

/** Shows what is in a save before it replaces the game. */
function LoadSave({ current, onLoaded }: LoadSaveProps) {
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [found, setFound] = useState<{ json: string; state: GameState } | null>(null)
  const [error, setError] = useState<string | null>(null)
  /** The last text that was read, because an older one may be finished later. */
  const latest = useRef('')

  const read = async (next: string) => {
    latest.current = next
    setText(next)
    setFound(null)
    setError(null)
    if (next.trim() === '') return
    const json = await unpackSave(next)
    if (latest.current !== next) return
    const state = json === null ? null : parseSave(json)
    if (json !== null && state) setFound({ json, state })
    else setError(NOT_A_SAVE)
  }

  const load = () => {
    if (!found) return
    const result = gameStore.dispatch((s) => importSave(s, found.json))
    if (!result.ok) return setError(result.error)
    gameStore.save()
    onLoaded()
  }

  return (
    <section aria-label="Import a save">
      <h3 className={HEADING}>Import a save</h3>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => input.current?.click()} className={BUTTON}>
          Choose a file
        </button>
        <span className="text-muted">or paste the text here:</span>
      </div>
      <textarea
        rows={3}
        aria-label="Text of a save"
        spellCheck={false}
        value={text}
        onChange={({ target }) => read(target.value)}
        className={TEXT_BOX}
      />
      {error && (
        <p role="alert" className="mt-3 text-down">
          {error}
        </p>
      )}
      {found && (
        <div className="mt-3 rounded border border-line p-3">
          <dl className="mb-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-muted">This save</dt>
            <dd>{describe(found.state)}</dd>
            <dt className="text-muted">Your game now</dt>
            <dd>{describe(current)}</dd>
          </dl>
          <button type="button" onClick={load} className={`${BUTTON} border-down text-down`}>
            Replace my game with this save
          </button>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept=".txt,.json,text/plain,application/json"
        aria-label="Save file"
        className="hidden"
        onChange={async ({ target }) => {
          const file = target.files?.[0]
          // The same file can then be chosen again.
          target.value = ''
          if (file) await read(await file.text())
        }}
      />
    </section>
  )
}

/** Enough to tell two games apart. */
function describe(state: GameState): string {
  const company = getCompanyHud(state)
  const people = state.staff.length
  return [
    `firm worth ${formatWholeMoney(getHudView(state).netWorth)}`,
    `${people} ${people === 1 ? 'person' : 'people'}`,
    ...(company ? [company.name] : []),
  ].join(', ')
}

function download(text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `alpha-desk-${new Date().toISOString().slice(0, 10)}.txt`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
