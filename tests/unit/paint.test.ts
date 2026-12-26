import { expect, test } from 'vitest'
import { colourOf, PAINT } from '../../src/app/paint.ts'
import { parseBackup } from '../../src/shared/backup.ts'
import { STRINGS } from '../../src/shared/strings.ts'
import { backup } from './fixtures.ts'

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

test.each(Object.entries(PAINT))('white text is readable on %s', (_, { band }) =>
  expect(1.05 / (luminance(band) + 0.05)).toBeGreaterThanOrEqual(4.5))

test('cars without a colour differ, and a chosen colour wins', () => {
  const car = backup().data.cars[0]!
  const cars = [car, { ...car, id: 'c2' }, { ...car, id: 'c3', colour: 'grey' as const }]
  expect(cars.map((c) => colourOf(c, cars))).toEqual(['red', 'blue', 'grey'])
})

test('a backup may have a car colour or none, but not an unknown one', () => {
  const withColour = (colour: unknown) => {
    const file = backup()
    return parseBackup({ ...file, data: { ...file.data, cars: [{ ...file.data.cars[0], colour }] } }).ok
  }
  expect(parseBackup(backup()).ok).toBe(true)
  expect(withColour('green')).toBe(true)
  expect(withColour('tartan')).toBe(false)
})

test('days in Romanian', () => expect([1, 19, 20, 127].map(STRINGS.ro.dueNext.days)).toEqual(['zi', 'zile', 'de zile', 'de zile']))
