import type { ServiceEntry } from './types.ts'

/** Typed cost to minor units. Accepts a decimal comma or point, no thousands separators. */
export function parseCost(text: string): number | null | 'invalid' {
  const value = text.trim()
  if (value === '') return null
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(value)
  if (!match) return 'invalid'
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}

export function costTotals(entries: ServiceEntry[]): Record<number, number> {
  const totals: Record<number, number> = {}
  for (const e of entries) {
    if (e.costMinor === null) continue
    const year = Number(e.date.slice(0, 4))
    totals[year] = (totals[year] ?? 0) + e.costMinor
  }
  return totals
}

export function allTimeCost(entries: ServiceEntry[]): number | null {
  let total = 0
  let seen = false
  for (const e of entries) {
    if (e.costMinor === null) continue
    total += e.costMinor
    seen = true
  }
  return seen ? total : null
}
