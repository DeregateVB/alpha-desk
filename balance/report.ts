import { isNumber, mean, standardError } from './statistics'
import type { Finding, JobResult, Measure, Results, Scenario, Verdict } from './types'

/** Turns results into Markdown. */

const VERDICT_LABELS: Readonly<Record<Verdict, string>> = {
  problem: 'PROBLEM',
  unclear: 'UNCLEAR',
  ok: 'ok',
}

export function collectResults(jobResults: readonly JobResult[]): Results {
  // They arrive in the order in which the games ended.
  const bySeed = [...jobResults].sort((a, b) => a.job.seed - b.job.seed)
  return (variantId, measureId) =>
    bySeed
      .filter(({ job }) => job.variantId === variantId)
      .map(({ values }) => values[measureId] ?? null)
}

export const runChecks = ({ checks }: Scenario, results: Results): Finding[] =>
  checks.map((check) => check(results))

/**
 * The variants whose games could still change an answer. Without checks somebody wants the
 * numbers, so all of them count. A check says by itself which variants it reads.
 */
export function getOpenVariants(scenario: Scenario, jobResults: readonly JobResult[]): string[] {
  const all = scenario.variants.map(({ id }) => id)
  if (scenario.checks.length === 0) return all
  const results = collectResults(jobResults)
  const open = new Set<string>()
  for (const check of scenario.checks) {
    const read: string[] = []
    const { isSure } = check((variantId, measureId) => {
      read.push(variantId)
      return results(variantId, measureId)
    })
    if (!isSure) for (const id of read) open.add(id)
  }
  return all.filter((id) => open.has(id))
}

/** The average, and how far off it may be by chance. */
function formatCell(values: readonly (number | null)[], { format }: Measure): string {
  const known = values.filter(isNumber)
  if (known.length === 0) return 'never'
  const error = 2 * standardError(known)
  const spread = Number.isFinite(error) && error > 0 ? ` ±${format(error).replace('year ', '')}` : ''
  const share = known.length < values.length ? ` (${known.length} of ${values.length})` : ''
  return `${format(mean(known))}${spread}${share}`
}

export function formatReport(
  scenario: Scenario,
  jobResults: readonly JobResult[],
  games: number,
  years: number,
): string {
  const { question, setup, variants, measures } = scenario
  const results = collectResults(jobResults)
  const row = (cells: readonly string[]) => `| ${cells.join(' | ')} |`
  const least = Math.min(...variants.map(({ id }) => jobResults.filter(({ job }) => job.variantId === id).length))
  const count = least < games ? `${least} to ${games}` : `${games}`
  return [
    `## ${question}`,
    '',
    `${setup} ${count} games of ${years} market years each.`,
    '',
    row(['', ...measures.map(({ label }) => label)]),
    row(['---', ...measures.map(() => '---:')]),
    ...variants.map(({ id, label }) =>
      row([label, ...measures.map((measure) => formatCell(results(id, measure.id), measure))]),
    ),
    '',
    ...runChecks(scenario, results).map(
      ({ verdict, text }) => `- **${VERDICT_LABELS[verdict]}** ${text}`,
    ),
    '',
  ].join('\n')
}
