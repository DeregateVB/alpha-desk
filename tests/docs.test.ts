import { describe, expect, it } from 'vitest'

const [rules = ''] = Object.values(read(import.meta.glob('../CLAUDE.md', { query: '?raw', import: 'default', eager: true })))
const docs = read(import.meta.glob('../docs/*.md', { query: '?raw', import: 'default', eager: true }))
const engine = Object.keys(import.meta.glob('../src/engine/**/*.ts')).map((path) => path.replace('../src/engine/', ''))

function read(files: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(Object.entries(files).map(([path, text]) => [path.replace('../', ''), String(text)]))
}

/** Every session reads CLAUDE.md as a whole, so each word there is paid for again and again. */
describe('docs', () => {
  it('keep what every session reads short', () => {
    expect(rules.length).toBeLessThan(12_000)
  })

  it.each(Object.keys(docs))('can be found from CLAUDE.md: %s', (path) => {
    expect(rules).toContain(path)
  })

  it('say what each file of the engine is for, and name none that is gone', () => {
    const listed = docs['docs/files.md'] ?? ''
    // A row can name several files. Only the first one has its folder. A folder stands for all in it.
    const named = listed
      .split('\n')
      .filter((row) => row.startsWith('| `src/engine/'))
      .flatMap((row) => [...(row.split('|')[1] ?? '').matchAll(/`([^`]+)`/g)].map(([, name = '']) => name.replace('src/engine/', '')))
    const isListed = (name: string) => named.includes(name.replace(/\/.*/, '/'))
    expect(engine.filter((name) => !isListed(name))).toEqual([])
    expect(named.filter((name) => !engine.some((file) => file.replace(/\/.*/, '/') === name))).toEqual([])
  })
})
