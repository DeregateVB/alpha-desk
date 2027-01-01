import { lasts } from './pace'

/** Delivery contracts of raw materials. Which goods there are follows from `commodities.ts`. */

/** Market days until the goods change hands. */
export const DELIVERY_DAYS = lasts('medium', 0.5)
/** Market days between two looks at the offers. */
export const DELIVERY_EVERY_DAYS = lasts('short')
/** What a contract is about, as times the deposit. A move of a quarter in the price wins or loses all of the deposit. */
export const DELIVERY_LEVERAGE = 4
/** How much of the move ahead the partner sees and puts into the price. The rest is what a good trader can win. */
export const DELIVERY_PARTNER_SIGHT = 0.5
/** What the partner keeps, as a share of the goods. */
export const DELIVERY_MARGIN = 0.02
/** How much better than nothing a contract has to look, as a share of the goods. Nobody ties up money for a hunch. */
export const DELIVERY_HURDLE = 0.03
/** Smaller deposits are not worth the paper, so a young firm has none of this. */
export const DELIVERY_LEAST = 500
/** Shares of the money of the firm that the player can pick from. */
export const DELIVERY_SHARES = [0, 0.02, 0.05, 0.1] as const
export const DELIVERY_USUAL_SHARE = 0.05
export const DELIVERY_RESULTS_KEPT = 12
