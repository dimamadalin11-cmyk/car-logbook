import type { Car, Dataset, Part, ServiceEntry } from './types.ts'

/** Parts were one line of text up to 1.2.1; that text becomes the first row's name. */
export function partsFromText(value: string | Part[]): Part[] {
  if (typeof value !== 'string') return value
  return value.trim() ? [{ name: value.trim(), oe: '' }] : []
}

export interface PartMatch { car: Car; entry: ServiceEntry; part: Part }

const loose = (text: string) => text.toLowerCase().replace(/[\s\-./]/g, '')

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
