import type { ReactNode } from 'react'
import { Icon, type IconName } from '../Icon.tsx'

/** A list row that opens on tap to show the rest and its buttons. */
export function Fold({ icon, title, sub, side, children }: { icon: IconName; title: string; sub: ReactNode; side?: string | null; children: ReactNode }) {
  return (
    <details className="fold">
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
