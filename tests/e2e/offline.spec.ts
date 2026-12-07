import { mkdtemp, readdir, rm } from 'node:fs/promises'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { createServer } from '../../src/server/http.ts'

test.use({ serviceWorkers: 'allow' })

const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()

test('after one load the app opens and saves with the server stopped', async ({ page }) => {
  const dataDir = await mkdtemp(join(tmpdir(), 'clb-offline-'))
  const server = createServer({ staticDir: 'dist-e2e', dataDir })
  await new Promise<void>((done) => server.listen(0, done))
  const base = `http://localhost:${(server.address() as AddressInfo).port}`
  try {
    await page.goto(base)
    await page.evaluate(async () => void (await navigator.serviceWorker.ready))
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
    for (const asset of ['/manifest.webmanifest', '/apple-touch-icon.png']) expect((await page.request.get(base + asset)).status(), asset).toBe(200)

    // With the server up, a change reaches it as a backup.
    await tab(page, 'Cars')
    await page.getByRole('button', { name: 'Add car' }).click()
    await page.getByLabel('Name').fill('Blue car')
    await page.getByRole('button', { name: 'Save car' }).click()
    await expect.poll(async () => (await readdir(join(dataDir, 'backups')).catch(() => [])).length, { timeout: 15_000 }).toBe(1)

    server.closeAllConnections()
    await new Promise((done) => server.close(done))

    await page.reload()
    await tab(page, 'Add')
    await page.getByLabel('Description').fill('Logged offline')
    await page.getByRole('button', { name: 'Save entry' }).click()
    await expect(page.getByRole('list', { name: 'Service history' })).toContainText('Logged offline')
    // Backups and the calendar feed are never answered from a cache.
    for (const path of ['/api/backups', '/feed/ab.ics']) {
      expect(await page.evaluate((p) => fetch(p).then((r) => `answered ${r.status}`, () => 'failed'), path), path).toBe('failed')
    }
    // Opening such an address must not fall back to the cached app either.
    await expect(page.goto(`${base}/api/backups`)).rejects.toThrow()
  } finally {
    server.close()
    await rm(dataDir, { recursive: true, force: true })
  }
})
