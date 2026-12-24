import { BaseSequencer, type TestSpecification } from 'vitest/node'

/**
 * Files with one long test, longest first. Tests run at the same time only in different files,
 * so one of these at the end would leave the other cores idle for minutes.
 */
const LONGEST = ['deskSkill', 'companyOfficers', 'scenarios3', 'desk', 'scenarios4', 'growth', 'construction', 'fund', 'road']

const getPlace = ({ moduleId }: TestSpecification): number => {
  const place = LONGEST.findIndex((name) => moduleId.endsWith(`/${name}.test.ts`))
  return place < 0 ? LONGEST.length : place
}

export class LongestFirst extends BaseSequencer {
  override async sort(files: TestSpecification[]): Promise<TestSpecification[]> {
    return (await super.sort(files)).sort((a, b) => getPlace(a) - getPlace(b))
  }
}
