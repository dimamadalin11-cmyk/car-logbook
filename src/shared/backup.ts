import { CAR_COLOURS } from './colours.ts'
import { partsFromText } from './parts.ts'
import type { Dataset } from './types.ts'

export interface BackupFile { formatVersion: 1; createdAt: string; lineageId: string; data: Dataset }
export interface BackupInfo { lineageId: string; id: string; storedAt: string; cars: number; entries: number; reminders: number }

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
export const FEED_TOKEN = /^[0-9a-f]{32,128}$/

type Check = (value: unknown) => boolean
type Shape = Record<string, Check>

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text: Check = (v) => typeof v === 'string'
const id: Check = (v) => typeof v === 'string' && v.length > 0
const wholeUpTo = (max: number): Check => (v) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max
const km = wholeUpTo(10_000_000)
const date: Check = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const time = Date.parse(`${v}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(v)
}
const orNull = (check: Check): Check => (v) => v === null || check(v)
const oneOf = (...values: unknown[]): Check => (v) => values.includes(v)
const shape = (fields: Shape): Check => (v) => isObject(v) && Object.entries(fields).every(([key, check]) => check(v[key]))
const entryType = oneOf('oil_change', 'part_change', 'repair', 'inspection', 'insurance', 'vignette', 'other')

/** Rows, or the single line of text that versions up to 1.2.1 saved. */
const parts: Check = (v) => text(v) || (Array.isArray(v) && v.every(shape({ name: text, oe: text })))

const rule: Check = (v) =>
  shape({ kind: oneOf('fixed'), dueDate: date })(v) ||
  shape({ kind: oneOf('interval'), months: orNull(wholeUpTo(1200)), km: orNull(km), lastDoneDate: date, lastDoneKm: orNull(km) })(v)

const ITEMS: Record<'cars' | 'entries' | 'reminders' | 'readings', Check> = {
  cars: shape({ id, name: text, plate: text, make: text, model: text, year: orNull(wholeUpTo(3000)), colour: oneOf(undefined, ...CAR_COLOURS), vin: (v) => v === undefined || text(v), notes: (v) => v === undefined || text(v) }),
  entries: shape({ id, carId: id, date, odometerKm: orNull(km), type: entryType, description: text, parts, costMinor: orNull(wholeUpTo(Number.MAX_SAFE_INTEGER)), workshop: text, note: text, validUntil: (v) => v === undefined || orNull(date)(v) }),
  reminders: shape({ id, carId: id, title: text, matches: orNull(entryType), rule, exportedDue: orNull(date) }),
  readings: shape({ id, carId: id, date, km, entryId: orNull(id) }),
}

const prefs = shape({ currency: text, calendarMode: oneOf('feed', 'oneoff'), feedToken: (v) => typeof v === 'string' && FEED_TOKEN.test(v), language: (v) => v === undefined || v === 'en' || v === 'ro' })

function isDataset(v: unknown): v is Dataset {
  if (!isObject(v) || !prefs(v.prefs)) return false
  for (const [name, check] of Object.entries(ITEMS)) {
    const list = v[name]
    if (!Array.isArray(list) || !list.every(check)) return false
    if (new Set(list.map((item) => item.id)).size !== list.length) return false
  }
  const data = v as unknown as Dataset
  const cars = new Set(data.cars.map((c) => c.id))
  return [...data.entries, ...data.reminders, ...data.readings].every((item) => cars.has(item.carId))
}

export function parseBackup(json: unknown): { ok: true; backup: BackupFile } | { ok: false; reason: 'invalid' | 'newer_version' } {
  const invalid = { ok: false, reason: 'invalid' } as const
  if (!isObject(json)) return invalid
  if (typeof json.formatVersion === 'number' && json.formatVersion > 1) return { ok: false, reason: 'newer_version' }
  const head = shape({ formatVersion: oneOf(1), createdAt: text, lineageId: (v) => typeof v === 'string' && UUID.test(v) })
  if (!head(json) || !isDataset(json.data)) return invalid
  const backup = json as unknown as BackupFile
  const entries = backup.data.entries.map((e) => ({ ...e, parts: partsFromText(e.parts) }))
  return { ok: true, backup: { ...backup, data: { ...backup.data, entries } } }
}

export const isEmptyDataset = (d: Dataset): boolean => d.cars.length + d.entries.length + d.reminders.length + d.readings.length === 0
