import { describe, expect, test } from 'vitest'
import { computeDue, restartInterval, setNextFixed } from '../../src/shared/due.ts'
import type { Reading, Reminder, Rule, ServiceEntry } from '../../src/shared/types.ts'

const today = '2026-12-04'
const reminder = (rule: Rule): Reminder => ({ id: 'r1', carId: 'c1', title: 'Oil', matches: 'oil_change', rule, exportedDue: null })
const reading = (date: string, km: number): Reading => ({ id: `${date}-${km}`, carId: 'c1', date, km, entryId: null })
const interval = (over: Partial<Extract<Rule, { kind: 'interval' }>>): Rule => ({
  kind: 'interval', months: null, km: null, lastDoneDate: '2026-06-01', lastDoneKm: 50000, ...over,
})
const fiftyPerDay = [reading('2026-10-01', 50000), reading('2026-11-10', 52000)]

describe('fixed date', () => {
  test.each([
    ['2026-12-03', 'overdue'],
    ['2026-12-04', 'due_now'],
    ['2026-12-05', 'upcoming'],
  ])('%s is %s', (dueDate, status) => {
    expect(computeDue(reminder({ kind: 'fixed', dueDate }), [], today)).toEqual({ dueDate, status, estimated: false, needsOdometer: false })
  })
})

describe('interval', () => {
  test('months count from the last service', () => {
    expect(computeDue(reminder(interval({ months: 12 })), [], today)).toEqual({ dueDate: '2027-06-01', status: 'upcoming', estimated: false, needsOdometer: false })
  })

  test('km date is estimated from the driving rate', () => {
    expect(computeDue(reminder(interval({ km: 10000 })), fiftyPerDay, today)).toEqual({ dueDate: '2027-04-19', status: 'upcoming', estimated: true, needsOdometer: false })
  })

  test('with both rules the earlier date wins', () => {
    expect(computeDue(reminder(interval({ km: 10000, months: 12 })), fiftyPerDay, today).dueDate).toBe('2027-04-19')
    expect(computeDue(reminder(interval({ km: 10000, months: 8 })), fiftyPerDay, today)).toMatchObject({ dueDate: '2027-02-01', estimated: false })
  })

  test('a reached km limit is due now, dated on the reading', () => {
    const readings = [...fiftyPerDay, reading('2026-11-20', 60000)]
    expect(computeDue(reminder(interval({ km: 10000, months: 12 })), readings, today)).toEqual({ dueDate: '2026-11-20', status: 'due_now', estimated: false, needsOdometer: false })
  })

  test('an older passed month date stays overdue even when km is also reached', () => {
    const result = computeDue(reminder(interval({ km: 10000, months: 1 })), [reading('2026-11-20', 61000)], today)
    expect(result).toMatchObject({ dueDate: '2026-07-01', status: 'overdue' })
  })

  test('km only with one reading is unknown', () => {
    expect(computeDue(reminder(interval({ km: 10000 })), [reading('2026-11-10', 52000)], today)).toEqual({ dueDate: null, status: 'unknown', estimated: false, needsOdometer: true })
  })

  test('km and months with one reading uses months and asks for a reading', () => {
    expect(computeDue(reminder(interval({ km: 10000, months: 12 })), [reading('2026-11-10', 52000)], today)).toMatchObject({ dueDate: '2027-06-01', needsOdometer: true })
  })

  test('a km rule without a starting odometer asks for a reading', () => {
    expect(computeDue(reminder(interval({ km: 10000, lastDoneKm: null })), fiftyPerDay, today)).toMatchObject({ dueDate: null, needsOdometer: true })
  })
})

describe('after a service', () => {
  const entry: ServiceEntry = { id: 'e', carId: 'c1', date: '2026-12-01', odometerKm: 61000, type: 'oil_change', description: '', parts: '', costMinor: null, workshop: '', note: '' }

  test('restarting an interval counts from the entry and changes nothing else', () => {
    const before = { ...reminder(interval({ km: 10000, months: 12 })), exportedDue: '2027-06-01' }
    expect(restartInterval(before, entry)).toEqual({ ...before, rule: { ...before.rule, lastDoneDate: '2026-12-01', lastDoneKm: 61000 } })
  })

  test('a fixed reminder gets the next date', () => {
    expect(setNextFixed(reminder({ kind: 'fixed', dueDate: '2026-12-01' }), '2027-12-01').rule).toEqual({ kind: 'fixed', dueDate: '2027-12-01' })
  })
})
