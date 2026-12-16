import { afterAll, beforeEach, expect, test } from 'vitest'
import { currencyName, formatCostInput, formatDate, formatDateTime, formatKm, formatMoney } from '../../src/app/format.ts'
import { applyLanguage } from '../../src/app/i18n.ts'
import { parseCost } from '../../src/shared/money.ts'

beforeEach(() => applyLanguage('ro'))
afterAll(() => applyLanguage('en'))

test('Romanian formats', () => {
  expect(formatDate('2026-12-16')).toBe('16.12.2026')
  expect(formatDateTime(new Date(2026, 11, 16, 14, 30).toISOString())).toBe('16.12.2026, 14:30')
  expect(formatKm(12345)).toBe('12.345 km')
  expect(formatKm(1234)).toBe('1.234 km')
  expect(formatMoney(125050, 'RON')).toBe('1.250,50 lei')
  expect(formatMoney(25050, 'EUR')).toBe('250,50\u00a0EUR')
  expect(formatMoney(25050, 'XX')).toBe('250,50 XX')
  expect(currencyName('RON')).toBe('lei')
})

test('a cost survives editing', () => {
  expect(formatCostInput(125050)).toBe('1250,50')
  expect(parseCost(formatCostInput(125050))).toBe(125050)
  expect(parseCost('1.250,50')).toBe('invalid')
  expect(parseCost('1.250')).toBe('invalid')
})

test('English is unchanged', () => {
  applyLanguage('en')
  expect(formatDate('2026-12-16')).toBe('16 Dec 2026')
  expect(formatKm(12345)).toBe('12,345 km')
  expect(formatMoney(25050, 'RON')).toBe('RON\u00a0250.50')
  expect(formatCostInput(125050)).toBe('1250.50')
})
