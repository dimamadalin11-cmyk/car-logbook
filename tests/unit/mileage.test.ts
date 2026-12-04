import { describe, expect, test } from 'vitest'
import { conflictsWithHistory, kmPerDay, latestReading } from '../../src/shared/mileage.ts'
import type { Reading } from '../../src/shared/types.ts'

const today = '2026-12-04'
const r = (date: string, km: number): Reading => ({ id: `${date}-${km}`, carId: 'c1', date, km, entryId: null })

describe('kmPerDay', () => {
  test('ignores readings older than 12 months', () => {
    expect(kmPerDay([r('2024-12-01', 0), r('2026-10-01', 50000), r('2026-11-10', 52000)], today)).toBe(50)
  })
  test('needs at least 14 days between readings', () => {
    expect(kmPerDay([r('2026-11-01', 100), r('2026-11-14', 200)], today)).toBeNull()
    expect(kmPerDay([r('2026-11-01', 100), r('2026-11-15', 240)], today)).toBe(10)
  })
  test('gives nothing without distance or with a lower newest value', () => {
    expect(kmPerDay([r('2026-10-01', 100), r('2026-11-15', 100)], today)).toBeNull()
    expect(kmPerDay([r('2026-10-01', 500), r('2026-11-15', 100)], today)).toBeNull()
  })
  test('does not depend on input order', () => {
    expect(kmPerDay([r('2026-11-10', 52000), r('2026-10-01', 50000)], today)).toBe(50)
  })
  test('ignores readings dated after today', () => {
    expect(kmPerDay([r('2026-10-01', 50000), r('2026-11-10', 52000), r('2027-06-01', 52001)], today)).toBe(50)
  })
})

test('latest reading is the newest date, ties going to the highest km', () => {
  expect(latestReading([r('2026-11-10', 5), r('2026-11-10', 9), r('2026-10-01', 99)])?.km).toBe(9)
  expect(latestReading([])).toBeNull()
})

describe('conflictsWithHistory', () => {
  const history = [r('2026-10-01', 50000), r('2026-11-10', 52000)]
  test.each([
    ['2026-11-20', 51000, true],
    ['2026-09-01', 50500, true],
    ['2026-11-20', 53000, false],
    ['2026-10-20', 51000, false],
    ['2026-11-10', 51900, false],
  ])('%s at %i km: %s', (date, km, expected) => {
    expect(conflictsWithHistory(history, date, km)).toBe(expected)
  })
})
