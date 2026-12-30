import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { expect, test } from 'vitest'
import { openDb } from '../../src/app/db/db.ts'
import { createRepo } from '../../src/app/db/repo.ts'
import { parseBackup } from '../../src/shared/backup.ts'
import { entryMatches, findParts, partsFromText, sortEntries } from '../../src/shared/parts.ts'
import { backup } from './fixtures.ts'

const withParts = (parts: unknown) => {
  const file = structuredClone(backup()) as any
  file.data.entries[0].parts = parts
  return parseBackup(file)
}

test('typed text becomes one named row', () => {
  expect(partsFromText('Filter')).toEqual([{ name: 'Filter', oe: '' }])
  expect(partsFromText('  ')).toEqual([])
  expect(partsFromText([{ name: 'a', oe: 'b' }])).toEqual([{ name: 'a', oe: 'b' }])
})

test('an old backup loads with rows', () => {
  const parsed = withParts('Filter')
  expect(parsed.ok && parsed.backup.data.entries[0]!.parts).toEqual([{ name: 'Filter', oe: '' }])
})

test('malformed rows are refused', () => {
  expect(withParts([{ name: 1, oe: '' }]).ok).toBe(false)
  expect(withParts(7).ok).toBe(false)
})

test('a phone database from 1.2.1 keeps its part text', async () => {
  const old = new Dexie('upgrade')
  old.version(1).stores({ cars: 'id', entries: 'id, carId', reminders: 'id, carId', readings: 'id, carId, entryId', kv: 'key' })
  await old.table('entries').add({ ...backup().data.entries[0], parts: 'Filter' })
  old.close()
  expect((await openDb('upgrade').entries.toArray())[0]!.parts).toEqual([{ name: 'Filter', oe: '' }])
})

test('search ignores spacing, punctuation and capitals, newest first', () => {
  const { data } = backup()
  const first = data.entries[0]!
  data.entries = [
    { ...first, parts: [{ name: 'Oil filter', oe: '06J 115 403 Q' }] },
    { ...first, id: 'e2', date: '2026-11-20', parts: [{ name: '06J-115.403/q spare', oe: '' }, { name: 'Belt', oe: 'X1' }] },
  ]
  expect(findParts(data, '06j115403q').map((m) => m.entry.id)).toEqual(['e2', 'e1'])
  expect(findParts(data, ' - ')).toEqual([])
})

// An app from 1.2.1 left open during the update can still save a line of text afterwards.
test('text saved after the upgrade is still read as rows', async () => {
  const repo = createRepo('late-write')
  await repo.db.entries.add({ ...backup().data.entries[0]!, parts: 'Late filter' as never })
  expect((await repo.exportDataset()).entries[0]!.parts).toEqual([{ name: 'Late filter', oe: '' }])
})

test('search finds Romanian names typed without diacritics', () => {
  const { data } = backup()
  data.entries[0]!.parts = [{ name: 'Plăcuțe frână față', oe: '' }]
  expect(findParts(data, 'placute frana')).toHaveLength(1)
})

test('entryMatches searches description, workshop, note, part name and OE loosely', () => {
  const entry = {
    ...backup().data.entries[0]!,
    description: 'Schimb plăcuțe',
    workshop: 'Auto Service București',
    note: 'Garanție 2 ani',
    parts: [{ name: 'Plăcuțe frână', oe: '5Q0-698-151' }],
  }
  expect(entryMatches(entry, '')).toBe(true)
  expect(entryMatches(entry, 'schimb placute')).toBe(true)
  expect(entryMatches(entry, 'bucuresti')).toBe(true)
  expect(entryMatches(entry, 'garantie')).toBe(true)
  expect(entryMatches(entry, '5q0698151')).toBe(true)
  expect(entryMatches(entry, 'distrib')).toBe(false)
})

test('sortEntries orders newest first, then higher odometer, then id', () => {
  const base = backup().data.entries[0]!
  const sorted = sortEntries([
    { ...base, id: 'b', date: '2026-05-10', odometerKm: 1000 },
    { ...base, id: 'a', date: '2026-05-10', odometerKm: 1000 },
    { ...base, id: 'c', date: '2026-05-10', odometerKm: 1500 },
    { ...base, id: 'd', date: '2026-05-10', odometerKm: null },
    { ...base, id: 'e', date: '2026-06-01', odometerKm: null },
  ])
  expect(sorted.map((e) => e.id)).toEqual(['e', 'c', 'a', 'b', 'd'])
})
