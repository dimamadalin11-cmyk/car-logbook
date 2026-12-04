import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { createStore } from '../../src/server/store.ts'
import { backup, LINEAGE_A, LINEAGE_B, TOKEN } from './fixtures.ts'

let dir: string
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'clb-store-')) })
afterEach(async () => { await rm(dir, { recursive: true, force: true }) })
const at = (iso: string) => new Date(iso)

describe('store', () => {
  test('saves, lists and reads back', async () => {
    const store = createStore(dir)
    const saved = await store.save(backup(), at('2026-12-04T10:00:00.000Z'))
    expect(saved.storedAt).toBe('2026-12-04T10:00:00.000Z')
    expect(await store.list()).toEqual([{ lineageId: LINEAGE_A, id: saved.id, storedAt: saved.storedAt, cars: 1, entries: 1, reminders: 1 }])
    expect(await store.read(LINEAGE_A, saved.id)).toEqual(backup())
  })

  test('lists newest first and survives two saves in the same millisecond', async () => {
    const store = createStore(dir)
    const first = await store.save(backup(), at('2026-12-03T10:00:00Z'))
    const second = await store.save(backup(LINEAGE_B), at('2026-12-04T10:00:00Z'))
    const third = await store.save(backup(LINEAGE_B), at('2026-12-04T10:00:00Z'))
    expect(third.id).not.toBe(second.id)
    expect((await store.list()).map((f) => f.id).at(-1)).toBe(first.id)
  })

  test('the last upload counts as newest even if the clock goes back', async () => {
    const store = createStore(dir)
    await store.save(backup(LINEAGE_A, '2027-01-15'), at('2026-12-04T10:00:00Z'))
    await store.save(backup(LINEAGE_A, '2027-02-20'), at('2026-12-04T10:00:00Z'))
    await store.save(backup(LINEAGE_A, '2027-03-30'), at('2026-12-04T09:00:00Z'))
    const [newest] = await store.list()
    expect((await store.read(LINEAGE_A, newest!.id))!.data.reminders[0]!.rule).toEqual({ kind: 'fixed', dueDate: '2027-03-30' })
  })

  test('one lineage never prunes another', async () => {
    const store = createStore(dir)
    await store.save(backup(LINEAGE_A), at('2026-12-04T08:00:00Z'))
    await store.save(backup(LINEAGE_B), at('2026-12-04T09:00:00Z'))
    await store.save(backup(LINEAGE_B), at('2026-12-04T10:00:00Z'))
    expect((await store.list()).map((f) => f.lineageId)).toEqual([LINEAGE_B, LINEAGE_A])
  })

  test('refuses ids that could leave the folder', async () => {
    const store = createStore(dir)
    await expect(store.save(backup('../escape'), at('2026-12-04T10:00:00Z'))).rejects.toThrow()
    expect(await store.read('../..', 'x')).toBeNull()
    expect(await store.read(LINEAGE_A, '../../etc/passwd')).toBeNull()
  })

  test('ignores leftover and damaged files', async () => {
    const store = createStore(dir)
    const saved = await store.save(backup(), at('2026-12-04T10:00:00Z'))
    const folder = join(dir, 'backups', LINEAGE_A)
    await writeFile(join(folder, '2026-12-05T10-00-00-000Z.json.tmp'), '{')
    await writeFile(join(folder, '2026-12-06T10-00-00-000Z.json'), '{')
    expect((await store.list()).map((f) => f.id)).toEqual([saved.id])
    expect((await readdir(folder)).length).toBe(3)
  })

  test('finds the newest backup for a feed token', async () => {
    const store = createStore(dir)
    await store.save(backup(LINEAGE_A, '2027-01-15'), at('2026-12-01T10:00:00Z'))
    await store.save(backup(LINEAGE_A, '2027-02-20'), at('2026-12-02T10:00:00Z'))
    await store.save(backup(LINEAGE_B, '2030-01-01', 'cd'.repeat(32)), at('2026-12-03T10:00:00Z'))
    expect((await store.latestByFeedToken(TOKEN))?.data.reminders[0]!.rule).toEqual({ kind: 'fixed', dueDate: '2027-02-20' })
    expect(await store.latestByFeedToken('ef'.repeat(32))).toBeNull()
  })
})
