/**
 * `npm run land -- --title "feat: ..." --body <file>`: puts a branch online that `npm run ready`
 * passed. Pushes it, opens the pull request, waits for the check on GitHub, merges, waits until
 * Vercel has it online, and starts the branch again from main. Only for work that may be merged.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { getTree, git, hasPassed, isAncestor, requireClean, ROOT, stop, tryGit, wait } from './shared.js'

const CHECK = 'build'
const HOST = 'Vercel'
const LOOK_EVERY_SECONDS = 10
const CHECK_MINUTES = 5
const HOST_MINUTES = 3

const { values } = parseArgs({ options: { title: { type: 'string' }, body: { type: 'string' } } })
if (!values.title || !values.body) stop('it needs --title and --body with a file.')

const repo = git('remote', 'get-url', 'origin').match(/([^/:]+\/[^/]+?)(\.git)?$/)?.[1]
const [owner] = repo.split('/')
const branch = git('branch', '--show-current')
if (!branch || branch === 'main') stop('it needs a branch of its own.')

requireClean()
requireReady()
push()
const head = git('rev-parse', 'HEAD')
const number = openPullRequest()
console.log(`Pull request: https://github.com/${repo}/pull/${number}`)

const check = await waitFor(CHECK_MINUTES, () => {
  const found = api(`commits/${head}/check-runs`)?.check_runs.find(({ name }) => name === CHECK)
  return found?.status === 'completed' ? found : null
})
if (check?.conclusion !== 'success') stop(`the check "${CHECK}" on GitHub ${check ? `ended with ${check.conclusion}: ${check.html_url}` : 'takes too long'}.`)

requireReady()
const merged = api(`pulls/${number}/merge`, 'PUT', { merge_method: 'squash', sha: head })
if (!merged?.merged) stop('GitHub did not merge it.')
git('fetch', '-q', 'origin', 'main')
git('checkout', '-q', '-B', branch, 'origin/main')
// The merged commits on GitHub's copy of the branch are in main now, so nothing is lost.
tryGit('push', '-q', `--force-with-lease=${branch}:${head}`, 'origin', `HEAD:refs/heads/${branch}`)
console.log(`Merged as ${merged.sha.slice(0, 7)}. The branch starts again from main.`)

const online = await waitFor(HOST_MINUTES, () => {
  const found = api(`commits/${merged.sha}/status`)?.statuses.find(({ context }) => context === HOST)
  return found && found.state !== 'pending' ? found : null
})
if (online?.state !== 'success') stop(`it is merged, but ${HOST} ${online ? `says ${online.state}: ${online.target_url}` : 'has not answered yet'}.`)
console.log('ONLINE.')

/** Two branches that each pass alone can break the build together. */
function requireReady() {
  git('fetch', '-q', 'origin', 'main')
  if (!isAncestor('origin/main', 'HEAD')) stop('main has moved. Run "npm run ready" again, then this.')
  if (!hasPassed(getTree())) stop('this version has not passed. Run "npm run ready" first.')
}

function push() {
  const remote = tryGit('ls-remote', 'origin', `refs/heads/${branch}`).text.split(/\s/)[0]
  const args = ['push', '-q', '-u', 'origin', `HEAD:refs/heads/${branch}`]
  if (remote && !(tryGit('fetch', '-q', 'origin', branch).ok && isAncestor(remote, 'HEAD'))) {
    // Only what is in main already may be replaced.
    const old = api(`pulls?state=closed&head=${owner}:${branch}`) ?? []
    if (!old.some(({ merged_at, head }) => merged_at && head.sha === remote)) stop(`the branch on GitHub has work that is missing here (${remote.slice(0, 7)}).`)
    args.push(`--force-with-lease=${branch}:${remote}`)
  }
  const pushed = tryGit(...args)
  if (!pushed.ok) stop(pushed.text)
}

function openPullRequest() {
  const [open] = api(`pulls?state=open&head=${owner}:${branch}`) ?? []
  const text = { title: values.title, body: readFileSync(values.body, 'utf8') }
  const pull = open
    ? api(`pulls/${open.number}`, 'PATCH', text)
    : api('pulls', 'POST', { ...text, head: branch, base: 'main' })
  if (!pull) stop('GitHub did not open the pull request.')
  // Nice to have, so a refusal does not matter.
  api(`issues/${pull.number}/assignees`, 'POST', { assignees: [owner] })
  return pull.number
}

/** Null if GitHub refuses. */
function api(path, method = 'GET', input) {
  const args = ['api', '-X', method, `repos/${repo}/${path}`, ...(input ? ['--input', '-'] : [])]
  const { status, stdout, stderr } = spawnSync('gh', args, { cwd: ROOT, encoding: 'utf8', input: input && JSON.stringify(input) })
  if (status === 0) return JSON.parse(stdout)
  if (method !== 'GET') console.log(stderr.trim().slice(0, 300))
  return null
}

async function waitFor(minutes, look) {
  for (let left = minutes * 60; left > 0; left -= LOOK_EVERY_SECONDS) {
    const found = look()
    if (found) return found
    await wait(LOOK_EVERY_SECONDS)
  }
  return null
}
