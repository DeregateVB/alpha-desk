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
]

export const RULE_TEMPLATES_BY_ID: ReadonlyMap<string, RuleTemplate> = new Map(
  RULE_TEMPLATES.map((template) => [template.id, template]),
)
