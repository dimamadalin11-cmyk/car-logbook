import { describe, expect, test } from 'vitest'
import { isEmptyDataset, parseBackup } from '../../src/shared/backup.ts'
import { backup } from './fixtures.ts'

const broken = (change: (b: any) => void) => {
  const copy = structuredClone(backup()) as any
  change(copy)
  return parseBackup(copy)
}

describe('parseBackup', () => {
  test('a saved file reads back unchanged', () => {
    expect(parseBackup(JSON.parse(JSON.stringify(backup())))).toEqual({ ok: true, backup: backup() })
  })

  test.each<[string, (b: any) => void]>([
    ['missing array', (b) => delete b.data.readings],
    ['wrong field type', (b) => (b.data.cars[0].name = 7)],
    ['entry without a car', (b) => (b.data.entries[0].carId = 'nope')],
    ['reading without a car', (b) => (b.data.readings[0].carId = 'nope')],
    ['impossible date', (b) => (b.data.entries[0].date = '2026-13-40')],
    ['bad rule', (b) => (b.data.reminders[0].rule = { kind: 'weekly' })],
    ['absurd interval', (b) => (b.data.reminders[0].rule = { kind: 'interval', months: 1e12, km: null, lastDoneDate: '2026-01-01', lastDoneKm: null })],
    ['duplicate id', (b) => b.data.cars.push(b.data.cars[0])],
    ['short feed token', (b) => (b.data.prefs.feedToken = 'abc')],
    ['bad lineage id', (b) => (b.lineageId = '../x')],
    ['no version', (b) => delete b.formatVersion],
  ])('refuses: %s', (_name, change) => {
    expect(broken(change)).toEqual({ ok: false, reason: 'invalid' })
  })

  test.each([null, 'text', 42, []])('refuses %j', (value) => expect(parseBackup(value)).toEqual({ ok: false, reason: 'invalid' }))

  test('accepts Romanian and refuses other languages', () => {
    expect(broken((b) => (b.data.prefs.language = 'ro')).ok).toBe(true)
    expect(broken((b) => (b.data.prefs.language = 'fr')).ok).toBe(false)
  })

  test('accepts a vignette with or without an end date, and refuses a bad one', () => {
    const vignette = (validUntil?: unknown) => broken((b) => Object.assign(b.data.entries[0], { type: 'vignette' }, validUntil === undefined ? {} : { validUntil })).ok
    expect([vignette(), vignette(null), vignette('2027-12-24')]).toEqual([true, true, true])
    expect([vignette('2027-13-40'), vignette(''), vignette(7)]).toEqual([false, false, false])
  })

  test('accepts optional car VIN and notes as strings, and refuses non-strings', () => {
    expect(broken((b) => Object.assign(b.data.cars[0], { vin: 'WVWZZZ1JZXW000001', notes: '5W-30' })).ok).toBe(true)
    expect(broken((b) => Object.assign(b.data.cars[0], { vin: 123 })).ok).toBe(false)
    expect(broken((b) => Object.assign(b.data.cars[0], { notes: ['5W-30'] })).ok).toBe(false)
  })

  test('a newer format is named as such', () => {
    expect(broken((b) => (b.formatVersion = 2))).toEqual({ ok: false, reason: 'newer_version' })
  })
})

test('a logbook with only preferences is empty', () => {
  expect(isEmptyDataset({ cars: [], entries: [], reminders: [], readings: [], prefs: backup().data.prefs })).toBe(true)
  expect(isEmptyDataset(backup().data)).toBe(false)
})
