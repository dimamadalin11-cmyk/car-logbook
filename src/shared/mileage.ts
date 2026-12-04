import { addMonths, diffDays } from './dates.ts'
import type { ISODate, Reading } from './types.ts'

const byDateThenKm = (a: Reading, b: Reading) => a.date.localeCompare(b.date) || a.km - b.km

export function latestReading(readings: Reading[]): Reading | null {
  return [...readings].sort(byDateThenKm).at(-1) ?? null
}

export function kmPerDay(readings: Reading[], today: ISODate): number | null {
  const since = addMonths(today, -12)
  const recent = readings.filter((r) => r.date >= since && r.date <= today).sort(byDateThenKm)
  const oldest = recent[0]
  const newest = recent.at(-1)
  if (!oldest || !newest) return null
  const days = diffDays(oldest.date, newest.date)
  const km = newest.km - oldest.km
  return days >= 14 && km > 0 ? km / days : null
}

/** True when the value runs backwards against readings from other days. */
export function conflictsWithHistory(readings: Reading[], date: ISODate, km: number): boolean {
  return readings.some((r) => (r.date < date && r.km > km) || (r.date > date && r.km < km))
}
