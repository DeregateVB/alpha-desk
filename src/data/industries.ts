import type { IndustryDefinition, ProductBranch } from '../types/game'
import { DAYS_PER_YEAR, SECTION_AREA } from './config'
import { earningPrice, roundUpNice } from './money'
import { lasts } from './pace'
import { SITE_TIERS } from './sites'

type Drafts<T> = readonly [T, ...T[]]

/** Lines bring no price. `saving` says how long one takes to earn it, in `medium` steps of the pace. */
type BranchDraft = Omit<ProductBranch, 'line'> & {
  line: Omit<ProductBranch['line'], 'cost'> & { saving: number }
}

/** `firstLines` is how many lines the bank pays for, next to the first building. */
type IndustryDraft = Omit<IndustryDefinition, 'line' | 'branches' | 'foundingLoan'> &
  Pick<BranchDraft, 'line'> & { firstLines: number; branches?: Drafts<BranchDraft> }

/** What a maker of computers can build. Append to add a branch. Its good needs a `market`. */
const COMPUTERS: Drafts<BranchDraft> = [
  {
    goodId: 'office-pcs',
    name: 'Office computers',
    description: 'Large orders and calm prices. Little profit on each one, so it takes many.',
    netMargin: 0.19,
    marketAnnual: 900_000_000,
    line: { name: 'Office line', saving: 2, revenueAnnual: 2_000_000, area: 180, upkeepAnnual: 30_000, buildDays: lasts('short', 0.8) },
  },
  {
    goodId: 'gaming-pcs',
    name: 'Gaming computers',
    description: 'Players want the newest and pay for it. Demand jumps up and down with the games.',
    netMargin: 0.25,
    marketAnnual: 350_000_000,
    line: { name: 'Gaming line', saving: 2.2, revenueAnnual: 1_700_000, area: 180, upkeepAnnual: 45_000, buildDays: lasts('short', 1) },
  },
  {
    goodId: 'laptops',
    name: 'Laptops',
    description: 'The largest group of buyers. Difficult to build, so the lines are expensive.',
    netMargin: 0.23,
    marketAnnual: 1_200_000_000,
    line: { name: 'Laptop line', saving: 2.1, revenueAnnual: 2_500_000, area: 160, upkeepAnnual: 60_000, buildDays: lasts('short', 1.3) },
  },
  {
    goodId: 'workstations',
    name: 'Workstations',
    description: 'The best margins, but there are few buyers, and they know exactly what is good.',
    netMargin: 0.3,
    marketAnnual: 60_000_000,
    line: { name: 'Workstation line', saving: 2.2, revenueAnnual: 1_300_000, area: 180, upkeepAnnual: 45_000, buildDays: lasts('short', 1) },
  },
  {
    goodId: 'servers',
    name: 'Servers',
    description: 'Data centers order a lot and never forget a failure. Expensive lines that need space.',
    netMargin: 0.26,
    marketAnnual: 1_500_000_000,
    line: { name: 'Server line', saving: 2.2, revenueAnnual: 4_000_000, area: 320, upkeepAnnual: 130_000, buildDays: lasts('short', 1.6) },
  },
]

/** What builders need. The first is what a new company starts with, unless the player picks another. */
const BUILDING_MATERIALS: Drafts<BranchDraft> = [
  {
    goodId: 'concrete',
    name: 'Concrete',
    description: 'Every building needs it. Cheap lines and calm prices, but it is heavy, so trucks cost a lot.',
    netMargin: 0.19,
    marketAnnual: 600_000_000,
    line: { name: 'Mixing plant', saving: 2.2, revenueAnnual: 1_700_000, area: 190, upkeepAnnual: 35_000, buildDays: lasts('short', 0.8) },
  },
  {
    goodId: 'wood-parts',
    name: 'Wooden house parts',
    description: 'Small lines that are quick to build. Follows the homes, up and down.',
    netMargin: 0.22,
    marketAnnual: 350_000_000,
    line: { name: 'Saw line', saving: 2.1, revenueAnnual: 1_250_000, area: 180, upkeepAnnual: 25_000, buildDays: lasts('short', 0.7) },
  },
  {
    goodId: 'beams',
    name: 'Steel beams',
    description: 'For halls and towers. Large orders, and the price of steel decides what is left.',
    netMargin: 0.2,
    marketAnnual: 700_000_000,
    line: { name: 'Rolling line', saving: 2.3, revenueAnnual: 3_200_000, area: 330, upkeepAnnual: 70_000, buildDays: lasts('short', 1.3) },
  },
  {
    goodId: 'windows',
    name: 'Windows and glass',
    description: 'Buyers look closely, so quality pays here. The ovens need a lot of power.',
    netMargin: 0.24,
    marketAnnual: 450_000_000,
    line: { name: 'Glass oven', saving: 2.3, revenueAnnual: 2_500_000, area: 240, upkeepAnnual: 70_000, buildDays: lasts('short', 1.2) },
  },
]

/** What a maker of parts can build. Other companies put them into their computers. */
const COMPUTER_PARTS: Drafts<BranchDraft> = [
  {
    goodId: 'boards',
    name: 'Circuit boards',
    description: 'Every computer needs one. Calm prices, and buyers who stay as long as you deliver.',
    netMargin: 0.2,
    marketAnnual: 500_000_000,
    line: { name: 'Board line', saving: 2.1, revenueAnnual: 1_600_000, area: 170, upkeepAnnual: 30_000, buildDays: lasts('short', 0.8) },
  },
  {
    goodId: 'screens',
    name: 'Screens',
    description: 'Large lines for laptops and desks. The price of chemicals and power decides what is left.',
    netMargin: 0.21,
    marketAnnual: 700_000_000,
    line: { name: 'Screen line', saving: 2.3, revenueAnnual: 2_600_000, area: 260, upkeepAnnual: 60_000, buildDays: lasts('short', 1.3) },
  },
  {
    goodId: 'graphics',
    name: 'Graphics cards',
    description: 'Follows the games. Everyone wants the best card, and nobody the second best.',
    netMargin: 0.26,
    marketAnnual: 400_000_000,
    line: { name: 'Card line', saving: 2.4, revenueAnnual: 2_200_000, area: 170, upkeepAnnual: 80_000, buildDays: lasts('short', 1.2) },
  },
  {
    goodId: 'memory',
    name: 'Memory and storage',
    description: 'Prices jump further than anywhere else. Very expensive lines that earn a lot in good times.',
    netMargin: 0.27,
    marketAnnual: 900_000_000,
    line: { name: 'Memory line', saving: 2.5, revenueAnnual: 4_000_000, area: 300, upkeepAnnual: 150_000, buildDays: lasts('short', 2) },
  },
]

/**
 * What the player's own company can make. The industries are different on purpose,
 * and some are simply better once they run. A good that is no `endProduct` makes it a
 * supplier, which lives from its reputation (`BRAND_KINDS`). A new one needs a good from `GOODS`:
 * its recipe decides which prices hurt, and how much work people do. Never rename
 * or remove a shipped id, because saved companies refer to it.
 *
 * `netMargin` is before the costs of sites, lines, the manager and the loan.
 */
const DRAFTS: Drafts<IndustryDraft> = [
  {
    id: 'clothing',
    name: 'Clothing',
    description: 'The cheapest way to start. It lives from many hands, so a good manager matters most here.',
    goodId: 'clothing',
    netMargin: 0.2,
    firstLines: 4,
    marketAnnual: 120_000_000,
    dirtLoss: 0.08,
    permitTimeMult: 0.7,
    line: { name: 'Sewing line', saving: 1.7, revenueAnnual: 800_000, area: 150, upkeepAnnual: 8_000, buildDays: lasts('short', 0.5) },
  },
  {
    id: 'food',
    name: 'Food and drinks',
    description: 'A steady business with thin margins. Harvests and transport decide what is left.',
    goodId: 'food',
    netMargin: 0.18,
    firstLines: 4,
    marketAnnual: 250_000_000,
    dirtLoss: 0.25,
    permitTimeMult: 1,
    line: { name: 'Filling line', saving: 2, revenueAnnual: 1_000_000, area: 200, upkeepAnnual: 15_000, buildDays: lasts('short', 0.8) },
  },
  {
    id: 'car-parts',
    name: 'Car parts',
    description: 'Supplies the makers of cars. A solid middle way that depends on the price of metals.',
    goodId: 'car-parts',
    netMargin: 0.2,
    firstLines: 3,
    marketAnnual: 400_000_000,
    dirtLoss: 0.08,
    permitTimeMult: 1,
    line: { name: 'Press line', saving: 2.1, revenueAnnual: 1_500_000, area: 250, upkeepAnnual: 30_000, buildDays: lasts('short', 1) },
  },
  {
    id: 'paper',
    name: 'Packaging',
    description: 'Supplies nearly everyone with wood and paper. Cheap lines that need a lot of space, and trucks for bulky goods.',
    goodId: 'paper',
    netMargin: 0.19,
    firstLines: 4,
    marketAnnual: 300_000_000,
    dirtLoss: 0.05,
    permitTimeMult: 1,
    line: { name: 'Paper line', saving: 1.9, revenueAnnual: 1_300_000, area: 450, upkeepAnnual: 25_000, buildDays: lasts('short', 0.8) },
  },
  {
    id: 'chips',
    name: 'Computer chips',
    description: 'Supplies the makers of electronics. High margins, but the dearest lines for their size, and dirt ruins more than anywhere else.',
    goodId: 'chips',
    netMargin: 0.3,
    firstLines: 2,
    marketAnnual: 1_500_000_000,
    dirtLoss: 0.45,
    permitTimeMult: 1.5,
    line: { name: 'Wafer line', saving: 2.6, revenueAnnual: 5_000_000, area: 400, upkeepAnnual: 220_000, buildDays: lasts('short', 2.5) },
  },
  {
    id: 'electronics',
    name: 'Electronics',
    description: 'Earns a lot on little space, but the lines are expensive and chips have to be bought.',
    goodId: 'electronics',
    netMargin: 0.22,
    firstLines: 3,
    marketAnnual: 800_000_000,
    dirtLoss: 0.2,
    permitTimeMult: 1,
    line: { name: 'Assembly line', saving: 2.3, revenueAnnual: 2_000_000, area: 180, upkeepAnnual: 45_000, buildDays: lasts('short', 1.2) },
  },
  {
    ...BUILDING_MATERIALS[0],
    id: 'building-materials',
    name: 'Building materials',
    description: 'Supplies everyone who builds, and that includes you: your own new sites cost less and are never held up. Business follows building booms.',
    branches: BUILDING_MATERIALS,
    firstLines: 3,
    dirtLoss: 0.1,
    permitTimeMult: 1,
  },
  {
    ...COMPUTER_PARTS[0],
    id: 'computer-parts',
    name: 'Computer parts',
    description: 'Supplies the makers of computers. When they sell a lot, your parts are wanted, and you can move on to the part that is short.',
    branches: COMPUTER_PARTS,
    firstLines: 3,
    dirtLoss: 0.25,
    permitTimeMult: 1,
  },
  {
    ...COMPUTERS[0],
    id: 'computers',
    name: 'Computers',
    description: 'Needs many inputs, and has the most ways to go. Start with one kind of computer and add others whenever you see a chance.',
    branches: COMPUTERS,
    firstLines: 3,
    dirtLoss: 0.15,
    permitTimeMult: 1,
  },
  {
    id: 'medicine',
    name: 'Medicine',
    description: 'The best margins of all. Permits take three times as long, and the first loan weighs heavily.',
    goodId: 'medicine',
    netMargin: 0.32,
    firstLines: 2,
    marketAnnual: 1_000_000_000,
    dirtLoss: 0.3,
    permitTimeMult: 3,
    line: { name: 'Clean room', saving: 2.3, revenueAnnual: 3_000_000, area: 250, upkeepAnnual: 70_000, buildDays: lasts('short', 2) },
  },
  {
    id: 'cars',
    name: 'Cars',
    description: 'An end product that needs a large site from the start. Slow and heavy, but huge.',
    goodId: 'cars',
    netMargin: 0.24,
    firstLines: 2,
    marketAnnual: 3_000_000_000,
    dirtLoss: 0.08,
    permitTimeMult: 1.5,
    line: { name: 'Car line', saving: 2.3, revenueAnnual: 12_000_000, area: 2_500, upkeepAnnual: 300_000, buildDays: lasts('short', 2.5) },
  },
]

/** What a line costs follows from what it earns, so all of them can change at once in `money.ts`. */
const priceLine = ({ netMargin, line: { saving, ...line } }: Pick<BranchDraft, 'netMargin' | 'line'>) => ({
  ...line,
  cost: earningPrice((line.revenueAnnual * netMargin - line.upkeepAnnual) / DAYS_PER_YEAR, 'medium', saving),
})

const priceBranch = (draft: BranchDraft): ProductBranch => ({ ...draft, line: priceLine(draft) })

/** Share of the loan that is left once the first building and lines are paid, for wages until orders come. */
const LOAN_RESERVE = 0.2

/** The permit, the first building and the first lines, and something to live from. */
function getFoundingLoan(line: ProductBranch['line'], firstLines: number): number {
  const area = line.area * firstLines
  const tier = SITE_TIERS.find((site) => site.area >= area) ?? SITE_TIERS[0]
  const building = (tier.cost * Math.ceil(area / SECTION_AREA) * SECTION_AREA) / tier.area
  return roundUpNice((tier.permitFee + building + firstLines * line.cost) / (1 - LOAN_RESERVE))
}

function createIndustry({ firstLines, branches, ...draft }: IndustryDraft): IndustryDefinition {
  const line = priceLine(draft)
  const [first, ...others] = branches ?? []
  return {
    ...draft,
    line,
    foundingLoan: getFoundingLoan(line, firstLines),
    ...(first && { branches: [priceBranch(first), ...others.map(priceBranch)] as const }),
  }
}

const [FIRST, ...OTHERS] = DRAFTS
export const INDUSTRIES: readonly [IndustryDefinition, ...IndustryDefinition[]] = [
  createIndustry(FIRST),
  ...OTHERS.map(createIndustry),
]

export const INDUSTRIES_BY_ID: ReadonlyMap<string, IndustryDefinition> = new Map(
  INDUSTRIES.map((industry) => [industry.id, industry]),
)
