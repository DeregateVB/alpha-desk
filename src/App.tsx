import { useLayoutEffect, useRef, useState } from 'react'
import { AfkPanel } from './components/AfkPanel'
import { Briefing } from './components/Briefing'
import { DevConsole } from './components/DevConsole'
import { DevSwitches } from './components/DevSwitches'
import { EventDecision } from './components/EventDecision'
import { Finder, FindButton, useFindKey } from './components/Finder'
import { FirstHire } from './components/FirstHire'
import { HintLayer } from './components/HintLayer'
import { JustHappened } from './components/JustHappened'
import { NeedsYou } from './components/NeedsYou'
import { NewsTicker } from './components/NewsTicker'
import { RescueBanner } from './components/RescueBanner'
import { RoadCard } from './components/RoadCard'
import { ShortLines } from './components/ShortLines'
import { PAGE_WIDTH } from './components/layout'
import { SCREENS, type Place } from './components/screens'
import { TabStrip } from './components/TabStrip'
import { useNumberStyle } from './components/numberStyle'
import { TopHud } from './components/TopHud'
import { WORLDS, type TabId, type WorldId } from './data/tabs'
import { getAfkView } from './engine/afk'
import { isDevMode } from './engine/devMode'
import { getWaiting } from './engine/tabNotes'
import { findWorld, getHome, getPages, getTabs, getWorlds } from './engine/worlds'
import type { TopicId } from './help'
import { useGame } from './hooks/useGame'

export function App() {
  const snapshot = useGame()
  useNumberStyle()
  const [wantedWorld, setWorld] = useState<WorldId>(WORLDS[0].id)
  /** The tab that was open last in each world. */
  const [lastTabs, setLastTabs] = useState<Partial<Record<WorldId, TabId>>>({})
  /** The subtab that was open last in each tab. */
  const [lastPages, setLastPages] = useState<Partial<Record<TabId, string>>>({})
  /** Who or what was picked last, by tab and subtab. */
  const [picks, setPicks] = useState<Readonly<Record<string, string | null>>>({})
  const [topicId, setTopicId] = useState<TopicId | null>(null)
  const [companyId, setCompanyId] = useState<string | null>(null)

  const worlds = getWorlds()
  const world = (worlds.find(({ id }) => id === wantedWorld) ?? WORLDS[0]).id
  const tabs = getTabs(world, snapshot.state)
  const active = tabs.find(({ id }) => id === lastTabs[world]) ?? tabs[0]

  const isHome = active?.id === getHome(world, snapshot.state)
  const pages: readonly { id: string }[] = active ? getPages(active.id, world, snapshot.state) : []
  const pageId = pages.find(({ id }) => id === lastPages[active?.id ?? 'wiki'])?.id ?? pages[0]?.id ?? null
  const pickKey = `${active?.id}/${pageId}`
  const pickedId = picks[pickKey] ?? null

  const [isFinding, setFinding] = useState(false)
  useFindKey(() => setFinding(true))

  const openTab = (id: TabId, { page, picked }: Place = {}) => {
    const target = findWorld(id, world)
    setWorld(target)
    setLastTabs((last) => ({ ...last, [target]: id }))
    if (page !== undefined) setLastPages((last) => ({ ...last, [id]: page }))
    if (picked !== undefined) setPicks((last) => ({ ...last, [`${id}/${page}`]: picked }))
  }
  const openCompany = (id: string | null) => {
    setCompanyId(id)
    openTab('companies')
  }
  const openTopic = (id: TopicId) => {
    setTopicId(id)
    openTab('wiki')
  }
  const place = `${pickKey}/${pickedId}/${companyId}/${topicId}`
  const main = useScrollToTop(place, pickedId !== null)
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
      <div ref={watchHeader} className="sticky top-0 z-10 bg-ink">
        <TopHud {...hud} onOpenWiki={() => openTab('wiki')} />
        <div className={`mx-auto flex items-stretch px-4 ${PAGE_WIDTH}`}>
          <div className="min-w-0 grow">
            <TabStrip
              label="Sections"
              look="main"
              tabs={tabs.map(({ id, label }) => ({ id, label, ...getWaiting(snapshot.state, id) }))}
              open={active?.id}
              onOpen={(id) => openTab(id)}
            />
          </div>
          <FindButton onClick={() => setFinding(true)} />
        </div>
      </div>
      <div className={`mx-auto px-4 pb-10 ${PAGE_WIDTH}`}>
        <NewsTicker snapshot={snapshot} onOpen={() => openTab('news')} />
        <JustHappened snapshot={snapshot} world={world} onOpenTab={openTab} />
        {isHome ? (
          // A large monitor has room for what needs the player and the briefing side by side.
          <div className="items-start gap-x-3 wide:grid wide:grid-cols-2 [&>section:only-of-type]:col-span-2">
            <NeedsYou snapshot={snapshot} world={world} openTab={openTab} />
            <div className="wide:order-first wide:col-span-2">
              {world === 'firm' && (
                <>
                  <RescueBanner snapshot={snapshot} />
                  <FirstHire snapshot={snapshot} />
                </>
              )}
              <EventDecision snapshot={snapshot} world={world} />
            </div>
            <Briefing snapshot={snapshot} world={world} />
          </div>
        ) : (
          <ShortLines snapshot={snapshot} world={world} onOpen={() => openTab(getHome(world, snapshot.state))} />
        )}
        <RoadCard snapshot={snapshot} world={world} tab={active?.id} pageId={pageId} openTab={openTab} />
        <main ref={main} className="scroll-mt-[calc(var(--header-height)+1rem)] pt-2">
          {active &&
            SCREENS[active.id](snapshot, {
              world,
              companyId,
              openCompany,
              topicId,
              openTopic,
              openTab,
              pageId,
              pickedId,
              pick: (id) => setPicks((last) => ({ ...last, [pickKey]: id })),
            })}
        </main>
        {isDevMode() && (
          <>
            <DevConsole />
            <DevSwitches />
          </>
        )}
      </div>
      {isFinding && (
        <Finder
          state={snapshot.state}
          world={world}
          onClose={() => setFinding(false)}
          onOpen={({ place, picked, companyId: id }) => {
            if (id !== undefined) openCompany(id)
            else openTab(place.tab, { page: place.page, picked })
          }}
          onOpenTopic={openTopic}
        />
      )}
      <HintLayer onOpenTopic={openTopic} />
    </>
  )
}

/** In pixels. Anything higher up is behind the header. */
const HIDDEN_ABOVE = 90

/** Another page starts at its top, also if the player was far down on the last one. */
function useScrollToTop(place: string, isPicked: boolean) {
  const main = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const box = main.current
    if (!box) return
    // On a phone, what was picked takes the place of the list.
    const fillsScreen = isPicked && !window.matchMedia('(min-width: 48rem)').matches
    if (fillsScreen || box.getBoundingClientRect().top < HIDDEN_ABOVE) box.scrollIntoView()
  }, [place])
  return main
}

/** Tells the style sheet how much the header covers, for what stays in view below it. */
function watchHeader(box: HTMLDivElement) {
  const observer = new ResizeObserver(() =>
    document.documentElement.style.setProperty('--header-height', `${box.offsetHeight}px`),
  )
  observer.observe(box)
  return () => observer.disconnect()
}
