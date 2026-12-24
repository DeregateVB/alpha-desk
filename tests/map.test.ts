import { describe, expect, it } from 'vitest'
import { filterTree, NO_FILTER } from '../map/filter'
import { flatten, getParentNo, getTree, POINTS, RETIRED } from '../map/map'
import { NEXT_STEPS, PARKED } from '../map/next'
import { FEATURES } from '../src/data/features'
import { TABS } from '../src/data/tabs'
import { SWITCH_GROUPS } from '../src/engine/switchList'
import { TOPICS } from '../src/help'

const NODES = getTree(POINTS).flatMap(flatten)
const NUMBERS = POINTS.map(({ no }) => no)

/** What the game has and the map does not show. Add a point to `map/points/` for each. */
const getMissing = (inGame: readonly string[], onMap: readonly (string | undefined)[]) =>
  inGame.filter((id) => !onMap.includes(id))

describe('map of the game', () => {
  it('gives every point a number of its own, under one that exists', () => {
    expect(new Set(NUMBERS).size).toBe(NUMBERS.length)
    expect(NUMBERS.filter((no) => !/^[1-9]\d*(\.[1-9]\d*)*$/.test(no))).toEqual([])
    const lost = NUMBERS.filter((no) => {
      const parent = getParentNo(no)
      return parent !== null && !NUMBERS.includes(parent)
    })
    expect(lost).toEqual([])
    expect(NODES).toHaveLength(POINTS.length)
  })

  it('never uses the number of a deleted point again', () => {
    expect(NUMBERS.filter((no) => RETIRED.includes(no))).toEqual([])
  })

  it('says something about every point', () => {
    expect(NODES.filter(({ name, text }) => !name || !text).map(({ no }) => no)).toEqual([])
  })

  it('only names other points that exist', () => {
    const texts = NODES.flatMap(({ text, review }) => [text, review?.why ?? '', review?.fix ?? ''])
    const named = texts.flatMap((text) => text.match(/\d+\.\d+\.\d+/g) ?? [])
    expect(named.filter((no) => !NUMBERS.includes(no))).toEqual([])
  })

  it('plans only with points that exist', () => {
    const planned = [...NEXT_STEPS.flatMap(({ points }) => points.map(({ no }) => no)), ...PARKED]
    expect(planned.filter((no) => !NUMBERS.includes(no))).toEqual([])
  })

  it('shows every feature, tab, topic of the wiki and kind of entry in the game', () => {
    expect(getMissing(Object.keys(FEATURES), POINTS.map(({ feature }) => feature))).toEqual([])
    expect(getMissing(TABS.map(({ id }) => id), POINTS.map(({ tab }) => tab))).toEqual([])
    expect(getMissing(TOPICS.map(({ id }) => id), POINTS.map(({ topic }) => topic))).toEqual([])
    const groups = SWITCH_GROUPS.map(({ label }) => label)
    expect(getMissing(groups, POINTS.map(({ group }) => group))).toEqual([])
    expect(POINTS.filter(({ group }) => group && !groups.includes(group))).toEqual([])
  })

  it('calls what has a feature or a tab part of the game', () => {
    expect(POINTS.filter(({ feature, tab, is }) => (feature || tab) && is !== 'game')).toEqual([])
  })

  it('finds a number with everything above and below it', () => {
    const found = filterTree(getTree(POINTS), { ...NO_FILTER, search: '2.3.1' }).flatMap(flatten)
    expect(found.map(({ no }) => no)).toEqual(['2', '2.3', '2.3.1'])
  })
})
