import { useEffect, useRef, type ReactNode } from 'react'
import { Icon, type IconName } from '../Icon.tsx'

/** A list row that opens on tap to show the rest and its buttons. */
export function Fold({ icon, title, sub, side, defaultOpen, children }: { icon: IconName; title: string; sub: ReactNode; side?: string | null; defaultOpen?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (defaultOpen && ref.current) {
      ref.current.open = true
      ref.current.scrollIntoView?.({ block: 'center' })
    }
  }, [defaultOpen])
  return (
    <details ref={ref} className="fold">
      <summary>
        <span className="tile"><Icon name={icon} /></span>
        <span className="fold-text"><strong>{title}</strong>{sub}</span>
        {side && <span className="side">{side}</span>}
        <Icon name="open" />
      </summary>
      <div className="fold-more">{children}</div>
    </details>
  )
}
