import 'fake-indexeddb/auto'
import { mkdtemp, rm } from 'node:fs/promises'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { listBackups, restore, uploadIfNeeded } from '../../src/app/backup/client.ts'
import { createRepo } from '../../src/app/db/repo.ts'
import { createServer } from '../../src/server/http.ts'

let dataDir: string
let server: ReturnType<typeof createServer>
let send: typeof fetch
let time = new Date('2026-03-01T10:00:00Z')
const now = () => time
const car = (id: string) => ({ id, name: id, plate: '', make: '', model: '', year: null })

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'clb-restore-'))
  server = createServer({ staticDir: dataDir, dataDir, now })
  await new Promise<void>((done) => server.listen(0, done))
  const base = `http://localhost:${(server.address() as AddressInfo).port}`
  send = (input, init) => fetch(base + String(input), init)
  time = new Date('2026-03-01T10:00:00Z')
})
afterEach(async () => {
  server.closeAllConnections()
  server.close()
  await rm(dataDir, { recursive: true, force: true })
})

/** A logbook with an old copy from 1 March and a newer one, with a second car, from today. */
async function twoCopies(name: string) {
  const repo = createRepo(name)
  await repo.saveCar(car('first'))
  await uploadIfNeeded({ repo, fetch: send, now })
  time = new Date('2026-03-15T09:00:00Z')
  await repo.saveCar(car('second'))
  await uploadIfNeeded({ repo, fetch: send, now })
  return repo
}

const carsInCopies = async () => (await listBackups(send)).map((c) => c.cars)

test('restoring an older copy never removes the newer one from the lab', async () => {
  const repo = await twoCopies('restore-safety')
  const old = (await listBackups(send)).find((c) => c.cars === 1)!
  const token = (await repo.exportDataset()).prefs.feedToken
  await restore(old, { repo, fetch: send })
  time = new Date('2026-03-15T09:05:00Z')
  expect(await uploadIfNeeded({ repo, fetch: send, now })).toBe('uploaded')
  expect((await carsInCopies()).sort()).toEqual([1, 1, 2])
  // The calendar feed follows the restored data.
  expect((await repo.exportDataset()).prefs.feedToken).toBe(token)
})

test('replacing the data from a file never removes a copy from the lab', async () => {
  const repo = await twoCopies('import-safety')
  await repo.replaceAll({ ...(await repo.exportDataset()), cars: [car('imported')] })
  time = new Date('2026-03-15T09:05:00Z')
  await uploadIfNeeded({ repo, fetch: send, now })
  expect((await carsInCopies()).sort()).toEqual([1, 1, 2])
})

test('data replaced while an upload is being prepared is not filed in the old history', async () => {
  const repo = createRepo('upload-race')
  await repo.saveCar(car('first'))
  const before = (await repo.meta()).lineageId
  const data = await repo.exportDataset()
  let body = { lineageId: '', data }
  const capture: typeof fetch = async (_, init) => {
    body = JSON.parse(init!.body as string)
    return new Response('{}', { status: 201 })
  }
  const upload = uploadIfNeeded({ repo, fetch: capture, now })
  const replace = repo.replaceAll({ ...data, cars: [car('replaced')] })
  await Promise.all([upload, replace])
  expect(body.lineageId === before ? body.data.cars[0]!.id : 'first').toBe('first')
})
