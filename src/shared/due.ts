import { addDays, addMonths } from './dates.ts'
import { kmPerDay, latestReading } from './mileage.ts'
import type { DueResult, ISODate, Reading, Reminder, ServiceEntry } from './types.ts'

const statusFor = (date: ISODate, today: ISODate): DueResult['status'] =>
  date < today ? 'overdue' : date === today ? 'due_now' : 'upcoming'

export function computeDue(r: Reminder, readings: Reading[], today: ISODate): DueResult {
  if (r.rule.kind === 'fixed') {
    return { dueDate: r.rule.dueDate, estimated: false, status: statusFor(r.rule.dueDate, today), needsOdometer: false }
  }
  const { months, km, lastDoneDate, lastDoneKm } = r.rule
  const byMonths = months === null ? null : addMonths(lastDoneDate, months)

  let byKm: { date: ISODate; reached: boolean } | null = null
  let needsOdometer = false
  if (km !== null) {
    const latest = latestReading(readings)
    const rate = kmPerDay(readings, today)
    const limit = lastDoneKm === null ? null : lastDoneKm + km
    if (limit !== null && latest && latest.km >= limit) byKm = { date: latest.date, reached: true }
    else if (limit !== null && latest && rate !== null) byKm = { date: addDays(latest.date, Math.ceil((limit - latest.km) / rate)), reached: false }
    else needsOdometer = true
  }

  if (byKm && (byMonths === null || byKm.date <= byMonths)) {
    return { dueDate: byKm.date, estimated: !byKm.reached, status: byKm.reached ? 'due_now' : statusFor(byKm.date, today), needsOdometer }
  }
  if (byMonths === null) return { dueDate: null, estimated: false, status: 'unknown', needsOdometer }
  // A reached km limit makes the reminder due even if the month date is later.
  const status = byKm?.reached && byMonths >= today ? 'due_now' : statusFor(byMonths, today)
  return { dueDate: byMonths, estimated: false, status, needsOdometer }
}

export function restartInterval(r: Reminder, e: ServiceEntry): Reminder {
  if (r.rule.kind !== 'interval') return r
  return { ...r, rule: { ...r.rule, lastDoneDate: e.date, lastDoneKm: e.odometerKm } }
}

export function setNextFixed(r: Reminder, dueDate: ISODate): Reminder {
  return r.rule.kind === 'fixed' ? { ...r, rule: { kind: 'fixed', dueDate } } : r
}
