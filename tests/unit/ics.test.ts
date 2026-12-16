import { describe, expect, test } from 'vitest'
import { buildCalendar, calendarEvents } from '../../src/shared/ics.ts'
import type { Dataset, Reminder } from '../../src/shared/types.ts'

const today = '2026-12-04'
const now = new Date('2026-12-04T10:00:00Z')
const fixed = (id: string, dueDate: string, title = 'Insurance'): Reminder => ({ id, carId: 'c1', title, matches: null, rule: { kind: 'fixed', dueDate }, exportedDue: null })
const data = (reminders: Reminder[], over: Partial<Dataset> = {}): Dataset => ({
  cars: [{ id: 'c1', name: 'Blue car', plate: '', make: '', model: '', year: null }],
  entries: [], readings: [], reminders,
  prefs: { currency: 'EUR', calendarMode: 'feed', feedToken: 't' },
  ...over,
})
const unfold = (text: string) => text.replace(/\r\n /g, '')

describe('calendarEvents', () => {
  test('the event id stays the same when the date changes', () => {
    const [before] = calendarEvents(data([fixed('r1', '2027-01-01')]), today)
    const [after] = calendarEvents(data([fixed('r1', '2027-02-01')]), today)
    expect(before!.uid).toBe('r1@car-logbook')
    expect(after!.uid).toBe(before!.uid)
    expect(after!.date).toBe('2027-02-01')
    expect(before!.summary).toBe('Blue car: Insurance')
  })

  test('estimated dates are labelled and use only that car\'s readings', () => {
    const oil: Reminder = { id: 'r2', carId: 'c1', title: 'Oil', matches: null, rule: { kind: 'interval', months: null, km: 10000, lastDoneDate: '2026-06-01', lastDoneKm: 50000 }, exportedDue: null }
    const readings = [
      { id: 'a', carId: 'c1', date: '2026-10-01', km: 50000, entryId: null },
      { id: 'b', carId: 'c1', date: '2026-11-10', km: 52000, entryId: null },
      { id: 'x', carId: 'other', date: '2026-11-20', km: 900000, entryId: null },
    ]
    expect(calendarEvents(data([oil], { readings }), today)).toMatchObject([{ date: '2027-04-19', summary: 'Blue car: Oil (estimated)' }])
  })

  test('events follow the chosen language', () => {
    const prefs = { currency: 'RON', calendarMode: 'feed' as const, feedToken: 't', language: 'ro' as const }
    const readings = [
      { id: 'a', carId: 'c1', date: '2026-10-01', km: 50000, entryId: null },
      { id: 'b', carId: 'c1', date: '2026-11-10', km: 52000, entryId: null },
    ]
    const oil: Reminder = { id: 'r2', carId: 'c1', title: 'Ulei', matches: null, rule: { kind: 'interval', months: null, km: 10000, lastDoneDate: '2026-06-01', lastDoneKm: 50000 }, exportedDue: null }
    expect(calendarEvents(data([oil], { prefs, readings }), today)).toMatchObject([{ summary: 'Blue car: Ulei (estimat)', description: 'Dată estimată din ultimele citiri ale kilometrajului.' }])
  })

  test('reminders without a date are left out', () => {
    const unknown: Reminder = { id: 'r3', carId: 'c1', title: 'Belt', matches: null, rule: { kind: 'interval', months: null, km: 100, lastDoneDate: '2026-06-01', lastDoneKm: null }, exportedDue: null }
    expect(calendarEvents(data([unknown]), today)).toEqual([])
  })
})

describe('buildCalendar', () => {
  const text = buildCalendar([{ uid: 'r1@car-logbook', date: '2026-12-31', summary: 'Mașină: RCA, ITP; a\\b', description: 'line one\r\nline two ' + 'țș'.repeat(60) }], now)

  test('is an all-day event ending the next day', () => {
    expect(text).toContain('DTSTART;VALUE=DATE:20261231\r\n')
    expect(text).toContain('DTEND;VALUE=DATE:20270101\r\n')
    expect(text).toContain('DTSTAMP:20261204T100000Z\r\n')
  })

  test('alerts at 09:00 30 days before, 7 days before and on the day', () => {
    expect(text.match(/^TRIGGER:.*$/gm)?.map((l) => l.trim())).toEqual(['TRIGGER:-P29DT15H', 'TRIGGER:-P6DT15H', 'TRIGGER:PT9H'])
  })

  test('uses CRLF line endings only', () => {
    expect(text.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
    expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })

  test('escapes punctuation and line breaks', () => {
    expect(unfold(text)).toContain('SUMMARY:Mașină: RCA\\, ITP\\; a\\\\b\r\n')
    expect(unfold(text)).toContain('line one\\nline two')
  })

  test('folds lines at 75 bytes without breaking letters', () => {
    for (const line of text.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    expect(unfold(text)).toContain('line two ' + 'țș'.repeat(60))
  })

  test('an empty list is still a valid calendar', () => {
    expect(buildCalendar([], now)).toMatch(/^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/)
  })
})

test('a monthly event repeats and alerts only on the day', () => {
  const text = buildCalendar([{ uid: 'x', date: '2027-01-01', summary: 's', description: '', monthly: true }], now)
  expect(text).toContain('RRULE:FREQ=MONTHLY\r\n')
  expect(text.match(/^TRIGGER:.*$/gm)?.map((l) => l.trim())).toEqual(['TRIGGER:PT9H'])
})
