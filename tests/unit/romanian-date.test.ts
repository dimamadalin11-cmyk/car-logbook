import { expect, test } from 'vitest'
import { romanianDate } from '../../src/server/romanian-date.ts'
import { selectForDeletion } from '../../src/server/retention.ts'
import { feedEvents } from '../../src/server/feed.ts'
import { backup } from './fixtures.ts'

test.each([
  ['2026-12-04T21:59:00Z', '2026-12-04'],
  ['2026-12-04T22:00:00Z', '2026-12-05'], // winter, UTC+2
  ['2026-07-01T21:00:00Z', '2026-07-02'], // summer, UTC+3
])('%s is %s in Romania', (time, day) => expect(romanianDate(new Date(time))).toBe(day))

test('backups either side of Romanian midnight are two days', () => {
  const file = (iso: string) => ({ id: iso, storedAt: new Date(iso) })
  expect(selectForDeletion([file('2026-12-04T10:00:00Z'), file('2026-12-04T22:30:00Z')])).toEqual([])
  expect(selectForDeletion([file('2026-12-04T22:30:00Z'), file('2026-12-05T10:00:00Z')])).toEqual(['2026-12-04T22:30:00Z'])
})

test('the feed counts a reading entered just after Romanian midnight', () => {
  const { data } = backup()
  data.reminders = [{ id: 'r2', carId: 'c1', title: 'Oil', matches: null, exportedDue: null, rule: { kind: 'interval', months: null, km: 10000, lastDoneDate: '2026-11-01', lastDoneKm: 1000 } }]
  data.readings.push({ id: 'late', carId: 'c1', date: '2026-12-05', km: 2000, entryId: null })
  expect(feedEvents(data, new Date('2026-12-04T22:30:00Z'))).toHaveLength(1)
})
