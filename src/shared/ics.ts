import { addDays } from './dates.ts'
import { computeDue } from './due.ts'
import { APP_NAME, languageOf, STRINGS } from './strings.ts'
import type { Dataset, ISODate } from './types.ts'

export interface CalEvent { uid: string; date: ISODate; summary: string; description: string; monthly?: true }

export function calendarEvents(data: Dataset, today: ISODate): CalEvent[] {
  const t = STRINGS[languageOf(data.prefs)].calendar
  return data.reminders.flatMap((r) => {
    const due = computeDue(r, data.readings.filter((x) => x.carId === r.carId), today)
    if (due.dueDate === null) return []
    const car = data.cars.find((c) => c.id === r.carId)?.name ?? t.carFallback
    return [{
      uid: `${r.id}@car-logbook`,
      date: due.dueDate,
      summary: `${car}: ${r.title}${due.estimated ? ` (${t.estimated})` : ''}`,
      description: due.estimated ? t.estimatedNote : '',
    }]
  })
}

// 09:00 on the day 30 days before, 7 days before and on the day, counted from midnight.
const ALARMS = ['-P29DT15H', '-P6DT15H', 'PT9H']

const escapeText = (s: string) => s.replace(/[\\;,]/g,'\\$&').replace(/\r\n|\r|\n/g, '\\n')
const compact = (d: ISODate) => d.replaceAll('-', '')

/** RFC 5545 folding: at most 75 bytes per line, never splitting a character. */
function fold(line: string): string {
  const encoder = new TextEncoder()
  let out = ''
  let bytes = 0
  for (const char of line) {
    const size = encoder.encode(char).length
    if (bytes + size > 75) {
      out += '\r\n '
      bytes = 1
    }
    out += char
    bytes += size
  }
  return out
}

export function buildCalendar(events: CalEvent[], now: Date): string {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//car-logbook//EN', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${APP_NAME}`]
  for (const e of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(e.date)}`,
      `DTEND;VALUE=DATE:${compact(addDays(e.date, 1))}`,
      `SUMMARY:${escapeText(e.summary)}`,
    )
    if (e.description) lines.push(`DESCRIPTION:${escapeText(e.description)}`)
    if (e.monthly) lines.push('RRULE:FREQ=MONTHLY')
    // A monthly nudge alerts on the day only.
    for (const trigger of e.monthly ? ['PT9H'] : ALARMS) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(e.summary)}`, `TRIGGER:${trigger}`, 'END:VALARM')
    }
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}
