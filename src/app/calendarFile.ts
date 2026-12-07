import { buildCalendar, calendarEvents } from '../shared/ics.ts'
import type { Dataset, Reminder } from '../shared/types.ts'
import { downloadFile } from './download.ts'
import { today } from './format.ts'

/** Builds one reminder's event on the phone and hands it to the calendar. */
export function downloadReminder(data: Dataset, reminder: Reminder) {
  const text = buildCalendar(calendarEvents({ ...data, reminders: [reminder] }, today()), new Date())
  downloadFile('car-logbook-reminder.ics', 'text/calendar', text)
}
