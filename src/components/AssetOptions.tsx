import { memo } from 'react'
import type { AssetOptionGroup } from '../engine/selectors'

/**
 * The choices of a list of assets, grouped so that a long market stays easy to look
 * through. The groups stay the same until a stock joins or leaves, so they are not drawn
 * again with every price.
 */
export const AssetOptions = memo(function AssetOptions({ groups }: { groups: readonly AssetOptionGroup[] }) {
  return groups.map(({ label, options }) => (
    <optgroup key={label} label={label}>
      {options.map((option) => (
        <option key={option.key} value={option.key}>{option.label}</option>
      ))}
    </optgroup>
  ))
})
