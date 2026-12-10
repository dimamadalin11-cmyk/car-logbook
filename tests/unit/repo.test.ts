import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test } from 'vitest'
import { createRepo, type Repo } from '../../src/app/db/repo.ts'
import { costTotals } from '../../src/shared/money.ts'
import type { Car, Dataset, ServiceEntry } from '../../src/shared/types.ts'

let repo: Repo
let n = 0
beforeEach(() => { repo = createRepo(`test-${++n}`) })

const car: Car = { id: 'c1', name: 'Blue car', plate: '', make: '', model: '', year: null }
const entry = (over: Partial<ServiceEntry> = {}): ServiceEntry => ({ id: 'e1', carId: 'c1', date: '2026-11-01', odometerKm: 1000, type: 'oil_change', description: '', parts: '', costMinor: 25050, workshop: '', note: '', ...over })

describe('entries and readings', () => {
  test('an entry with an odometer keeps exactly one linked reading', async () => {
    await repo.saveEntry(entry())
    await repo.saveEntry(entry({ odometerKm: 1200, date: '2026-11-02' }))
    expect((await repo.exportDataset()).readings).toMatchObject([{ entryId: 'e1', km: 1200, date: '2026-11-02', carId: 'c1' }])
    await repo.saveEntry(entry({ odometerKm: null }))
    expect((await repo.exportDataset()).readings).toEqual([])
  })

  test('deleting an entry removes its reading', async () => {
    await repo.saveEntry(entry())
    await repo.deleteEntry('e1')
    const d = await repo.exportDataset()
    expect([d.entries, d.readings]).toEqual([[], []])
  })

  test("a typed reading replaces today's typed ones only", async () => {
    await repo.saveEntry(entry())
    await repo.saveReading({ id: 'old', carId: 'c1', date: '2026-10-01', km: 900, entryId: null })
    await repo.saveReading({ id: 'typo', carId: 'c1', date: '2026-11-01', km: 150000, entryId: null })
    await repo.saveReading({ id: 'other-car', carId: 'c2', date: '2026-11-01', km: 5, entryId: null })
    await repo.saveTodayReading({ id: 'fix', carId: 'c1', date: '2026-11-01', km: 1500, entryId: null })
    expect((await repo.exportDataset()).readings.map((r) => r.id).sort()).toEqual(['entry-e1', 'fix', 'old', 'other-car'])
  })

  test('an entry corrects a higher reading typed the same day, and no other', async () => {
    const typed = (id: string, km: number, date = '2026-11-01', carId = 'c1') => repo.saveReading({ id, carId, date, km, entryId: null })
    await typed('typo', 150000)
    await typed('lower', 900)
    await typed('other-day', 150000, '2026-11-02')
    await typed('other-car', 150000, '2026-11-01', 'c2')
    await repo.saveEntry(entry())
    expect((await repo.exportDataset()).readings.map((r) => r.id).sort()).toEqual(['entry-e1', 'lower', 'other-car', 'other-day'])
  })

  test('deleting a car removes everything that belongs to it', async () => {
    await repo.saveCar(car)
    await repo.saveCar({ ...car, id: 'c2' })
    await repo.saveEntry(entry())
    await repo.saveReading({ id: 'm1', carId: 'c1', date: '2026-11-03', km: 1100, entryId: null })
    await repo.saveReminder({ id: 'r1', carId: 'c1', title: 'Oil', matches: null, rule: { kind: 'fixed', dueDate: '2027-01-01' }, exportedDue: null })
    await repo.deleteCar('c1')
    const d = await repo.exportDataset()
    expect(d.cars.map((c) => c.id)).toEqual(['c2'])
    expect([d.entries, d.readings, d.reminders]).toEqual([[], [], []])
  })
})

describe('meta', () => {
  test('a new database has its own ids', async () => {
    const meta = await repo.meta()
    expect(meta.lineageId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect((await repo.exportDataset()).prefs.feedToken).toMatch(/^[0-9a-f]{32,}$/)
    expect((await repo.meta()).lineageId).toBe(meta.lineageId)
    expect(meta).toMatchObject({ lastBackupAt: null, dirtySince: null, revision: 0, restoreAnswered: false })
  })

  test('every data change raises the revision and marks the first unsaved moment', async () => {
    await repo.saveCar(car)
    const first = await repo.meta()
    expect(first.revision).toBe(1)
    expect(first.dirtySince).not.toBeNull()
    await repo.saveEntry(entry())
    await repo.savePrefs({ currency: 'RON' })
    const later = await repo.meta()
    expect(later.revision).toBe(3)
    expect(later.dirtySince).toBe(first.dirtySince)
  })

  test('preferences alone do not make the logbook non-empty', async () => {
    await repo.savePrefs({ currency: 'RON' })
    expect(await repo.isEmpty()).toBe(true)
    await repo.saveCar(car)
    expect(await repo.isEmpty()).toBe(false)
  })
})

describe('replaceAll', () => {
  const incoming: Dataset = { cars: [{ ...car, id: 'new' }], entries: [], reminders: [], readings: [], prefs: { currency: 'RON', calendarMode: 'oneoff', feedToken: 'a'.repeat(32) } }

  test('replaces data and preferences', async () => {
    await repo.saveCar(car)
    await repo.replaceAll(incoming)
    expect(await repo.exportDataset()).toEqual(incoming)
  })

  test('a failure leaves the old data', async () => {
    await repo.saveCar(car)
    const duplicate = { ...incoming, cars: [incoming.cars[0]!, incoming.cars[0]!] }
    await expect(repo.replaceAll(duplicate)).rejects.toThrow()
    expect((await repo.exportDataset()).cars).toEqual([car])
  })
})

test('cost totals per year skip entries without a cost', () => {
  expect(costTotals([entry(), entry({ id: 'e2', costMinor: 50 }), entry({ id: 'e3', date: '2025-01-01', costMinor: 100 }), entry({ id: 'e4', costMinor: null })]))
    .toEqual({ 2025: 100, 2026: 25100 })
})
