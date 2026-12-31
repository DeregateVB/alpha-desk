import { ITEMS_BY_ID } from '../data/items'
import { SKILL_BOOKS, TITLES } from '../data/honours'
import { OFFICES } from '../data/offices'
import { TRAITS_BY_ID } from '../data/traits'
import type { FeatId, GameState, HonourNeeds, SkillBook, StaffMember, TitlePerk } from '../types/game'
import { isFeatureOn, onlyOn } from './switches'

/**
 * Title perks and skill books. Both are earned like items, by what was counted in `feats`,
 * and are kept among the perks of a person, so a save needs nothing new for them.
 * To remove one, delete its entry.
 */

/** How many great people make a roster that others talk about. */
const STAR_ROSTER = 5

const getFor = <T extends TitlePerk | SkillBook>(list: readonly T[], role: string): readonly T[] =>
  onlyOn('perk', list).filter(
    ({ kind, roles }) => roles.includes(role) && isFeatureOn(kind === 'book' ? 'skillBooks' : 'titles'),
  )

/** What has to be counted for this job. */
export const getHonourFeats = (role: string): FeatId[] =>
  [...getFor(TITLES, role), ...getFor(SKILL_BOOKS, role)].flatMap(({ needs }) => Object.keys(needs) as FeatId[])

const costOf = (officeId: string): number => OFFICES.find(({ id }) => id === officeId)?.cost ?? 0

const isStar = ({ traits }: Pick<StaffMember, 'traits'>): boolean =>
  traits.some((id) => {
    const rarity = TRAITS_BY_ID.get(id)?.rarity
    return rarity === 'legendary' || rarity === 'mythical'
  })

function isMet(state: GameState, member: StaffMember, { needs, office, mythicalItem, starRoster }: HonourNeeds): boolean {
  if (Object.entries(needs).some(([feat, goal]) => (member.feats[feat as FeatId] ?? 0) < goal)) return false
  if (office && costOf(state.office.tierId) < costOf(office)) return false
  if (mythicalItem && !member.items.some((id) => ITEMS_BY_ID.get(id)?.rarity === 'mythical')) return false
  return !starRoster || state.staff.filter(isStar).length >= STAR_ROSTER
}

/** Gives a person what they have newly earned, and says so in the journal. */
export function grantHonours(state: GameState, member: StaffMember): { member: StaffMember; found: (TitlePerk | SkillBook)[] } {
  const found = [...getFor(TITLES, member.role), ...getFor(SKILL_BOOKS, member.role)].filter(
    (entry) => !member.perks.includes(entry.id) && isMet(state, member, entry),
  )
  if (found.length === 0) return { member, found }
  // Whoever learns by plan reads what they find after everything else.
  const read = found.flatMap((entry) => (entry.kind === 'book' && entry.steps.length > 0 ? [`${entry.id}-line`] : []))
  const { skillPlan } = member
  return {
    member: {
      ...member,
      perks: [...member.perks, ...found.map(({ id }) => id)],
      skillPlan: skillPlan.length > 0 ? [...skillPlan, ...read] : skillPlan,
    },
    found,
  }
}
