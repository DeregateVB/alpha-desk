/**
 * Everything that the player can do. Each part of the game has its own file, and the rest of the
 * code imports from here.
 */
export * from './actions/trades'
export * from './actions/staff'
export * from './actions/trial'
export * from './actions/savings'
export * from './actions/office'
export * from './actions/rooms'
export * from './actions/eyes'
export * from './actions/firm'
export * from './actions/regulars'
export * from './actions/rivals'
export * from './actions/teams'
export * from './actions/lifeGoals'
export * from './actions/automation'
export * from './actions/startup'
export * from './actions/factory'
export * from './actions/factoryPeople'
export * from './actions/subsidiaries'
export * from './actions/materials'
export * from './actions/game'
export type { ActionResult, TradeQuantity } from './actions/shared'
