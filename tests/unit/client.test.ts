import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { restore, uploadIfNeeded } from '../../src/app/backup/client.ts'
import { createRepo, type Repo } from '../../src/app/db/repo.ts'
import { parseBackup, type BackupInfo } from '../../src/shared/backup.ts'
import { backup, LINEAGE_B } from './fixtures.ts'

let repo: Repo
let n = 0
beforeEach(() => { repo = createRepo(`client-${++n}`) })

const now = () => new Date('2026-03-15T12:00:00.000Z')
const car = { id: 'c1', name: 'Blue car', plate: '', make: '', model: '', year: null }
const answer = (status: number, body: unknown = {}) => vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }))

describe('uploadIfNeeded', () => {
  test('an empty logbook is never uploaded', async () => {
    await repo.savePrefs({ currency: 'RON' })
    const send = answer(201)
    expect(await uploadIfNeeded({ repo, fetch: send, now })).toBe('skipped_empty')
    expect(send).not.toHaveBeenCalled()
  })

  test('success sends a valid backup, records the time and clears dirty', async () => {
    await repo.saveCar(car)
    const send = answer(201)
    expect(await uploadIfNeeded({ repo, fetch: send, now })).toBe('uploaded')
    const [url, init] = send.mock.calls[0]!
    const { lineageId } = await repo.meta()
    expect(url).toBe(`/api/backups/${lineageId}`)
    expect(init).toMatchObject({ method: 'PUT', headers: { 'content-type': 'application/json' } })
    expect(parseBackup(JSON.parse(init!.body as string))).toMatchObject({ ok: true, backup: { lineageId, data: { cars: [car] } } })
    expect(await repo.meta()).toMatchObject({ lastBackupAt: now().toISOString(), dirtySince: null })
  })

  test('nothing changed, nothing sent', async () => {
    await repo.saveCar(car)
    await uploadIfNeeded({ repo, fetch: answer(201), now })
    const send = answer(201)
    expect(await uploadIfNeeded({ repo, fetch: send, now })).toBe('skipped_clean')
    expect(send).not.toHaveBeenCalled()
  })

  test('a forced upload sends even when nothing changed, so a lab that lost its copies gets one', async () => {
    await repo.saveCar(car)
    await uploadIfNeeded({ repo, fetch: answer(201), now })
    const send = answer(201)
    expect(await uploadIfNeeded({ repo, fetch: send, now, force: true })).toBe('uploaded')
    expect(send).toHaveBeenCalledOnce()
  })

  test('a forced upload of an empty logbook is still not sent', async () => {
    const send = answer(201)
    expect(await uploadIfNeeded({ repo, fetch: send, now, force: true })).toBe('skipped_empty')
    expect(send).not.toHaveBeenCalled()
  })

  test.each([
    ['offline', vi.fn<typeof fetch>(async () => { throw new TypeError('offline') })],
    ['a gateway with nothing behind it', answer(502)],
  ])('%s is unreachable and changes nothing', async (_, send) => {
    await repo.saveCar(car)
    const before = await repo.meta()
    expect(await uploadIfNeeded({ repo, fetch: send, now })).toBe('unreachable')
    expect(await repo.meta()).toEqual(before)
  })

  test.each([500, 413, 200])('a %s answer is remembered as refused until an upload succeeds', async (status) => {
    await repo.saveCar(car)
    const before = await repo.meta()
    expect(await uploadIfNeeded({ repo, fetch: answer(status), now })).toBe('rejected')
    // The same revision, or the automatic backup would start again and again.
    expect(await repo.meta()).toEqual({ ...before, refusedAt: now().toISOString() })
    await uploadIfNeeded({ repo, fetch: answer(201), now })
    expect((await repo.meta()).refusedAt).toBeNull()
  })

  test('a change made during the upload stays dirty', async () => {
    await repo.saveCar(car)
    const send = vi.fn<typeof fetch>(async () => {
      await repo.saveCar({ ...car, name: 'Renamed' })
      return new Response('{}', { status: 201 })
    })
    expect(await uploadIfNeeded({ repo, fetch: send, now })).toBe('uploaded')
    expect((await repo.meta()).dirtySince).toBe(now().toISOString())
  })
})

describe('restore', () => {
  const info: BackupInfo = { lineageId: LINEAGE_B, id: '2026-03-01T10-00-00-000Z', storedAt: '2026-03-01T10:00:00.000Z', cars: 1, entries: 1, reminders: 1 }

  test('replaces the data and starts a new history', async () => {
    await repo.saveCar({ ...car, id: 'old' })
    const send = answer(200, backup(LINEAGE_B))
    await restore(info, { repo, fetch: send })
    expect(send.mock.calls[0]![0]).toBe(`/api/backups/${LINEAGE_B}/${info.id}`)
    expect(await repo.exportDataset()).toEqual(backup(LINEAGE_B).data)
    expect((await repo.meta()).lineageId).not.toBe(LINEAGE_B)
    expect(await repo.meta()).toMatchObject({ restoreAnswered: true, lastBackupAt: info.storedAt })
    // The restored copy is uploaded again so it becomes the newest one the calendar feed reads.
    expect((await repo.meta()).dirtySince).not.toBeNull()
  })

  test('forgets a refusal that belonged to the replaced data', async () => {
    await repo.saveCar(car)
    await uploadIfNeeded({ repo, fetch: answer(500), now })
    await restore(info, { repo, fetch: answer(200, backup(LINEAGE_B)) })
    expect((await repo.meta()).refusedAt).toBeNull()
  })

  test.each([
    ['a missing copy', answer(404)],
    ['a damaged copy', answer(200, { formatVersion: 1 })],
  ])('%s changes nothing', async (_, send) => {
    await repo.saveCar(car)
    const before = await repo.meta()
    await expect(restore(info, { repo, fetch: send })).rejects.toThrow()
    expect((await repo.exportDataset()).cars).toEqual([car])
    expect(await repo.meta()).toEqual(before)
  })
})
