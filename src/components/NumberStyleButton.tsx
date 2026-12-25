import { hint } from './hints'
import { NUMBER_STYLES, setNumberStyle, useNumberStyle } from './numberStyle'

const SAMPLE = 4_200_000_000

/** Goes to the next way to write large numbers with each click. */
export function NumberStyleButton({ className }: { className: string }) {
  const style = useNumberStyle()
  const at = NUMBER_STYLES.findIndex(({ id }) => id === style.id)
  const next = NUMBER_STYLES[(at + 1) % NUMBER_STYLES.length] ?? NUMBER_STYLES[0]
  return (
    <button
      type="button"
      onClick={() => setNumberStyle(next.id)}
      className={className}
      {...hint(`How large numbers are written. A click changes it to ${next.write(SAMPLE)}.`)}
    >
      Numbers: {style.write(SAMPLE)}
    </button>
  )
}
