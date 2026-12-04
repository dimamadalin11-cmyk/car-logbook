import { expect, test } from 'vitest'
import { parseCost } from '../../src/shared/money.ts'

test.each([
  ['250,50', 25050], ['250.5', 25050], ['250', 25000], [' 0,07 ', 7], ['0', 0],
])('reads %j', (text, minor) => expect(parseCost(text)).toBe(minor))

test('empty means no cost', () => expect(parseCost('  ')).toBeNull())

test.each(['abc', '-3', '1.234,5', '1,234', '12,', '1e3', '999999999999999999'])('refuses %j', (text) => expect(parseCost(text)).toBe('invalid'))
