/** What a build says about itself. */
export interface BuildInfo {
  /** Goes up by one with every finished change on `main`. Null when git cannot tell. */
  version: string | null
  /** When that change was finished, as an ISO date. */
  updatedAt: string | null
  /** When each version was finished, starting with version 1. Empty when git cannot tell. */
  dates: string[]
  /** The version that brought each file of the changelog, by file name. */
  changes: Record<string, number>
}

export function readBuildInfo(): BuildInfo
