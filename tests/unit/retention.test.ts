import { expect, test } from 'vitest'
import { selectForDeletion } from '../../src/server/retention.ts'

const file = (iso: string) => ({ id: iso, storedAt: new Date(iso) })

test('keeps only the latest copy of a day', () => {
  expect(selectForDeletion([file('2026-12-04T08:00:00Z'), file('2026-12-04T20:00:00Z')])).toEqual(['2026-12-04T08:00:00Z'])
})

test('keeps 30 recent days plus the latest copy of 12 recent months', () => {
  // One copy a day for 500 days, ending 2026-12-04.
  const files = Array.from({ length: 500 }, (_, i) => file(new Date(Date.UTC(2026, 11, 4 - i, 12)).toISOString()))
  const deleted = new Set(selectForDeletion(files))
  const kept = files.filter((f) => !deleted.has(f.id)).map((f) => f.id.slice(0, 10)).sort().reverse()
  expect(kept.slice(0, 30)).toEqual(files.slice(0, 30).map((f) => f.id.slice(0, 10)))
  // November is already covered by the daily copies, which reach back to 5 November.
  expect(kept.slice(30)).toEqual(['2026-10-31', '2026-09-30', '2026-08-31', '2026-07-31', '2026-06-30', '2026-05-31', '2026-04-30', '2026-03-31', '2026-02-28', '2026-01-31'])
})

test('rare backups are all kept', () => {
  expect(selectForDeletion([file('2024-01-01T00:00:00Z'), file('2025-06-01T00:00:00Z'), file('2026-12-04T00:00:00Z')])).toEqual([])
})
