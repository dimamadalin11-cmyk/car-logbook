import Dexie, { type Table } from 'dexie'
import { partsFromText } from '../../shared/parts.ts'
import type { Car, Prefs, Reading, Reminder, ServiceEntry } from '../../shared/types.ts'

export interface Meta {
  lineageId: string
  lastBackupAt: string | null
  dirtySince: string | null
  revision: number
  restoreAnswered: boolean
  /** When the lab last turned a backup down; cleared by the next one it takes. */
  refusedAt?: string | null
}

export type KvRow = { key: 'prefs'; value: Prefs } | { key: 'meta'; value: Meta }

export type Db = Dexie & {
  cars: Table<Car, string>
  entries: Table<ServiceEntry, string>
  reminders: Table<Reminder, string>
  readings: Table<Reading, string>
  kv: Table<KvRow, string>
}

const randomHex = (bytes: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('')

export function openDb(name: string): Db {
  const db = new Dexie(name) as Db
  db.version(1).stores({ cars: 'id', entries: 'id, carId', reminders: 'id, carId', readings: 'id, carId, entryId', kv: 'key' })
  db.version(2).upgrade((tx) => tx.table('entries').toCollection().modify((e: ServiceEntry) => { e.parts = partsFromText(e.parts) }))
  db.on('populate', () =>
    db.kv.bulkAdd([
      { key: 'prefs', value: { currency: 'EUR', calendarMode: 'feed', feedToken: randomHex(32) } },
      { key: 'meta', value: { lineageId: crypto.randomUUID(), lastBackupAt: null, dirtySince: null, revision: 0, restoreAnswered: false } },
    ]),
  )
  return db
}
