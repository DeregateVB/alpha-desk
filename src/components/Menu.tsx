import { useEffect, useRef, useState, type ReactNode } from 'react'

interface MenuProps {
  label: string
  /** Something in it went wrong. */
  isAlarmed?: boolean
  children: ReactNode
}

/**
 * A button that opens a small box for what is needed only now and then. A large monitor has
 * room for all of it, so there is no button there.
 */
export function Menu({ label, isAlarmed = false, children }: MenuProps) {
  const [isOpen, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const onPointer = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [isOpen])

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setOpen(!isOpen)}
        className={`rounded border px-2 py-1.5 text-xs hover:bg-raised sm:px-3 sm:text-sm min-[1600px]:hidden ${isAlarmed ? 'border-down text-down' : 'border-line'}`}
      >
        {label}
      </button>
      <div
        className={`flex ${isOpen ? '' : 'max-[1600px]:hidden'} gap-2 max-[1600px]:absolute max-[1600px]:right-0 max-[1600px]:z-20 max-[1600px]:mt-2 max-[1600px]:w-52 max-[1600px]:flex-col max-[1600px]:rounded max-[1600px]:border max-[1600px]:border-line max-[1600px]:bg-panel max-[1600px]:p-3 max-[1600px]:shadow-lg max-[1600px]:shadow-black/50`}
      >
        {children}
      </div>
    </div>
  )
}
