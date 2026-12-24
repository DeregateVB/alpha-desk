import { useState } from 'react'
import { AfkPanel } from './components/AfkPanel'
import { Briefing } from './components/Briefing'
import { DevSwitches } from './components/DevSwitches'
import { EventDecision } from './components/EventDecision'
import { FindNotice } from './components/FindNotice'
import { FirstHire } from './components/FirstHire'
import { hint } from './components/hints'
import { HintLayer } from './components/HintLayer'
import { JustHappened } from './components/JustHappened'
import { NewsTicker } from './components/NewsTicker'
import { RescueBanner } from './components/RescueBanner'
import { RoadCard } from './components/RoadCard'
import { SavingsList } from './components/SavingsList'
import { SCREENS } from './components/screens'
import { TopHud } from './components/TopHud'
import { WORLDS, type TabId, type WorldId } from './data/tabs'
import { getAfkView } from './engine/afk'
import { isDevMode } from './engine/devMode'
import { countLearners } from './engine/tabNotes'
import { findWorld, getTabs, getWorlds } from './engine/worlds'
import type { TopicId } from './help'
import { useGame } from './hooks/useGame'

export function App() {
  const snapshot = useGame()
  const [wantedWorld, setWorld] = useState<WorldId>(WORLDS[0].id)
  /** The tab that was open last in each world. */
  const [lastTabs, setLastTabs] = useState<Partial<Record<WorldId, TabId>>>({})
  const [topicId, setTopicId] = useState<TopicId | null>(null)
  const [companyId, setCompanyId] = useState<string | null>(null)

  const worlds = getWorlds()
  const world = (worlds.find(({ id }) => id === wantedWorld) ?? WORLDS[0]).id
  const tabs = getTabs(world, snapshot.state)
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
  const openTopic = (id: TopicId) => {
    setTopicId(id)
    openTab('wiki')
  }
  const hud = { snapshot, worlds, world, onOpenWorld: setWorld }

  const afk = getAfkView(snapshot.state)
  if (afk) {
    return (
      <>
        <TopHud {...hud} />
        <AfkPanel view={afk} />
        <HintLayer />
      </>
    )
  }

  return (
    <>
      <TopHud {...hud} onOpenWiki={() => openTab('wiki')} />
      <div className="mx-auto max-w-7xl px-4 pb-10">
        <NewsTicker snapshot={snapshot} onOpen={() => openTab('news')} />
        <JustHappened snapshot={snapshot} world={world} onOpenTab={openTab} />
        <EventDecision snapshot={snapshot} world={world} />
        <RoadCard snapshot={snapshot} world={world} tab={active?.id} onOpenTab={openTab} />
        <SavingsList snapshot={snapshot} world={world} />
        {world === 'firm' && (
          <>
            <FindNotice snapshot={snapshot} onOpen={() => openTab('gems')} />
            <RescueBanner snapshot={snapshot} />
            <FirstHire snapshot={snapshot} />
          </>
        )}
        <Briefing snapshot={snapshot} world={world} onOpenTab={openTab} onOpenWorld={setWorld} />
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
              <Learners count={countLearners(id, snapshot.state)} />
            </button>
          ))}
        </nav>
        <main>
          {active && SCREENS[active.id](snapshot, { world, companyId, openCompany, topicId, openTopic, openTab })}
        </main>
        {isDevMode() && <DevSwitches />}
      </div>
      <HintLayer onOpenTopic={openTopic} />
    </>
  )
}

/** People in a tab who wait for the player to spend their skill points. */
function Learners({ count }: { count: number }) {
  if (count === 0) return null
  const text = `${count} ${count === 1 ? 'person has' : 'people have'} skill points to spend`
  return (
    <span aria-label={text} className="ml-1.5 rounded bg-raised px-1.5 py-0.5 text-xs text-amber tabular-nums" {...hint(text)}>
      {count}
    </span>
  )
}
