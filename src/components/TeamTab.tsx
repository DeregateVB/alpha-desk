import { getFactoryView } from '../engine/factoryView'
import type { GameSnapshot } from '../engine/store'
import { FactoryPeople } from './FactoryPeople'

/** Everyone who works for the player's company. */
export function TeamTab({ snapshot }: { snapshot: GameSnapshot }) {
  const view = getFactoryView(snapshot.state)
  if (!view) return <p className="text-sm text-muted">Found your company first. Then you can hire people for it.</p>
  return (
    <>
      <p role="alert" className="min-h-5 text-sm text-down">{snapshot.error}</p>
      <FactoryPeople view={view} />
    </>
  )
}
