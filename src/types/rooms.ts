/** Rooms of a large building, and who sits in which. */

/** What a room does to people. Everything is a factor, and what is missing changes nothing. */
export interface RoomBonus {
  /** How well they work. */
  output?: number
  /** How much money a trader handles. */
  book?: number
  /** How fast they tire. Below 1 is slower. */
  tiring?: number
  xp?: number
}

/** Static registry entry. */
export interface RoomType {
  id: string
  name: string
  /** What stands on the tile. Short. */
  sign: string
  description: string
  desks: number
  /** Loud above 0, and below it keeps the rooms beside it quiet. */
  noise: number
  /** For whoever sits in it. */
  inside?: RoomBonus
  /** For everybody in the rooms beside it. */
  beside?: RoomBonus
  /** How much more an analyst in it helps traders in the same room and beside it. */
  tips?: number
}

/** The floor of a building: places in rows, and what is in them on the day you move in. */
export interface FloorPlan {
  columns: number
  /** Ids of rooms, row by row. */
  rooms: readonly string[]
  /** Price of putting another room in one place. */
  roomCost: number
}

/** Belongs to `rooms.ts`. */
export interface RoomsState {
  /** What the player made of each building, by the id of the building. Missing as long as it is as it came. */
  plans: Record<string, string[]>
  /** Who sits where, by the id of the person. */
  desks: Record<string, DeskPlace>
  /** Own random numbers, so that a move never changes the market. */
  rngState: number
}

export interface DeskPlace {
  /** Index in the plan. */
  place: number
  sinceTick: number
}

/** What the room does for one person now. All of it is 1 without one. */
export type RoomEffect = Required<RoomBonus>
