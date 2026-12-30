import type { CarColour } from './colours.ts'
import type { Language } from './strings.ts'

export type { Language }
export type ISODate = string
export type EntryType = 'oil_change' | 'part_change' | 'repair' | 'inspection' | 'insurance' | 'vignette' | 'other'

/** Paid for a period rather than done in a workshop. */
export const isCover = (type: EntryType): boolean => type === 'insurance' || type === 'vignette'

export interface Car {
  id: string; name: string; plate: string; make: string; model: string; year: number | null
  /** Missing on cars saved before 1.5.0. */
  colour?: CarColour
  /** Optional glovebox details added in 1.6.0. */
  vin?: string
  notes?: string
}
export interface Reading { id: string; carId: string; date: ISODate; km: number; entryId: string | null }
export interface Part { name: string; oe: string }
export interface ServiceEntry {
  id: string; carId: string; date: ISODate; odometerKm: number | null; type: EntryType
  description: string; parts: Part[]; costMinor: number | null; workshop: string; note: string
  /** Last day an insurance or vignette covers. Missing on entries saved before 1.4.0. */
  validUntil?: ISODate | null
}
export type Rule =
  | { kind: 'fixed'; dueDate: ISODate }
  | { kind: 'interval'; months: number | null; km: number | null; lastDoneDate: ISODate; lastDoneKm: number | null }
export interface Reminder { id: string; carId: string; title: string; matches: EntryType | null; rule: Rule; exportedDue: ISODate | null }
export interface Prefs { currency: string; calendarMode: 'feed' | 'oneoff'; feedToken: string; language?: Language }
export interface Dataset { cars: Car[]; entries: ServiceEntry[]; reminders: Reminder[]; readings: Reading[]; prefs: Prefs }
export interface DueResult {
  dueDate: ISODate | null
  estimated: boolean
  status: 'overdue' | 'due_now' | 'upcoming' | 'unknown'
  needsOdometer: boolean
}
