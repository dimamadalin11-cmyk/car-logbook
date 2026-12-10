import { describe, expect, test } from 'vitest'
import { kmGauge, reminderProgress } from '../../src/app/progress.ts'
import type { Reading, Reminder, Rule } from '../../src/shared/types.ts'

const today = '2026-03-15'
const reminder = (rule: Rule, title = 'Oil change'): Reminder => ({ id: title, carId: 'c1', title, matches: null, rule, exportedDue: null })
const fixed = (dueDate: string) => reminder({ kind: 'fixed', dueDate })
const interval = (over: Partial<Extract<Rule, { kind: 'interval' }>>, title?: string) =>
  reminder({ kind: 'interval', months: null, km: 10000, lastDoneDate: '2026-03-01', lastDoneKm: 1000, ...over }, title)
const reading = (km: number, date = '2026-03-10'): Reading => ({ id: `${date}-${km}`, carId: 'c1', date, km, entryId: null })

describe('reminderProgress', () => {
  test.each([
    ['2026-06-13', 0, 'teal'],
    ['2026-04-29', 0.5, 'teal'],
    ['2026-03-01', 1, 'red'],
    [today, 1, 'red'],
  ])('a fixed date %s fills over its last 90 days', (due, share, tone) => {
    expect(reminderProgress(fixed(due), [], today)).toEqual({ share, tone })
  })

  test('30 days before is amber', () => {
    expect(reminderProgress(fixed('2026-04-14'), [], today)?.tone).toBe('amber')
  })

  test('a month interval uses the share of time passed', () => {
    const r = interval({ months: 12, km: null, lastDoneDate: '2025-09-15', lastDoneKm: null })
    expect(reminderProgress(r, [], today)?.share).toBeCloseTo(0.5, 2)
  })

  test('months and km together use the larger share', () => {
    expect(reminderProgress(interval({ months: 12 }), [reading(9500)], today)).toEqual({ share: 0.85, tone: 'amber' })
  })

  test('a km interval without a reading has no bar', () => {
    expect(reminderProgress(interval({}), [], today)).toBeNull()
  })

  test('a reading below the last service leaves the bar empty', () => {
    expect(reminderProgress(interval({}), [reading(500)], today)?.share).toBe(0)
  })

  test('a reminder not yet due never reads 100%', () => {
    expect(reminderProgress(interval({}), [reading(10999)], today)?.share).toBe(0.99)
  })

  test('a zero interval from a damaged backup is ignored', () => {
    expect(reminderProgress(interval({ km: 0 }), [reading(500)], today)).toBeNull()
    expect(reminderProgress(interval({ months: 0, km: null, lastDoneDate: '2026-04-01', lastDoneKm: null }), [], today)).toBeNull()
    expect(kmGauge([interval({ km: 0 })], [reading(500)])).toBeNull()
  })
})

describe('kmGauge', () => {
  test('a reading below the last service never shows more than the interval left', () => {
    expect(kmGauge([interval({})], [reading(500)])).toMatchObject({ reminder: { title: 'Oil change' }, kmLeft: 10000, share: 0 })
  })

  test('a passed limit shows nothing left, never a negative number', () => {
    expect(kmGauge([interval({})], [reading(12000)])).toMatchObject({ reminder: { title: 'Oil change' }, kmLeft: 0, share: 1 })
  })

  test('the nearest km reminder wins', () => {
    const reminders = [interval({ km: 30000 }, 'Belt'), interval({}, 'Oil change')]
    expect(kmGauge(reminders, [reading(7800)])).toMatchObject({ reminder: { title: 'Oil change' }, kmLeft: 3200 })
  })

  test('nothing to show without a km reminder or a reading', () => {
    expect(kmGauge([fixed('2026-06-01'), interval({ months: 12, km: null })], [reading(7800)])).toBeNull()
    expect(kmGauge([interval({})], [])).toBeNull()
  })
})
