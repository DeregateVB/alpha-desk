import { describe, expect, it } from 'vitest'
import { ROLES } from '../src/data/roles'
import { createInitialState } from '../src/engine/state'
import { getOpenTopics, getTopic, searchTopics, TOPICS } from '../src/help'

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
