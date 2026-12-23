import { hint } from './hints'
/** Filled in by `vite.config.ts` while the game is built. */
declare const __BUILD_INFO__: import('../../buildInfo').BuildInfo

const { version, updatedAt } = __BUILD_INFO__

const SHORT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const FULL = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'long' })

/** Which version this is, and when it was finished, in the player's own time zone. */
export function BuildLabel() {
  const date = updatedAt === null ? null : new Date(updatedAt)
  return (
    <p className="text-xs text-muted" {...hint(date ? `Last updated ${FULL.format(date)}` : undefined)}>
      {version && <span className="block">Version {version}</span>}
      {date && <span className="block">Updated {SHORT.format(date)}</span>}
    </p>
  )
}
