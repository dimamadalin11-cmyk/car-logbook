import { calendarEvents, type CalEvent } from '../shared/ics.ts'
import type { Dataset } from '../shared/types.ts'
import { romanianDate } from './romanian-date.ts'

/** The subscribed calendar's events as of a moment. */
export const feedEvents = (data: Dataset, now: Date): CalEvent[] => (data.prefs.calendarMode === 'feed' ? calendarEvents(data, romanianDate(now)) : [])
