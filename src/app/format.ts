import type { EntryType, ISODate } from '../shared/types.ts'

export const ENTRY_TYPES: Record<EntryType, string> = {
  oil_change: 'Oil change', part_change: 'Part change', repair: 'Repair', inspection: 'Inspection', insurance: 'Insurance', other: 'Other',
}

/** Today in the phone's own time zone. */
export function today(): ISODate {
  const now = new Date()
  const two = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

export const formatKm = (km: number) => `${km.toLocaleString('en-GB')} km`
export const formatDate = (d: ISODate) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export function formatMoney(minor: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(minor / 100)
  } catch {
    return `${(minor / 100).toFixed(2)} ${currency}`
  }
}

/** Typed odometer to whole km; spaces are allowed. */
export function parseKm(text: string): number | null | 'invalid' {
  const value = text.replace(/\s/g, '')
  if (value === '') return null
  return /^\d{1,7}$/.test(value) ? Number(value) : 'invalid'
}
