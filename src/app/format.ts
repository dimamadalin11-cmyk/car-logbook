import type { EntryType, ISODate } from '../shared/types.ts'
import { lang } from './i18n.ts'

export const ENTRY_TYPES: Record<EntryType, string> = {
  oil_change: 'Oil change', part_change: 'Part change', repair: 'Repair', inspection: 'Inspection', insurance: 'Insurance', other: 'Other',
}

/** Today in the phone's own time zone. */
export function today(): ISODate {
  const now = new Date()
  const two = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

const locale = () => (lang === 'ro' ? 'ro-RO' : 'en-GB')
const dateParts = (): Intl.DateTimeFormatOptions => (lang === 'ro' ? { day: '2-digit', month: '2-digit', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' })
const twoDecimals = { minimumFractionDigits: 2, maximumFractionDigits: 2 }

export const formatNumber = (n: number) => n.toLocaleString(locale())
export const formatKm = (km: number) => `${formatNumber(km)} km`
export const formatDate = (d: ISODate) => new Date(`${d}T00:00:00Z`).toLocaleDateString(locale(), { ...dateParts(), timeZone: 'UTC' })

export const formatDateTime = (iso: string) => new Date(iso).toLocaleString(locale(), { ...dateParts(), hour: '2-digit', minute: '2-digit' })

export const currencyName = (code: string) => (lang === 'ro' && code === 'RON' ? 'lei' : code)

export function formatMoney(minor: number, currency: string): string {
  const amount = minor / 100
  // Intl prints "RON" in Romanian, where people write "lei".
  if (lang === 'ro' && currency === 'RON') return `${amount.toLocaleString('ro-RO', twoDecimals)} lei`
  try {
    return new Intl.NumberFormat(locale(), { style: 'currency', currency }).format(amount)
  } catch {
    return `${amount.toLocaleString(locale(), { ...twoDecimals, useGrouping: false })} ${currency}`
  }
}

/** A saved cost as editable text. No grouping: parseCost refuses it. */
export const formatCostInput = (minor: number) => (minor / 100).toFixed(2).replace('.', lang === 'ro' ? ',' : '.')

/** Typed odometer to whole km; spaces are allowed. */
export function parseKm(text: string): number | null | 'invalid' {
  const value = text.replace(/\s/g, '')
  if (value === '') return null
  return /^\d{1,7}$/.test(value) ? Number(value) : 'invalid'
}
