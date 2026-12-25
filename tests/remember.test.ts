import { afterEach, describe, expect, it } from 'vitest'
import { rememberEach, rememberWhile } from '../src/engine/remember'
import { hashText } from '../src/engine/rng'
import { setSwitchedOff } from '../src/engine/switches'

afterEach(() => setSwitchedOff())

describe('work that is done once', () => {
  it('asks once for each subject', () => {
    let times = 0
    const read = rememberEach((subject: { value: number }) => (times++, subject.value))
    const [a, b] = [{ value: 1 }, { value: 2 }]
    expect([read(a), read(b), read(a), read(b)]).toEqual([1, 2, 1, 2])
    expect(times).toBe(2)
  })

  it('asks again once a switch has changed', () => {
    let answer = 1
    const read = rememberWhile((_subject: object) => answer)
    const subject = {}
    read(subject)
    answer = 2
    expect(read(subject)).toBe(1)
    setSwitchedOff(['feature:clients'])
    expect(read(subject)).toBe(2)
  })
})

describe('hashes of texts', () => {
  // How it was written when the first games were saved. People and luck follow from it.
  const old = (text: string): number =>
    [...text].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0, 0x811c9dc5)

  it('stay as in old games', () => {
    for (const text of ['', 'watch:staff-1:AAPL', 'Zoë 🚀 Käse', '\ud83d']) expect(hashText(text)).toBe(old(text))
  })

  it('can go on from the first half of a text', () => {
    expect(hashText('AAPL', hashText('watch:staff-1:'))).toBe(hashText('watch:staff-1:AAPL'))
  })
})
