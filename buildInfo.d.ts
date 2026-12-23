/** What a build says about itself. */
export interface BuildInfo {
  /** Goes up by one with every finished change on `main`. Null when git cannot tell. */
  version: string | null
  /** When that change was finished, as an ISO date. */
  updatedAt: string | null
}

export function readBuildInfo(): BuildInfo
