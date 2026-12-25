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

/** Whether every answer is certain already. Without checks somebody wants the numbers, so all games count. */
export function isSettled(scenario: Scenario, jobResults: readonly JobResult[]): boolean {
  const findings = runChecks(scenario, collectResults(jobResults))
  return findings.length > 0 && findings.every(({ isSure }) => isSure)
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
  return [
    `## ${question}`,
    '',
    `${setup} ${games} games of ${years} market years each.`,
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
