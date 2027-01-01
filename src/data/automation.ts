import type {
  RuleActionType,
  RuleSettings,
  RuleSizingMode,
  RuleTriggerType,
} from '../types/game'

/** Percent values are whole percents: 10 means 10%. */
export type RuleUnit = 'percent' | 'money' | 'days' | 'shares'

export interface NumberRange {
  min: number
  max: number
  step: number
}

export interface TriggerDefinition {
  /** Name of a rule with this trigger, by what it does. Lists the allowed actions. */
  names: Readonly<Partial<Record<RuleActionType, string>>>
  /** Label of the threshold. */
  label: string
  unit: RuleUnit
  threshold: NumberRange
  sizingModes: readonly RuleSizingMode[]
}

const TRADE_SIZES: readonly RuleSizingMode[] = ['percent', 'amount', 'shares']

/** What a rule can wait for. `readTrigger` in `automation.ts` measures each one. */
export const TRIGGERS: Readonly<Record<RuleTriggerType, TriggerDefinition>> = {
  dip: {
    names: { buy: 'Buy the dip', sell: 'Trailing stop' },
    label: 'Below recent high by',
    unit: 'percent',
    threshold: { min: 1, max: 90, step: 1 },
    sizingModes: TRADE_SIZES,
  },
  profit: {
    names: { sell: 'Take profit' },
    label: 'Profit after costs',
    unit: 'percent',
    threshold: { min: 1, max: 1_000, step: 1 },
    sizingModes: TRADE_SIZES,
  },
  loss: {
    names: { sell: 'Stop loss' },
    label: 'Loss after costs',
    unit: 'percent',
    threshold: { min: 1, max: 95, step: 1 },
    sizingModes: TRADE_SIZES,
  },
  regime: {
    names: { buy: 'Regime hedge', sell: 'Regime exit' },
    label: 'Act early by up to',
    unit: 'days',
    threshold: { min: 0, max: 60, step: 1 },
    sizingModes: TRADE_SIZES,
  },
  spike: {
    names: { buy: 'Raw material hedge' },
    label: 'Price above usual by',
    unit: 'percent',
    threshold: { min: 5, max: 150, step: 1 },
    sizingModes: TRADE_SIZES,
  },
  stale: {
    names: { sell: 'Stale loser review' },
    label: 'Below what it cost for',
    unit: 'days',
    threshold: { min: 10, max: 2_000, step: 10 },
    sizingModes: TRADE_SIZES,
  },
  coverage: {
    names: { buy: 'Covered dividend sweep' },
    label: 'Dividends pay this much of all costs',
    unit: 'percent',
    threshold: { min: 1, max: 500, step: 1 },
    sizingModes: ['dividends'],
  },
  dividends: {
    names: { buy: 'Dividend sweep' },
    label: 'Dividend cash reaches',
    unit: 'money',
    threshold: { min: 10, max: 1_000_000, step: 5 },
    sizingModes: ['dividends'],
  },
}

export interface SizingDefinition {
  labels: Readonly<Record<RuleActionType, string>>
  /** Null when the mode needs no number. */
  size: (NumberRange & { unit: RuleUnit }) | null
}

export const SIZING_MODES: Readonly<Record<RuleSizingMode, SizingDefinition>> = {
  percent: {
    labels: { buy: '% of free cash', sell: '% of position' },
    size: { unit: 'percent', min: 1, max: 100, step: 1 },
  },
  amount: {
    labels: { buy: 'dollars', sell: 'dollars' },
    size: { unit: 'money', min: 10, max: 1_000_000_000, step: 10 },
  },
  shares: {
    labels: { buy: 'shares', sell: 'shares' },
    size: { unit: 'shares', min: 1, max: 1_000_000, step: 1 },
  },
  dividends: {
    labels: { buy: 'all the dividend cash', sell: 'all the dividend cash' },
    size: null,
  },
}

export interface RuleTemplate {
  id: string
  name: string
  description: string
  settings: RuleSettings
}

/** Ready-made rules. Append to add content: a rule keeps no link to its template. */
export const RULE_TEMPLATES: readonly RuleTemplate[] = [
  {
    id: 'buy-the-dip',
    name: 'Buy the dip',
    description: 'Buys after a fall from the recent high.',
    settings: {
      triggerType: 'dip',
      target: { scope: 'ticker', assetId: 'adx' },
      threshold: 10,
      regimeId: null,
      actionType: 'buy',
      sizingMode: 'percent',
      size: 25,
      cooldownTicks: 400,
    },
  },
  {
    id: 'take-profit',
    name: 'Take profit',
    description: 'Closes every trade that has gained enough.',
    settings: {
      triggerType: 'profit',
      target: { scope: 'macro' },
      threshold: 20,
      regimeId: null,
      actionType: 'sell',
      sizingMode: 'percent',
      size: 100,
      cooldownTicks: 20,
    },
  },
  {
    id: 'gains-taker',
    name: 'Partial gains',
    description: 'Sells half of every trade that has gained a little, and lets the rest run.',
    settings: {
      triggerType: 'profit',
      target: { scope: 'macro' },
      threshold: 8,
      regimeId: null,
      actionType: 'sell',
      sizingMode: 'percent',
      size: 50,
      cooldownTicks: 1_200,
    },
  },
  {
    id: 'stale-loser',
    name: 'Stale loser review',
    description: 'Closes trades that have been open for long and still have not earned their costs, so that the money can work elsewhere.',
    settings: {
      triggerType: 'stale',
      target: { scope: 'macro' },
      threshold: 240,
      regimeId: null,
      actionType: 'sell',
      sizingMode: 'percent',
      size: 100,
      cooldownTicks: 200,
    },
  },
  {
    id: 'stop-loss',
    name: 'Stop loss',
    description: 'Closes every trade that lost too much, and keeps people from buying it again for a while.',
    settings: {
      triggerType: 'loss',
      target: { scope: 'macro' },
      threshold: 15,
      regimeId: null,
      actionType: 'sell',
      sizingMode: 'percent',
      size: 100,
      cooldownTicks: 20,
    },
  },
  {
    id: 'downturn-hedge',
    name: 'Downturn hedge',
    description: 'Moves cash into the inverse fund when a downturn comes.',
    settings: {
      triggerType: 'regime',
      target: { scope: 'ticker', assetId: 'adxi' },
      threshold: 15,
      regimeId: 'downturn',
      actionType: 'buy',
      sizingMode: 'percent',
      size: 40,
      cooldownTicks: 400,
    },
  },
  {
    id: 'close-hedge',
    name: 'Close the hedge',
    description: 'Sells the inverse fund when the market recovers.',
    settings: {
      triggerType: 'regime',
      target: { scope: 'ticker', assetId: 'adxi' },
      threshold: 15,
      regimeId: 'expansion',
      actionType: 'sell',
      sizingMode: 'percent',
      size: 100,
      cooldownTicks: 400,
    },
  },
  {
    id: 'input-shield',
    name: 'Oil spike hedge',
    description: 'Buys the oil fund when oil gets dear, because dear oil weighs on most other stocks. Needs a rule that sells it again.',
    settings: {
      triggerType: 'spike',
      target: { scope: 'ticker', assetId: 'fund-oil' },
      threshold: 10,
      regimeId: null,
      actionType: 'buy',
      sizingMode: 'percent',
      size: 10,
      cooldownTicks: 2_000,
    },
  },
  {
    id: 'oil-exit',
    name: 'Sell the oil fund',
    description: 'Sells the oil fund once its price has fallen from its high.',
    settings: {
      triggerType: 'dip',
      target: { scope: 'ticker', assetId: 'fund-oil' },
      threshold: 10,
      regimeId: null,
      actionType: 'sell',
      sizingMode: 'percent',
      size: 100,
      cooldownTicks: 20,
    },
  },
  {
    id: 'dividend-sweep',
    name: 'Dividend sweep',
    description: 'Invests dividend cash. There is none while dividends go back into the same shares.',
    settings: {
      triggerType: 'dividends',
      target: { scope: 'ticker', assetId: 'adx' },
      threshold: 25,
      regimeId: null,
      actionType: 'buy',
      sizingMode: 'dividends',
      size: 1,
      cooldownTicks: 200,
    },
  },
  {
    id: 'covered-sweep',
    name: 'Covered dividend sweep',
    description: 'Invests dividend cash only while dividends pay enough of your running costs. Until then the cash stays for wages and rent.',
    settings: {
      triggerType: 'coverage',
      target: { scope: 'ticker', assetId: 'adx' },
      threshold: 50,
      regimeId: null,
      actionType: 'buy',
      sizingMode: 'dividends',
      size: 1,
      cooldownTicks: 200,
    },
  },
]

/** Rules that belong together and are added with one click. They are the templates from above, so nothing here has settings of its own. */
export interface RulePreset {
  id: string
  name: string
  description: string
  templates: readonly [string, ...string[]]
}

/** Append to add one. Nothing in a save knows them. */
export const RULE_PRESETS: readonly RulePreset[] = [
  {
    id: 'gains',
    name: 'Gains taker',
    description: 'Takes half of a small gain early, and all of a large one.',
    templates: ['gains-taker', 'take-profit'],
  },
  {
    id: 'losers',
    name: 'Loser review',
    description: 'Cuts large losses at once, and small ones that never get better.',
    templates: ['stop-loss', 'stale-loser'],
  },
  {
    id: 'input-shock',
    name: 'Oil shock hedge',
    description: 'Buys the oil fund when oil gets dear, and sells it once the price falls again.',
    templates: ['input-shield', 'oil-exit'],
  },
  {
    id: 'dividends',
    name: 'Covered dividends',
    description: 'Puts dividend cash back to work, but only while dividends pay enough of your costs.',
    templates: ['covered-sweep'],
  },
]

export const RULE_PRESETS_BY_ID: ReadonlyMap<string, RulePreset> = new Map(RULE_PRESETS.map((preset) => [preset.id, preset]))

export const RULE_TEMPLATES_BY_ID: ReadonlyMap<string, RuleTemplate> = new Map(
  RULE_TEMPLATES.map((template) => [template.id, template]),
)
