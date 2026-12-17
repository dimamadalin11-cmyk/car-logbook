import { partsFromText } from '../../shared/parts.ts'
import type { Car, Dataset, Prefs, Reading, Reminder, ServiceEntry } from '../../shared/types.ts'
import { openDb, type Meta } from './db.ts'

export type { Meta }

export function createRepo(name: string) {
  const db = openDb(name)
  const tables = [db.cars, db.entries, db.reminders, db.readings, db.kv]

  async function meta(): Promise<Meta> {
    return (await db.kv.get('meta'))!.value as Meta
  }
  async function prefs(): Promise<Prefs> {
    return (await db.kv.get('prefs'))!.value as Prefs
  }
  async function setMeta(patch: Partial<Meta>): Promise<void> {
    await db.transaction('rw', db.kv, async () => {
      await db.kv.put({ key: 'meta', value: { ...(await meta()), ...patch } })
    })
  }

  const readDataset = async (): Promise<Dataset> => ({
    cars: await db.cars.toArray(),
    // An old app still open during the update can have saved text after the upgrade ran.
    entries: (await db.entries.toArray()).map((e) => ({ ...e, parts: partsFromText(e.parts) })),
    reminders: await db.reminders.toArray(),
    readings: await db.readings.toArray(),
    prefs: await prefs(),
  })

  /** Runs a data change and records it, in one transaction. */
  function change(work: () => Promise<unknown>): Promise<void> {
    return db.transaction('rw', tables, async () => {
      await work()
      const current = await meta()
      await db.kv.put({ key: 'meta', value: { ...current, revision: current.revision + 1, dirtySince: current.dirtySince ?? new Date().toISOString() } })
    })
  }

  return {
    db,
    meta,
    setMeta,
    /** Records a successful upload of the data as it was at `revision`. */
    markBackedUp: (revision: number, at: string) =>
      db.transaction('rw', db.kv, async () => {
        const current = await meta()
        await db.kv.put({ key: 'meta', value: { ...current, refusedAt: null, lastBackupAt: at, dirtySince: current.revision === revision ? null : at } })
      }),
    /** Bookkeeping only: no new revision, so this does not start another backup. */
    markRefused: (at: string) => db.transaction('rw', db.kv, () => setMeta({ refusedAt: at })),
    saveCar: (car: Car) => change(() => db.cars.put(car)),
    deleteCar: (id: string) =>
      change(async () => {
        await db.cars.delete(id)
        await db.entries.where('carId').equals(id).delete()
        await db.reminders.where('carId').equals(id).delete()
        await db.readings.where('carId').equals(id).delete()
      }),
    saveEntry: (entry: ServiceEntry) =>
      change(async () => {
        await db.entries.put(entry)
        await db.readings.where('entryId').equals(entry.id).delete()
        const km = entry.odometerKm
        if (km !== null) {
          // A higher figure typed by hand that day was a typo; left in place it would outrank this one.
          await db.readings.where('carId').equals(entry.carId).filter((r) => r.date === entry.date && r.entryId === null && r.km > km).delete()
          await db.readings.put({ id: `entry-${entry.id}`, carId: entry.carId, date: entry.date, km, entryId: entry.id })
        }
      }),
    deleteEntry: (id: string) =>
      change(async () => {
        await db.entries.delete(id)
        await db.readings.where('entryId').equals(id).delete()
      }),
    saveReading: (reading: Reading) => change(() => db.readings.put(reading)),
    /** A reading typed by hand replaces earlier ones typed that day, so a typo can be corrected downwards. */
    saveTodayReading: (reading: Reading) =>
      change(async () => {
        await db.readings.where('carId').equals(reading.carId).filter((r) => r.date === reading.date && r.entryId === null).delete()
        await db.readings.put(reading)
      }),
    saveReminder: (reminder: Reminder) => change(() => db.reminders.put(reminder)),
    deleteReminder: (id: string) => change(() => db.reminders.delete(id)),
    savePrefs: (patch: Partial<Prefs>) => change(async () => db.kv.put({ key: 'prefs', value: { ...(await prefs()), ...patch } })),
    exportDataset: (): Promise<Dataset> => db.transaction('r', tables, readDataset),
    /** The data together with the bookkeeping that belongs to exactly that data. */
    snapshot: (): Promise<{ meta: Meta; data: Dataset }> =>
      db.transaction('r', tables, async () => ({ meta: await meta(), data: await readDataset() })),
    replaceAll: (data: Dataset, patch: Partial<Meta> = {}) =>
      change(async () => {
        // Replaced data starts its own history on the lab, so pruning never removes copies of what was here before.
        await db.kv.put({ key: 'meta', value: { ...(await meta()), refusedAt: null, ...patch, lineageId: crypto.randomUUID() } })
        await Promise.all([db.cars.clear(), db.entries.clear(), db.reminders.clear(), db.readings.clear()])
        await db.cars.bulkAdd(data.cars)
        await db.entries.bulkAdd(data.entries)
        await db.reminders.bulkAdd(data.reminders)
        await db.readings.bulkAdd(data.readings)
        await db.kv.put({ key: 'prefs', value: data.prefs })
      }),
    isEmpty: async () => (await Promise.all([db.cars.count(), db.entries.count(), db.reminders.count(), db.readings.count()])).every((n) => n === 0),
  }
}

export type Repo = ReturnType<typeof createRepo>

export const repo = createRepo('car-logbook')
