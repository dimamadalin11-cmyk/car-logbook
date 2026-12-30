import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { backup, LINEAGE_B } from '../unit/fixtures.ts'

const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
const INFO = { lineageId: LINEAGE_B, id: '2026-03-01T10-00-00-000Z', storedAt: '2026-03-01T10:00:00.000Z', cars: 1, entries: 1, reminders: 1 }

/** A stand-in for the home lab. Returns the uploaded bodies. */
async function lab(page: Page, copies: (typeof INFO)[] = []) {
  const uploads: string[] = []
  await page.route('**/api/backups**', async (route) => {
    const request = route.request()
    if (request.method() === 'PUT') {
      uploads.push(request.postData()!)
      return route.fulfill({ status: 201, json: {} })
    }
    const path = new URL(request.url()).pathname
    return route.fulfill({ json: path === '/api/backups' ? copies : backup(LINEAGE_B) })
  })
  return uploads
}

async function addCar(page: Page, name = 'Blue car') {
  await tab(page, 'Cars')
  await page.getByRole('button', { name: 'Add car' }).click()
  await page.getByLabel('Name').fill(name)
  await page.getByRole('button', { name: 'Save car' }).click()
  await expect(page.getByRole('button', { name: new RegExp(name) })).toBeVisible()
}

const importFile = (page: Page, content: string) =>
  page.getByLabel('Import a backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(content) })

test('a change is uploaded and Settings shows the time', async ({ page }) => {
  const uploads = await lab(page)
  await page.goto('/')
  await addCar(page)
  await expect.poll(() => uploads.length, { timeout: 15_000 }).toBeGreaterThan(0)
  await tab(page, 'Settings')
  await expect(page.getByText(/Last backup: \d/)).toBeVisible()
  await expect(page.getByText('Changes not yet backed up')).toHaveCount(0)
})

test('the home screen warns after 14 days without a backup', async ({ page }) => {
  await page.route('**/api/backups**', (route) => route.abort())
  await page.clock.setFixedTime(new Date('2026-03-01T12:00:00'))
  await page.goto('/')
  await addCar(page)
  await tab(page, 'Due next')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.clock.setFixedTime(new Date('2026-03-16T12:00:00'))
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('not backed up')
})

test('a fresh install offers restore, and declining keeps it empty', async ({ page }) => {
  const uploads = await lab(page, [INFO])
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Restore your logbook?' })).toBeVisible()
  await page.getByRole('button', { name: 'Start empty' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Due next' })).toBeVisible()
  expect(uploads).toEqual([])
  await addCar(page)
  await expect.poll(() => uploads.length, { timeout: 15_000 }).toBeGreaterThan(0)
  expect(JSON.parse(uploads[0]!).lineageId).not.toBe(LINEAGE_B)
})

test('restore lists dated copies and confirms before replacing', async ({ page }) => {
  await lab(page, [INFO])
  await page.goto('/')
  await page.getByRole('button', { name: 'Start empty' }).click()
  await addCar(page)
  await tab(page, 'Settings')
  await page.getByRole('button', { name: 'Show backups' }).click()
  const copy = page.getByRole('button', { name: /1 Mar 2026/ })
  page.once('dialog', (d) => void d.dismiss())
  await copy.click()
  await tab(page, 'Cars')
  await expect(page.getByRole('button', { name: /Blue car/ })).toBeVisible()
  await tab(page, 'Settings')
  await page.getByRole('button', { name: 'Show backups' }).click()
  page.once('dialog', (d) => void d.accept())
  await copy.click()
  await expect(page.getByRole('status')).toContainText('Restored')
  await tab(page, 'Cars')
  await expect(page.getByRole('button', { name: /Test car/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Blue car/ })).toHaveCount(0)
})

test('an exported file imports back', async ({ page }) => {
  await lab(page)
  await page.goto('/')
  await addCar(page)
  await tab(page, 'Settings')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup file' }).click()
  const content = await readFile(await (await download).path(), 'utf8')
  await tab(page, 'Cars')
  await page.getByRole('button', { name: /Blue car/ }).click()
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Delete car' }).click()
  await expect(page.getByText('No cars yet')).toBeVisible()
  await tab(page, 'Settings')
  page.once('dialog', (d) => void d.accept())
  await importFile(page, content)
  await expect(page.getByRole('status')).toContainText('Imported')
  await tab(page, 'Cars')
  await expect(page.getByRole('button', { name: /Blue car/ })).toBeVisible()
})

test('corrupt and newer files change nothing', async ({ page }) => {
  await lab(page)
  await page.goto('/')
  await addCar(page)
  await tab(page, 'Settings')
  await importFile(page, 'not json')
  await expect(page.getByRole('status')).toContainText('not a Car Logbook backup')
  await importFile(page, JSON.stringify({ ...backup(), formatVersion: 2 }))
  await expect(page.getByRole('status')).toContainText('newer version')
  await tab(page, 'Cars')
  await expect(page.getByRole('button', { name: /Blue car/ })).toBeVisible()
})

test('currency, calendar mode and the subscribe address', async ({ page }) => {
  await lab(page)
  await page.goto('/')
  await addCar(page)
  await tab(page, 'Settings')
  await expect(page.getByLabel('Calendar address')).toHaveValue(/^http:\/\/localhost:4173\/feed\/[0-9a-f]{64}\.ics$/)
  await expect(page.getByRole('link', { name: 'Subscribe' })).toHaveAttribute('href', /^webcal:\/\/localhost:4173\/feed\//)
  await page.getByLabel('Currency').selectOption('RON')
  await page.getByLabel('Calendar reminders').selectOption('oneoff')
  await expect(page.getByLabel('Calendar address')).toHaveCount(0)
  await tab(page, 'Add')
  await expect(page.getByLabel('Cost (RON)')).toBeVisible()
})

test('Back up now sends a copy even when nothing changed', async ({ page }) => {
  const uploads = await lab(page)
  await page.goto('/')
  await addCar(page)
  await tab(page, 'Settings')
  await expect(page.getByText(/Last backup: \d/)).toBeVisible({ timeout: 15_000 })
  const before = uploads.length
  await page.getByRole('button', { name: 'Back up now' }).click()
  await expect(page.getByRole('status')).toHaveText('Backed up.')
  expect(uploads.length).toBe(before + 1)
})

test('a refused automatic backup is shown at once', async ({ page }) => {
  await page.route('**/api/backups**', (route) => route.fulfill({ status: route.request().method() === 'PUT' ? 500 : 200, json: [] }))
  await page.goto('/')
  await addCar(page)
  await tab(page, 'Due next')
  await expect(page.getByRole('alert')).toContainText('refused the backup', { timeout: 15_000 })
  await tab(page, 'Settings')
  await expect(page.getByText(/refused the backup/)).toBeVisible()
  // With every car gone there is nothing to back up, so the refusal no longer matters.
  await tab(page, 'Cars')
  await page.getByRole('button', { name: /Blue car/ }).click()
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Delete car' }).click()
  await expect(page.getByText('No cars yet')).toBeVisible()
  await tab(page, 'Settings')
  await expect(page.getByText(/refused the backup/)).toHaveCount(0)
})

test('does not list backups on reload when the phone already has data', async ({ page }) => {
  let listCalls = 0
  await page.route('**/api/backups**', (route) => {
    const req = route.request()
    if (req.method() === 'GET' && new URL(req.url()).pathname === '/api/backups') listCalls++
    return route.fulfill({ status: req.method() === 'PUT' ? 201 : 200, json: req.method() === 'PUT' ? {} : [] })
  })
  await page.goto('/')
  await addCar(page)
  await expect.poll(() => listCalls).toBe(1)
  await page.reload()
  await expect(page.getByRole('region', { name: 'Odometer' })).toBeVisible()
  expect(listCalls).toBe(1)
})
