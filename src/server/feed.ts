import { addMonths } from '../shared/dates.ts'
import { computeDue } from '../shared/due.ts'
import { calendarEvents, type CalEvent } from '../shared/ics.ts'
import { languageOf, STRINGS } from '../shared/strings.ts'
import type { Dataset, ISODate } from '../shared/types.ts'
import { romanianDate } from './romanian-date.ts'

/** A km reminder with no date yet would be missed in silence, so the calendar asks monthly for the odometer. */
function odometerEvents(data: Dataset, today: ISODate): CalEvent[] {
  const t = STRINGS[languageOf(data.prefs)].calendar
  const date = today.endsWith('-01') ? today : addMonths(`${today.slice(0, 7)}-01`, 1)
  return data.reminders.flatMap((r) => {
    const due = computeDue(r, data.readings.filter((x) => x.carId === r.carId), today)
    // Without the odometer at the last service no reading would give a date.
    if (due.dueDate !== null || !due.needsOdometer || (r.rule.kind === 'interval' && r.rule.lastDoneKm === null)) return []
    const car = data.cars.find((c) => c.id === r.carId)?.name ?? t.carFallback
    return [{ uid: `${r.id}-odometer@car-logbook`, date, summary: `${car}: ${t.addOdometer(r.title)}`, description: t.addOdometerNote, monthly: true as const }]
  })
}

/** The subscribed calendar's events as of a moment. */
export function feedEvents(data: Dataset, now: Date): CalEvent[] {
  if (data.prefs.calendarMode !== 'feed') return []
  const today = romanianDate(now)
  return [...calendarEvents(data, today), ...odometerEvents(data, today)]
}
