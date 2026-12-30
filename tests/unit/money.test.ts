import { expect, test } from 'vitest'
import { allTimeCost, parseCost } from '../../src/shared/money.ts'
import { backup } from './fixtures.ts'

test.each([
  ['250,50', 25050], ['250.5', 25050], ['250', 25000], [' 0,07 ', 7], ['0', 0],
])('reads %j', (text, minor) => expect(parseCost(text)).toBe(minor))

test('empty means no cost', () => expect(parseCost('  ')).toBeNull())

test.each(['abc', '-3', '1.234,5', '1,234', '12,', '1e3', '999999999999999999'])('refuses %j', (text) => expect(parseCost(text)).toBe('invalid'))

test('allTimeCost returns null when empty or unpriced, and sums across years', () => {
  const base = backup().data.entries[0]!
  expect(allTimeCost([])).toBeNull()
  expect(allTimeCost([{ ...base, costMinor: null }])).toBeNull()
  expect(allTimeCost([
    { ...base, id: 'e1', date: '2025-01-01', costMinor: 12050 },
    { ...base, id: 'e2', date: '2026-01-01', costMinor: null },
    { ...base, id: 'e3', date: '2026-06-01', costMinor: 3000 },
  ])).toBe(15050)
})
