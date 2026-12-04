import type { BackupFile } from '../../src/shared/backup.ts'

export const LINEAGE_A = '11111111-1111-4111-8111-111111111111'
export const LINEAGE_B = '22222222-2222-4222-8222-222222222222'
export const TOKEN = 'ab'.repeat(32)

export const backup = (lineageId = LINEAGE_A, dueDate = '2027-01-15', token = TOKEN): BackupFile => ({
  formatVersion: 1,
  createdAt: '2026-12-04T10:00:00.000Z',
  lineageId,
  data: {
    cars: [{ id: 'c1', name: 'Test car', plate: 'TEST-1', make: '', model: '', year: 2015 }],
    entries: [{ id: 'e1', carId: 'c1', date: '2026-11-01', odometerKm: 1000, type: 'oil_change', description: '', parts: '', costMinor: null, workshop: '', note: '' }],
    reminders: [{ id: 'r1', carId: 'c1', title: 'Insurance', matches: 'insurance', rule: { kind: 'fixed', dueDate }, exportedDue: null }],
    readings: [{ id: 'entry-e1', carId: 'c1', date: '2026-11-01', km: 1000, entryId: 'e1' }],
    prefs: { currency: 'EUR', calendarMode: 'feed', feedToken: token },
  },
})
