import type { Car, Dataset, Part, ServiceEntry } from './types.ts'

/** Parts were one line of text up to 1.2.1; that text becomes the first row's name. */
export function partsFromText(value: string | Part[]): Part[] {
  if (typeof value !== 'string') return value
  return value.trim() ? [{ name: value.trim(), oe: '' }] : []
}

export interface PartMatch { car: Car; entry: ServiceEntry; part: Part }

// Splitting off the accents lets "placute" find "plăcuțe".
const loose = (text: string) => text.normalize('NFD').replace(/\p{M}|[\s\-./]/gu, '').toLowerCase()

/** Parts whose OE number or name contains the query, newest entry first. */
export function findParts(data: Dataset, query: string): PartMatch[] {
  const wanted = loose(query)
  if (!wanted) return []
  return [...data.entries]
    .sort((a, b) => b.date.localeCompare(a.date))
    .flatMap((entry) => {
      const car = data.cars.find((c) => c.id === entry.carId)
      return car ? entry.parts.filter((p) => loose(p.oe).includes(wanted) || loose(p.name).includes(wanted)).map((part) => ({ car, entry, part })) : []
    })
}

/** True when an entry's description, workshop, note, or any part matches the query. */
export function entryMatches(entry: ServiceEntry, query: string): boolean {
  const wanted = loose(query)
  if (!wanted) return true
  const fields = [entry.description, entry.workshop, entry.note, ...entry.parts.flatMap((p) => [p.name, p.oe])]
  return fields.some((field) => loose(field).includes(wanted))
}

/** Newest first, with deterministic same-day ordering by odometer then id. */
export function sortEntries(entries: ServiceEntry[]): ServiceEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date) || (b.odometerKm ?? -1) - (a.odometerKm ?? -1) || a.id.localeCompare(b.id))
}
