import { describe, expect, it } from 'vitest'
import { CHANGE_FILES, getReleases, parseChange } from '../src/changelog'
import { HISTORY } from '../src/changelog/history'

describe('changelog', () => {
  it.each(CHANGE_FILES)('says in few words what is new: $name', ({ change }) => {
    expect(change.title).not.toBe('')
    for (const text of [change.title, ...change.points]) expect(text.length).toBeLessThanOrEqual(160)
  })

  it('lists every old version once', () => {
    const versions = HISTORY.map(({ version }) => version)
    expect(versions).toEqual([...new Set(versions)].sort((a, b) => b - a))
  })

  it('reads a title and points', () => {
    expect(parseChange('# New\r\n\r\n- One\n- Two\n')).toEqual({ title: 'New', points: ['One', 'Two'] })
  })

  it('puts changes into the version that brought them, newest first', () => {
    const file = (name: string) => ({ name, change: { title: name, points: [] } })
    const facts = { dates: ['2026-01-01T00:00:00Z'], changes: { 'a.md': 500, 'b.md': 501, 'c.md': 500 } }
    const releases = getReleases(facts, ['a.md', 'b.md', 'c.md', 'open.md'].map(file))
    expect(releases.slice(0, 3).map(({ version, changes }) => [version, changes.length])).toEqual([[null, 1], [501, 1], [500, 2]])
    expect(releases.at(-1)).toMatchObject({ version: 1, date: '2026-01-01T00:00:00Z' })
  })
})
