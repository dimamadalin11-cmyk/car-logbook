import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { languageOf, phoneLanguage, roCount, STRINGS } from '../../src/shared/strings.ts'

test('phone language', () => {
  expect(phoneLanguage('ro-RO')).toBe('ro')
  expect(phoneLanguage('ro-MD')).toBe('ro')
  expect(phoneLanguage('en-GB')).toBe('en')
})

test('a missing language means English', () => expect(languageOf({})).toBe('en'))

test.each([[0, '0 luni'], [1, '1 lună'], [19, '19 luni'], [20, '20 de luni'], [101, '101 luni'], [120, '120 de luni']])('count %i', (n, out) =>
  expect(roCount(n, 'lună', 'luni')).toBe(out))

test('no cedilla letters', () => expect(readFileSync('src/shared/strings.ts', 'utf8')).not.toMatch(/[ŞşŢţ]/))

// The gauge puts "<reminder>: " in front of this, so it must not bring a colon of its own.
test('Romanian distance left has no second colon', () => expect(STRINGS.ro.gauge.left('5.000 km')).toBe('mai sunt 5.000 km'))
