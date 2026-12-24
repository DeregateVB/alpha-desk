import { getFactoryView } from '../engine/factoryView'
import type { GameSnapshot } from '../engine/store'
import { KeyPeople, Plants, Workers } from './FactoryPeople'
import type { Navigation } from './screens'
import { TabPages } from './TabPages'

interface TeamTabProps {
  snapshot: GameSnapshot
  navigation: Navigation
}

/** Everyone who works for the player's company. */
export function TeamTab({ snapshot, navigation }: TeamTabProps) {
  const { pickedId, pick, openTab } = navigation
  const view = getFactoryView(snapshot.state)
  if (!view) return <p className="text-sm text-muted">Found your company first. Then you can hire people for it.</p>
  return (
    <TabPages
      tabId="team"
      snapshot={snapshot}
      navigation={navigation}
      pages={{
        people: () => <KeyPeople view={view} pickedId={pickedId} onPick={pick} />,
        plants: () => (
          <Plants plants={view.plants} onChoose={(siteId) => openTab('team', { page: 'people', picked: `${siteId}/` })} />
        ),
        workers: () => <Workers view={view} />,
      }}
    />
  )
}
