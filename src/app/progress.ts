import { addMonths, diffDays } from '../shared/dates.ts'
import { computeDue } from '../shared/due.ts'
import { latestReading } from '../shared/mileage.ts'
import type { ISODate, Reading, Reminder } from '../shared/types.ts'

export interface Progress { share: number; tone: 'red' | 'amber' | 'teal' }

/** Fixed dates have no start, so their bar fills over this many days before they are due. */
const FIXED_WINDOW_DAYS = 90

const clamp = (value: number, max = 1) => Math.min(Math.max(value, 0), max)

/** How much of a reminder is used up, for one car's readings. Null when there is nothing to measure. */
export function reminderProgress(r: Reminder, readings: Reading[], today: ISODate): Progress | null {
  const due = computeDue(r, readings, today)
  if (due.status === 'overdue' || due.status === 'due_now') return { share: 1, tone: 'red' }
  const shares: number[] = []
  if (r.rule.kind === 'fixed') {
    shares.push(1 - diffDays(today, r.rule.dueDate) / FIXED_WINDOW_DAYS)
  } else {
    const { months, km, lastDoneDate, lastDoneKm } = r.rule
    // A zero interval can only come from a damaged backup; it measures nothing.
    if (months) shares.push(diffDays(lastDoneDate, today) / diffDays(lastDoneDate, addMonths(lastDoneDate, months)))
    const latest = latestReading(readings)
    if (km && lastDoneKm !== null && latest) shares.push((latest.km - lastDoneKm) / km)
  }
  if (shares.length === 0) return null
  // Only a due reminder reads full.
  const share = clamp(Math.max(...shares), 0.99)
  const soon = due.dueDate !== null && diffDays(today, due.dueDate) <= 30
  return { share, tone: soon || share >= 0.8 ? 'amber' : 'teal' }
}

/** The km-based reminder closest to its limit, for one car's reminders and readings. */
export function kmGauge(reminders: Reminder[], readings: Reading[]): { reminder: Reminder; kmLeft: number; share: number } | null {
  const latest = latestReading(readings)
  if (!latest) return null
  const figures = reminders.flatMap((reminder) => {
    const { rule } = reminder
    if (rule.kind !== 'interval' || !rule.km || rule.lastDoneKm === null) return []
    return [{ reminder, kmLeft: clamp(rule.lastDoneKm + rule.km - latest.km, rule.km), share: clamp((latest.km - rule.lastDoneKm) / rule.km) }]
  })
  return figures.sort((a, b) => a.kmLeft - b.kmLeft)[0] ?? null
}
