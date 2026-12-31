/** Borrowing shares for a bet on a fall, and squeezes. `engine/shorting.ts` reads them. */
export const SQUEEZE = {
  /** How crowded a stock has to be, from 0 to 1 of the most that firms can hold, */
  crowding: 0.5,
  /** and how far its price has to be above its recent average. */
  rise: 0.04,
  /** How much more the price swings then. */
  swings: 1.5,
  /** What a put on it looks worse by to a perfect trader, as part of the price it is about. */
  doubt: 0.03,
  /** What getting out of a put is worth more to a perfect trader, as part of what it is worth. */
  exit: 0.15,
} as const
