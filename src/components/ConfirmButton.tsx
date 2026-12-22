import { useEffect, useState, type ReactNode } from 'react'

interface ConfirmButtonProps {
  /** What the button does, for screen readers. */
  label: string
  onConfirm: () => void
  className: string
  children: ReactNode
}

/** Needs a second click within four seconds. */
export function ConfirmButton({ label, onConfirm, className, children }: ConfirmButtonProps) {
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])

  const onClick = () => {
    if (armed) onConfirm()
    setArmed(!armed)
  }

  return (
    <button
      type="button"
      aria-label={armed ? `Confirm: ${label}` : label}
      onClick={onClick}
      className={armed ? `${className} border-down text-down` : className}
    >
      {armed ? 'Sure?' : children}
    </button>
  )
}
