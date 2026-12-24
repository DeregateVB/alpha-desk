import { GOODS } from '../src/data/goods'
import { formatDays } from '../src/components/format'
import { lasts, PACE, type PaceStep } from '../src/data/pace'
import { RARITIES } from '../src/data/rarities'
import { SECTORS } from '../src/data/sectors'
import { SKILL_TREES } from '../src/data/skillTrees'
import { LISTED_STOCKS } from '../src/data/stocks'
import { TABS, WORLDS, type WorldId } from '../src/data/tabs'
import type { TopicEntry } from '../src/help/types'

/** Lists of the game that no topic of the wiki shows. */

export const listStocks = (): TopicEntry[] =>
  SECTORS.map(({ id }) => {
    const names = LISTED_STOCKS.filter(({ sector }) => sector === id).map((stock) => stock.name)
    return { name: `${id} (${names.length})`, text: names.join(', ') }
  })

export const listPace = (): TopicEntry[] =>
  Object.entries(PACE).map(([step, { name, for: text }]) => ({
    name: `${name}, about ${formatDays(lasts(step as PaceStep))}`,
    text,
  }))

export const listGoods = (): TopicEntry[] => {
  const names = new Map(GOODS.map(({ id, name }) => [id, name]))
  return GOODS.map(({ name, inputs }) => ({
    name,
    text: inputs.length > 0 ? `Made from ${inputs.map(({ goodId }) => names.get(goodId)).join(', ')}.` : '',
  }))
}

export const listRarities = (): TopicEntry[] =>
  Object.values(RARITIES).map(({ name, mostChange }) => ({
    name,
    text: `Changes a single number by at most ${Math.round(mostChange * 100)}%.`,
  }))

/** The branches of one tree, each with all of its steps. */
export const listBranches = (treeId: string) => (): TopicEntry[] =>
  (SKILL_TREES[treeId]?.branches ?? []).map(({ name, description, steps }) => ({
    name,
    text: `${description} Steps: ${steps.map((step) => step.name).join(', ')}.`,
  }))

export const listNamed = (entries: readonly { name: string; description: string }[]) => (): TopicEntry[] =>
  entries.map(({ name, description }) => ({ name, text: description }))

export const listTabs = (): TopicEntry[] =>
  TABS.map(({ label, worlds }) => {
    const shownIn: readonly WorldId[] = worlds
    const names = WORLDS.filter(({ id }) => shownIn.includes(id)).map((world) => world.label)
    return { name: label, text: names.join(' and ') }
  })
