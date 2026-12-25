import { BOSS_USUAL_SKILL, TICKS_PER_DAY, VERDICT_WORTH_TELLING } from '../data/config'
import type { AssetId, BossPostId, CompanyState, GameState, InquiryReason, StaffMember, Verdict } from '../types/game'
import { getKnown, getToldMove, getVerdicts } from './inquiries'
import { getAssetLabel } from './listings'
import { isFeatureOn } from './switches'

/** What the player hears from analysts about the people who run a company: words, and never the truth. */

const REASONS: Readonly<Record<InquiryReason, string>> = {
  newCeo: 'it has a new CEO',
  newTeam: 'it has new people',
  followed: 'your traders follow it',
  unknown: 'nobody knows its people yet',
}

/** From the best down. The first that fits. */
const GRADES: readonly { above: number; text: string }[] = [
  { above: 17, text: 'Outstanding' },
  { above: 6, text: 'Good' },
  { above: -6, text: 'Average' },
  { above: -17, text: 'Weak' },
  { above: -Infinity, text: 'Poor' },
]

const SURE: readonly { above: number; text: string }[] = [
  { above: 0.85, text: 'nearly certain' },
  { above: 0.65, text: 'quite sure' },
  { above: 0.45, text: 'not very sure' },
  { above: -Infinity, text: 'only guessing' },
]

const findWord = (words: typeof GRADES, value: number): string => words.find(({ above }) => value > above)?.text ?? ''

export interface VerdictView {
  analyst: string
  /** How sure they say they are. It can be too much. */
  sure: string
  daysAgo: number
  /** What it means for the stock, next to what the price says already. */
  outlook: string
  /** What they think of each person who is still there, by job. */
  grades: Readonly<Record<BossPostId, string>>
}

function describeOutlook(move: number): string {
  if (Math.abs(move) < VERDICT_WORTH_TELLING) return 'The price knows it already.'
  return move > 0 ? 'These people will do more for it than the price says.' : 'These people will do it more harm than the price says.'
}

function view(state: GameState, company: CompanyState, verdict: Verdict): VerdictView {
  return {
    analyst: state.staff.find(({ id }) => id === verdict.analystId)?.name ?? 'An analyst',
    sure: findWord(SURE, verdict.sure),
    daysAgo: Math.max(0, Math.floor((state.tick - verdict.tick) / TICKS_PER_DAY)),
    outlook: describeOutlook(getToldMove(verdict)),
    grades: Object.fromEntries(getKnown(verdict, company).map(([postId, skill]) => [postId, findWord(GRADES, skill - BOSS_USUAL_SKILL)])),
  }
}

/** Null if none of the player's analysts knows any of its people. */
export function getVerdictView(state: GameState, id: AssetId): VerdictView | null {
  const company = state.companies[id]
  const verdict = getVerdicts(state)?.(id)
  if (!company || !verdict || getKnown(verdict, company).length === 0) return null
  return view(state, company, verdict)
}

export interface JudgedCompany {
  id: AssetId
  /** To put them in order. */
  move: number
  text: string
}

/** Every company that an analyst has looked into, the most promising first. */
export function getJudgedCompanies(state: GameState): JudgedCompany[] {
  const getVerdict = getVerdicts(state)
  if (!getVerdict) return []
  return [...new Set(state.inquiries.verdicts.map(({ assetId }) => assetId))]
    .flatMap((id): JudgedCompany[] => {
      const verdict = getVerdict(id)
      if (!verdict) return []
      const move = getToldMove(verdict)
      return [{ id, move, text: Math.abs(move) < VERDICT_WORTH_TELLING ? 'As the price says' : move > 0 ? 'Better than its price' : 'Worse than its price' }]
    })
    .sort((a, b) => b.move - a.move)
}

/** What an analyst looks into now. Null for nothing. */
export function describeInquiry(state: GameState, analyst: StaffMember): string | null {
  const work = Object.hasOwn(state.inquiries.work, analyst.id) ? state.inquiries.work[analyst.id] : undefined
  if (!work || !isFeatureOn('inquiries') || !isFeatureOn('bosses')) return null
  return `Finds out who runs ${getAssetLabel(state, work.assetId).name}, because ${REASONS[work.reason]}: ${Math.floor(work.done * 100)}% done`
}
