import type { ISODate } from './types.ts'

const DAY = 86_400_000
const toTime = (d: ISODate) => Date.parse(`${d}T00:00:00Z`)
const fromTime = (t: number): ISODate => new Date(t).toISOString().slice(0, 10)

export const addDays = (d: ISODate, n: number): ISODate => fromTime(toTime(d) + n * DAY)
export const diffDays = (from: ISODate, to: ISODate): number => Math.round((toTime(to) - toTime(from)) / DAY)

export function addMonths(d: ISODate, n: number): ISODate {
  const [year, month, day] = d.split('-').map(Number) as [number, number, number]
  // Day 0 of the following month is the last day of the target month.
  const lastDay = new Date(Date.UTC(year, month - 1 + n + 1, 0)).getUTCDate()
  return fromTime(Date.UTC(year, month - 1 + n, Math.min(day, lastDay)))
}
