import { buildCalendar, calendarEvents } from '../shared/ics.ts'
import type { Dataset, Reminder } from '../shared/types.ts'
import { today } from './format.ts'

/** Builds one reminder's event on the phone and hands it to the calendar (method proven in docs/checks.md). */
export function downloadReminder(data: Dataset, reminder: Reminder) {
  const text = buildCalendar(calendarEvents({ ...data, reminders: [reminder] }, today()), new Date())
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'car-logbook-reminder.ics'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
