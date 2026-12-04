import { expect, test } from 'vitest'
import { addDays, addMonths, diffDays } from '../../src/shared/dates.ts'

test('adding a month at a month end lands on the last day of February', () => {
  expect(addMonths('2027-01-31', 1)).toBe('2027-02-28')
  expect(addMonths('2028-01-31', 1)).toBe('2028-02-29')
})

test('adding months crosses years in both directions', () => {
  expect(addMonths('2026-11-15', 3)).toBe('2027-02-15')
  expect(addMonths('2026-12-04', -12)).toBe('2025-12-04')
})

test('day arithmetic ignores clock changes', () => {
  expect(addDays('2027-03-27', 2)).toBe('2027-03-29')
  expect(diffDays('2027-03-27', '2027-03-29')).toBe(2)
  expect(diffDays('2027-03-29', '2027-03-27')).toBe(-2)
})
