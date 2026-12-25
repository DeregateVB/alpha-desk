import { expect, test } from 'vitest'

/** `scripts/ready.js` leaves the slow tests out if none of these folders changed. */
const PLAYED = ['src/engine/', 'src/data/', 'src/types/', 'balance/', 'tests/']

const FILES = import.meta.glob<string>(
  ['../src/{engine,data,types}/**/*.ts', '../balance/**/*.ts', './*.ts', '!../balance/scratch/**'],
  { query: '?raw', import: 'default', eager: true },
)

/** Where an import leads, from the folder of the repository. */
const resolve = (file: string, target: string): string =>
  new URL(target, `file:///tests/${file}`).pathname.slice(1)

test('slow tests see nothing but the folders that ready.js looks at', () => {
  const outside = Object.entries(FILES)
    .filter(([file, text]) => !/^\.\/.*\.test\.ts$/.test(file) || /tags: 'slow'/.test(text))
    .flatMap(([file, text]) =>
      [...text.matchAll(/(?:from|import|glob<.*>\()\s*\(?'(\.[^']+)'/g)]
        .map(([, target = '']) => resolve(file, target))
        .filter((path) => !PLAYED.some((folder) => path.startsWith(folder)))
        .map((path) => `${file} sees ${path}`),
    )
  expect(outside).toEqual([])
})
