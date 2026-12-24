import type { MapNode } from './map'
import type { PointState } from './types'

export interface MapFilter {
  /** Empty: every state. */
  states: readonly PointState[]
  /** Only what Peter asked for. */
  wishes: boolean
  search: string
}

export const NO_FILTER: MapFilter = { states: [], wishes: false, search: '' }

export const hasFilter = ({ states, wishes, search }: MapFilter): boolean =>
  states.length > 0 || wishes || search.trim() !== ''

function fits(node: MapNode, { states, wishes, search }: MapFilter): boolean {
  if (states.length > 0 && !states.includes(node.is)) return false
  if (wishes && !node.wish) return false
  const entries = node.entries.flatMap(({ name, text }) => [name, text])
  const text = [node.name, node.text, ...entries].join(' ').toLowerCase()
  const isNumber = (word: string) => node.no === word || node.no.startsWith(`${word}.`)
  return search.toLowerCase().split(/\s+/).filter(Boolean).every((word) => isNumber(word) || text.includes(word))
}

/** What fits, with everything above it. `isFit: false` marks what is only there as the way to it. */
export function filterTree(nodes: readonly MapNode[], filter: MapFilter): ShownNode[] {
  return nodes.flatMap((node) => {
    const children = filterTree(node.children, filter)
    const isFit = fits(node, filter)
    return isFit || children.length > 0 ? [{ ...node, children, isFit }] : []
  })
}

export interface ShownNode extends MapNode {
  isFit: boolean
  children: readonly ShownNode[]
}
