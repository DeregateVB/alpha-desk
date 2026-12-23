import { useState } from 'react'
import { AfkPanel } from './components/AfkPanel'
import { Briefing } from './components/Briefing'
import { DevSwitches } from './components/DevSwitches'
import { FindNotice } from './components/FindNotice'
import { FirstHire } from './components/FirstHire'
import { JustHappened } from './components/JustHappened'
import { NewsTicker } from './components/NewsTicker'
import { RescueBanner } from './components/RescueBanner'
import { SCREENS } from './components/screens'
import { TopHud } from './components/TopHud'
import { WORLDS, type TabId, type WorldId } from './data/tabs'
import { getAfkView } from './engine/afk'
import { isDevMode } from './engine/devMode'
import { findWorld, getTabs, getWorlds } from './engine/worlds'
import { useGame } from './hooks/useGame'

export function App() {
  const snapshot = useGame()
  const [wantedWorld, setWorld] = useState<WorldId>(WORLDS[0].id)
  /** The tab that was open last in each world. */
  const [lastTabs, setLastTabs] = useState<Partial<Record<WorldId, TabId>>>({})
  const [companyId, setCompanyId] = useState<string | null>(null)

  const worlds = getWorlds()
  const world = (worlds.find(({ id }) => id === wantedWorld) ?? WORLDS[0]).id
  const tabs = getTabs(world)
  const active = tabs.find(({ id }) => id === lastTabs[world]) ?? tabs[0]

  const openTab = (id: TabId) => {
    const target = findWorld(id, world)
    setWorld(target)
    setLastTabs((last) => ({ ...last, [target]: id }))
  }
  const openCompany = (id: string | null) => {
    setCompanyId(id)
    openTab('companies')
  }
  const hud = <TopHud snapshot={snapshot} worlds={worlds} world={world} onOpenWorld={setWorld} />

  const afk = getAfkView(snapshot.state)
  if (afk) {
    return (
      <>
        {hud}
        <AfkPanel view={afk} />
      </>
    )
  }

  return (
    <>
      {hud}
      <div className="mx-auto max-w-7xl px-4 pb-10">
        <NewsTicker snapshot={snapshot} onOpen={() => openTab('news')} />
        <JustHappened snapshot={snapshot} world={world} onOpenTab={openTab} />
        {world === 'firm' && (
          <>
            <FindNotice snapshot={snapshot} onOpen={() => openTab('gems')} />
            <RescueBanner snapshot={snapshot} />
            <FirstHire snapshot={snapshot} />
          </>
        )}
        <Briefing snapshot={snapshot} onOpenTab={openTab} />
        <nav aria-label="Sections" className="mb-5 flex overflow-x-auto border-b border-line">
          {tabs.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-current={id === active?.id ? 'page' : undefined}
              onClick={() => openTab(id)}
              className={`border-b-2 px-4 py-3 text-sm whitespace-nowrap -outline-offset-2 ${
                id === active?.id
                  ? 'border-amber text-text'
                  : 'border-transparent text-muted hover:text-text'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
        <main>{active && SCREENS[active.id](snapshot, { companyId, openCompany, openTab })}</main>
        {isDevMode() && <DevSwitches />}
      </div>
    </>
  )
}
