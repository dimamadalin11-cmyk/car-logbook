import type { EntryType } from '../shared/types.ts'

export type IconName = EntryType | 'due' | 'car' | 'add' | 'bell' | 'gear' | 'open' | 'warning'

// Line drawings on a 24 by 24 grid, drawn for this app.
const PATHS: Record<IconName, string> = {
  due: 'M12 5a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 9v4l3 2M9 2h6',
  car: 'M3 17v-5l2-5h14l2 5v5H3M3 12h18M6 17v2M18 17v2M6.5 14.5h1M16.5 14.5h1',
  add: 'M12 5v14M5 12h14',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4l2-2M10 21h4',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5M9 14.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5',
  open: 'M8 10l4 4l4-4',
  warning: 'M12 4l9 16H3l9-16M12 10v4M12 17v.1',
  oil_change: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11M9 15a3 3 0 0 0 3 3',
  part_change: 'M12 2l8 5v10l-8 5l-8-5V7l8-5M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7',
  repair: 'M20 7a5 5 0 0 1-6.5 6L7 20a2 2 0 0 1-3-3l7-6.5A5 5 0 0 1 17 4l-3 3l3 3l3-3',
  inspection: 'M6 5h12v16H6V5M9 5V3h6v2M9 13l2 2l4-5',
  insurance: 'M12 3l8 3v5c0 5-3.5 8-8 10c-4.5-2-8-5-8-10V6l8-3M8.5 12l2.5 2.5l4.5-5',
  vignette: 'M5 3h14v18H5V3M9 17l1.5-10M15 17l-1.5-10M12 8v1.5M12 12v1.5M12 16v1',
  other: 'M5 12h.01M12 12h.01M19 12h.01',
}

/** Decoration only: the text beside it carries the meaning. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" data-icon={name} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
