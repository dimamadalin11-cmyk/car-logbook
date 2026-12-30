import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const TODAY = '2026-03-15'
const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
const due = (page: Page) => page.getByRole('list', { name: 'Due next' })
const item = (page: Page, title: string) => due(page).getByRole('listitem').filter({ has: page.getByRole('heading', { name: title, exact: true }) })

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00`))
  await page.goto('/')
})

async function addCar(page: Page, odometer = '') {
  await tab(page, 'Cars')
  await page.getByRole('button', { name: 'Add car' }).click()
  await page.getByLabel('Name').fill('Blue car')
  await page.getByLabel('Current odometer (km)').fill(odometer)
  await page.getByRole('button', { name: 'Save car' }).click()
  await expect(page.getByRole('button', { name: /Blue car/ })).toBeVisible()
}

async function addFixed(page: Page, title: string, date: string, matches = '') {
  await tab(page, 'Reminders')
  await page.getByRole('button', { name: 'Add reminder' }).click()
  await page.getByLabel('Title').fill(title)
  await page.getByLabel('Repeats').selectOption('fixed')
  await page.getByLabel('Due date').fill(date)
  await page.getByLabel('Matching entry type').selectOption(matches)
  await page.getByRole('button', { name: 'Save reminder' }).click()
  await expect(page.getByRole('button', { name: 'Add reminder' })).toBeVisible()
}

async function addInterval(page: Page, title: string, rule: { months?: string; km?: string; date: string; lastKm?: string; matches?: string }) {
  await tab(page, 'Reminders')
  await page.getByRole('button', { name: 'Add reminder' }).click()
  await page.getByLabel('Title').fill(title)
  await page.getByLabel('Repeats').selectOption('interval')
  await page.getByLabel('Every (months)').fill(rule.months ?? '')
  await page.getByLabel('Every (km)').fill(rule.km ?? '')
  await page.getByLabel('Last done on').fill(rule.date)
  await page.getByLabel('Last done at (km)').fill(rule.lastKm ?? '')
  await page.getByLabel('Matching entry type').selectOption(rule.matches ?? '')
  await page.getByRole('button', { name: 'Save reminder' }).click()
  await expect(page.getByRole('button', { name: 'Add reminder' })).toBeVisible()
}

async function addEntry(page: Page, { date = TODAY, odometer = '' }) {
  await tab(page, 'Add')
  await page.getByLabel('Type').selectOption('oil_change')
  await page.getByLabel('Date').fill(date)
  await page.getByLabel('Odometer (km)').fill(odometer)
  await page.getByRole('button', { name: 'Save entry' }).click()
}

/** The mode switch lives in Settings (not built yet), so write the preference directly. */
async function useOneOffMode(page: Page) {
  await expect(page.getByRole('heading', { name: 'Due next' })).toBeVisible()
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('car-logbook')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const transaction = open.result.transaction('kv', 'readwrite')
          const store = transaction.objectStore('kv')
          const read = store.get('prefs')
          read.onsuccess = () => store.put({ key: 'prefs', value: { ...read.result.value, calendarMode: 'oneoff' } })
          transaction.oncomplete = () => { open.result.close(); resolve() }
          transaction.onerror = () => reject(transaction.error)
        }
      }),
  )
  await page.reload()
}

test('Due next orders overdue, due now, upcoming by date, then unknown', async ({ page }) => {
  await addCar(page)
  await addInterval(page, 'Belt', { km: '10000', date: '2026-01-01', lastKm: '1000' })
  await addFixed(page, 'Later', '2026-09-01')
  await addFixed(page, 'Today', TODAY)
  await addFixed(page, 'Soon', '2026-04-01')
  await addFixed(page, 'Late', '2026-03-01')
  await tab(page, 'Due next')
  await expect(due(page).getByRole('heading')).toHaveText(['Late', 'Today', 'Soon', 'Later', 'Belt'])
  await expect(item(page, 'Late')).toContainText('Overdue')
  await expect(item(page, 'Today')).toContainText('Due now')
})

test('an estimated date says so', async ({ page }) => {
  await addCar(page, '2000')
  await addEntry(page, { date: '2026-01-14', odometer: '1000' })
  await addInterval(page, 'Oil', { km: '10000', date: '2026-01-14', lastKm: '1000' })
  await tab(page, 'Due next')
  await expect(item(page, 'Oil')).toContainText('estimated')
})

test('a km rule without enough readings asks for one, and takes it', async ({ page }) => {
  await addCar(page)
  await addInterval(page, 'Oil', { months: '12', km: '10000', date: '2026-01-01', lastKm: '1000' })
  await tab(page, 'Due next')
  await expect(item(page, 'Oil')).toContainText('add an odometer reading')
  await item(page, 'Oil').getByLabel('Odometer now (km)').fill('1500')
  await item(page, 'Oil').getByRole('button', { name: 'Save reading' }).click()
  await expect(item(page, 'Oil')).toContainText('Last reading 1,500 km')
  await tab(page, 'Cars')
  await expect(page.getByRole('button', { name: /Blue car/ })).toContainText('1,500 km')
})

test('a km rule needs the last done odometer, and an interval needs months or km', async ({ page }) => {
  await addCar(page)
  await tab(page, 'Reminders')
  await page.getByRole('button', { name: 'Add reminder' }).click()
  await page.getByLabel('Title').fill('Oil')
  await page.getByLabel('Repeats').selectOption('interval')
  await page.getByLabel('Last done on').fill('2026-01-01')
  await page.getByRole('button', { name: 'Save reminder' }).click()
  await expect(page.getByRole('alert')).toContainText('months, km')
  await page.getByLabel('Every (km)').fill('10000')
  await page.getByRole('button', { name: 'Save reminder' }).click()
  await expect(page.getByRole('alert')).toContainText('last done')
})

test('reminders can be edited and deleted', async ({ page }) => {
  await addCar(page)
  await addFixed(page, 'Insurance', '2026-04-01')
  await page.locator('summary').click()
  await page.getByRole('button', { name: 'Edit reminder' }).click()
  await page.getByLabel('Title').fill('Home insurance')
  await page.getByRole('button', { name: 'Save reminder' }).click()
  await expect(page.getByRole('list', { name: 'Reminders' })).toContainText('Home insurance')
  await page.locator('summary').click()
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Delete reminder' }).click()
  await expect(page.getByText('No reminders yet')).toBeVisible()
})

test('a matching entry offers to restart the interval', async ({ page }) => {
  await addCar(page)
  await addInterval(page, 'Oil', { months: '12', km: '10000', date: '2025-04-01', lastKm: '1000', matches: 'oil_change' })
  await addEntry(page, {})
  // The entry has no odometer, so the km rule needs it here.
  await page.getByRole('button', { name: 'Restart interval' }).click()
  await expect(page.getByRole('alert')).toContainText('odometer')
  await page.getByLabel('Odometer then (km)').fill('9000')
  await page.getByRole('button', { name: 'Restart interval' }).click()
  await expect(page.getByRole('heading', { name: 'Blue car' })).toBeVisible()
  await tab(page, 'Due next')
  await expect(item(page, 'Oil')).toContainText('15 Mar 2027')
})

test('declining the offer keeps the reminder and the entry', async ({ page }) => {
  await addCar(page)
  await addInterval(page, 'Oil', { months: '12', date: '2025-04-01', matches: 'oil_change' })
  await addEntry(page, {})
  await page.getByRole('button', { name: 'Not now' }).click()
  await expect(page.getByRole('list', { name: 'Service history' }).getByRole('listitem')).toHaveCount(1)
  await tab(page, 'Due next')
  await expect(item(page, 'Oil')).toContainText('1 Apr 2026')
})

test('a matching entry offers the next fixed date', async ({ page }) => {
  await addCar(page)
  await addFixed(page, 'Inspection', '2026-04-01', 'oil_change')
  await addEntry(page, {})
  await page.getByLabel('Next due date').fill('2027-04-01')
  await page.getByRole('button', { name: 'Set next date' }).click()
  await tab(page, 'Due next')
  await expect(item(page, 'Inspection')).toContainText('1 Apr 2027')
})

test('an entry older than the last service offers nothing', async ({ page }) => {
  await addCar(page)
  await addInterval(page, 'Oil', { months: '12', date: '2025-04-01', matches: 'oil_change' })
  await addEntry(page, { date: '2024-01-01' })
  await expect(page.getByRole('heading', { name: 'Blue car' })).toBeVisible()
})

test('in one-off mode a reminder goes to the calendar and is flagged when its date moves', async ({ page }) => {
  await useOneOffMode(page)
  await addCar(page)
  await addFixed(page, 'Insurance', '2026-04-01')
  await tab(page, 'Due next')
  const download = page.waitForEvent('download')
  await item(page, 'Insurance').getByRole('button', { name: 'Add to calendar' }).click()
  const file = await readFile(await (await download).path(), 'utf8')
  expect(file).toContain('SUMMARY:Blue car: Insurance')
  expect(file).toContain('DTSTART;VALUE=DATE:20260401')
  await expect(item(page, 'Insurance')).toContainText('Added to calendar')
  await page.reload()
  await expect(item(page, 'Insurance')).toContainText('Added to calendar')

  await tab(page, 'Reminders')
  await page.locator('summary').click()
  await page.getByRole('button', { name: 'Edit reminder' }).click()
  await page.getByLabel('Due date').fill('2026-05-01')
  await page.getByRole('button', { name: 'Save reminder' }).click()
  await tab(page, 'Due next')
  await expect(item(page, 'Insurance')).toContainText('Calendar out of date')
})

test('in feed mode there is no per-reminder calendar button', async ({ page }) => {
  await addCar(page)
  await addFixed(page, 'Insurance', '2026-04-01')
  await tab(page, 'Due next')
  await expect(item(page, 'Insurance')).toContainText('1 Apr 2026')
  await expect(page.getByRole('button', { name: 'Add to calendar' })).toHaveCount(0)
})

test('new interval reminder pre-fills last done odometer from the car', async ({ page }) => {
  await addCar(page, '42500')
  await tab(page, 'Reminders')
  await page.getByRole('button', { name: 'Add reminder' }).click()
  await page.getByRole('button', { name: 'Oil change', exact: true }).click()
  await expect(page.getByLabel('Last done at (km)')).toHaveValue('42500')
})
