import type { ReactNode } from 'react'
import type { PageId, TabId } from '../data/tabs'
import type { GameSnapshot } from '../engine/store'
import { getWaiting } from '../engine/tabNotes'
import { getPages } from '../engine/worlds'
import type { Navigation } from './screens'
import { TabStrip } from './TabStrip'

interface TabPagesProps<Tab extends TabId> {
  tabId: Tab
  /** What each subtab of `data/tabs.ts` shows. */
  pages: Record<PageId<Tab>, () => ReactNode>
  snapshot: GameSnapshot
  navigation: Navigation
  /** Something short that counts for all subtabs, in the same row. */
  aside?: ReactNode
}

/** A tab with subtabs: the row with their names, and the one that is open. */
export function TabPages<Tab extends TabId>(props: TabPagesProps<Tab>) {
  const { tabId, pages, snapshot, navigation, aside } = props
  const { world, pageId, openTab } = navigation
  const all = getPages(tabId, world, snapshot.state)
  const open = all.find(({ id }) => id === pageId) ?? all[0]
  if (!open) return null
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        {all.length > 1 && (
          <TabStrip
            label="Pages"
            look="page"
            tabs={all.map(({ id, label }) => ({ id, label, ...getWaiting(snapshot.state, tabId, id) }))}
            open={open.id}
            onOpen={(page) => openTab(tabId, { page })}
          />
        )}
        {/* On a phone, what was picked needs the room. */}
        {aside && <div className={navigation.pickedId ? 'max-md:hidden' : ''}>{aside}</div>}
      </div>
      <p role="alert" className="my-1 min-h-4 text-xs text-down">{snapshot.error}</p>
      {pages[open.id]()}
    </>
  )
}
