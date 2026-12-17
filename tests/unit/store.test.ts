import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { createStore } from '../../src/server/store.ts'

let dir: string
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'clb-store-')) })
afterEach(async () => { await rm(dir, { recursive: true, force: true }) })

test('no backup folder yet means no backups', async () => {
  expect(await createStore(dir).list()).toEqual([])
})

test('a storage error is reported, not shown as no backups', async () => {
  await writeFile(join(dir, 'backups'), 'not a folder')
  await expect(createStore(dir).list()).rejects.toThrow('ENOTDIR')
})
