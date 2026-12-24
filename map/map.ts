import { SWITCH_GROUPS } from '../src/engine/switchList'
import { getTopic } from '../src/help'
import type { TopicEntry } from '../src/help/types'
import { COMPANY_POINTS } from './points/company'
import { DISPLAY_POINTS } from './points/display'
import { FIRM_POINTS } from './points/firm'
import { LATER_POINTS } from './points/later'
import { PEOPLE_POINTS } from './points/people'
import { WORLD_POINTS } from './points/world'
import type { MapPoint } from './types'

/** Every point in the order of the parts. Numbers say where each belongs. */
export const POINTS: readonly MapPoint[] = [
  ...FIRM_POINTS,
  ...COMPANY_POINTS,
  ...PEOPLE_POINTS,
  ...WORLD_POINTS,
  ...DISPLAY_POINTS,
  ...LATER_POINTS,
]

/** Numbers of points that were deleted. Never use one again, or old talks about it get confusing. */
export const RETIRED: readonly string[] = []

/** A point with the words from the game filled in. */
export interface MapNode extends Omit<MapPoint, 'entries'> {
  name: string
  text: string
  entries: readonly TopicEntry[]
  children: readonly MapNode[]
}

export const getParentNo = (no: string): string | null =>
  no.includes('.') ? no.slice(0, no.lastIndexOf('.')) : null

const byNumber = (a: MapPoint, b: MapPoint): number =>
  a.no.localeCompare(b.no, 'en', { numeric: true })

function getEntries({ entries, topic, group }: MapPoint): readonly TopicEntry[] {
  const list = entries ?? (topic && getTopic(topic)?.list?.entries)
  if (list) return list()
  const switches = group === undefined ? undefined : SWITCH_GROUPS.find(({ label }) => label === group)
  return switches?.entries.map(({ name, note = '' }) => ({ name, text: note })) ?? []
}

/** The points below a number, or the big parts for null. */
export function getTree(points: readonly MapPoint[], under: string | null = null): MapNode[] {
  return points
    .filter(({ no }) => getParentNo(no) === under)
    .sort(byNumber)
    .map((point) => {
      const topic = point.topic && getTopic(point.topic)
      return {
        ...point,
        name: point.name ?? topic?.title ?? '',
        text: point.text ?? topic?.short ?? '',
        entries: getEntries(point),
        children: getTree(points, point.no),
      }
    })
}

/** A node and everything below it. */
export const flatten = (node: MapNode): MapNode[] => [node, ...node.children.flatMap(flatten)]
