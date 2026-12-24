import { useState } from 'react'
import { ChangelogWindow } from './ChangelogWindow'
import { hint } from './hints'

/** Filled in by `vite.config.ts` while the game is built. */
declare const __BUILD_INFO__: import('../../buildInfo').BuildInfo

const { version, updatedAt } = __BUILD_INFO__

const SHORT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Which version this is, and when it was finished, in the player's own time zone. Opens the changelog. */
export function BuildLabel() {
  const [isOpen, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group text-left text-xs text-muted"
        {...hint('Shows what changed in each version')}
      >
        {version && <span className="block">Version {version}</span>}
        {updatedAt && <span className="block">Updated {SHORT.format(new Date(updatedAt))}</span>}
        <span className="block text-amber group-hover:underline">What’s new</span>
      </button>
      {isOpen && <ChangelogWindow facts={__BUILD_INFO__} onClose={() => setOpen(false)} />}
    </>
  )
}
