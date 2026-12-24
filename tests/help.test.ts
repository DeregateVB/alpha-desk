import { TABS, type TabDefinition } from '../src/data/tabs'
import { describe, expect, it } from 'vitest'
import { FEATURES } from '../src/data/features'
import { ROLES } from '../src/data/roles'
import { createInitialState } from '../src/engine/state'
import { isSwitchKey } from '../src/engine/switchList'
import { getSwitchKey, setSwitchedOff } from '../src/engine/switches'
import { getOpenTopics, getTopic, searchTopics, TOPICS } from '../src/help'

const ALL_TABS = Object.fromEntries(TOPICS.flatMap(({ tab }) => (tab ? [[tab, tab]] : [])))

describe('wiki', () => {
  it('has every topic once, with links that lead somewhere', () => {
    expect(new Set(TOPICS.map(({ id }) => id)).size).toBe(TOPICS.length)
    for (const { id, related = [] } of TOPICS) {
      for (const other of related) expect(getTopic(other), `${id} links to ${other}`).toBeDefined()
      expect(related).not.toContain(id)
    }
  })

  it('keeps hints short, and has no empty or broken text', () => {
    const state = createInitialState()
    for (const topic of TOPICS) {
      expect(topic.short.length, topic.id).toBeLessThanOrEqual(160)
      const values = topic.now?.(state) ?? []
      const entries = topic.list?.entries() ?? []
      if (topic.list) expect(entries.length, topic.id).toBeGreaterThan(0)
      const texts = [
        topic.title,
        topic.short,
        ...(topic.more ?? []),
        ...(topic.sums ?? []),
        ...entries.flatMap(({ name, text }) => [name, text]),
        ...values.flatMap(({ label, value }) => [label, value]),
      ]
      for (const text of texts) {
        expect(text.trim(), topic.id).not.toBe('')
        expect(text, topic.id).not.toMatch(/undefined|NaN|\[object/)
      }
    }
  })

  it('explains every role in the office', () => {
    for (const role of Object.keys(ROLES)) expect(getTopic(role), role).toBeDefined()
  })

  it('explains every feature, and hides it while it is off', () => {
    const open = (off: string[]) => {
      setSwitchedOff(off)
      const ids = getOpenTopics(ALL_TABS).map(({ needs }) => needs)
      setSwitchedOff()
      return ids
    }
    for (const key of TOPICS.flatMap(({ needs = [] }) => needs)) expect(isSwitchKey(key), key).toBe(true)
    for (const id of Object.keys(FEATURES)) {
      const key = getSwitchKey('feature', id)
      expect(open([]), `Add a topic with needs: '${key}'`).toContain(key)
      expect(open([key])).not.toContain(key)
    }
  })

  it('leads only to subtabs that exist', () => {
    for (const { id, tab, page } of TOPICS) {
      if (!page) continue
      const pages = tab ? ((TABS as readonly TabDefinition[]).find((entry) => entry.id === tab)?.pages ?? []).map(({ id }) => id) : []
      expect(pages, id).toContain(page)
    }
  })

  it('hides topics of a tab that is not in the game', () => {
    const open = getOpenTopics({ market: 'Market' })
    expect(open.some(({ tab }) => tab === 'market')).toBe(true)
    expect(open.some(({ tab }) => tab === 'staff')).toBe(false)
  })

  it('finds topics by their text, best ones first', () => {
    expect(searchTopics(TOPICS, 'burnout')[0]?.id).toBe('burnout')
    expect(searchTopics(TOPICS, 'zebra')).toEqual([])
    expect(searchTopics(TOPICS, ' ')).toBe(TOPICS)
  })
})
