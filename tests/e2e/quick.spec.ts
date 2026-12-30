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

test('an amber reminder says Soon, and a fixed date bar is named for time', async ({ page }) => {
  await addCar(page)
  await addFixed(page, 'Insurance', '2026-04-01')
  await addFixed(page, 'Inspection', '2026-09-01')
  await tab(page, 'Due next')
  await expect(item(page, 'Insurance').locator('strong')).toHaveText('Soon')
  await expect(item(page, 'Inspection').locator('strong')).toHaveText('Upcoming')
  await expect(item(page, 'Insurance').getByRole('progressbar', { name: 'Insurance, time until due' })).toBeVisible()
})

test('the km can be updated under the gauge, and corrected the same day', async ({ page }) => {
  await addCar(page, '15000')
  await tab(page, 'Due next')
  const gauge = page.getByRole('region', { name: 'Odometer' })
  for (const km of ['150000', '15100']) {
    await gauge.getByRole('button', { name: 'Update km' }).click()
    await gauge.getByLabel('Odometer now (km)').fill(km)
    await gauge.getByRole('button', { name: 'Save reading' }).click()
    await expect(gauge.getByLabel('Odometer now (km)')).toHaveCount(0)
  }
  await expect(gauge).toContainText('15,100')
})

const done = (page: Page, title: string) => item(page, title).getByRole('button', { name: 'Done' }).click()

test('Done logs the work and restarts the interval', async ({ page }) => {
  await addCar(page)
  await addInterval(page, 'Oil', { months: '12', km: '10000', date: '2025-04-01', lastKm: '1000', matches: 'oil_change' })
  await tab(page, 'Due next')
  await done(page, 'Oil')
  await expect(page.getByLabel('Type')).toHaveValue('oil_change')
  await expect(page.getByLabel('Date')).toHaveValue(TODAY)
  await expect(page.getByLabel('Description')).toHaveValue('Oil')
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect(page.getByRole('alert')).toContainText('counts km')
  await page.getByLabel('Odometer (km)').fill('9000')
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect(item(page, 'Oil')).toContainText('15 Mar 2027')
})

test('Done on a fixed date asks for the next one', async ({ page }) => {
  await addCar(page)
  await addFixed(page, 'Insurance', '2026-04-01')
  await tab(page, 'Due next')
  await done(page, 'Insurance')
  await expect(page.getByLabel('Type')).toHaveValue('other')
  await page.getByRole('button', { name: 'Save entry' }).click()
  await page.getByLabel('Next due date').fill('2027-04-01')
  await page.getByRole('button', { name: 'Set next date' }).click()
  await expect(item(page, 'Insurance')).toContainText('1 Apr 2027')
})

test('leaving the Done form changes nothing', async ({ page }) => {
  await addCar(page)
  await addInterval(page, 'Oil', { months: '12', date: '2025-04-01' })
  await tab(page, 'Due next')
  await done(page, 'Oil')
  await tab(page, 'Add')
  await expect(page.getByLabel('Description')).toHaveValue('')
  await tab(page, 'Due next')
  await expect(item(page, 'Oil')).toContainText('1 Apr 2026')
})

test('Done with an older date does not move the reminder back', async ({ page }) => {
  await addCar(page)
  await addInterval(page, 'Oil', { months: '12', date: '2025-04-01' })
  await tab(page, 'Due next')
  await done(page, 'Oil')
  await page.getByLabel('Date').fill('2024-01-01')
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect(item(page, 'Oil')).toContainText('1 Apr 2026')
})

test('Done moved to another car leaves the reminder alone', async ({ page }) => {
  await addCar(page)
  await addInterval(page, 'Oil', { months: '12', date: '2025-04-01' })
  await tab(page, 'Cars')
  await page.getByRole('button', { name: 'Add car' }).click()
  await page.getByLabel('Name').fill('Red car')
  await page.getByRole('button', { name: 'Save car' }).click()
  await tab(page, 'Due next')
  await page.getByRole('button', { name: 'All cars', exact: true }).click()
  await done(page, 'Oil')
  await page.getByLabel('Car').selectOption({ label: 'Red car' })
  await page.getByRole('button', { name: 'Save entry' }).click()
  await tab(page, 'Due next')
  await page.getByRole('button', { name: 'All cars', exact: true }).click()
  await expect(item(page, 'Oil')).toContainText('1 Apr 2026')
})

test('a preset fills the name, type and repeat', async ({ page }) => {
  await addCar(page)
  await tab(page, 'Reminders')
  await page.getByRole('button', { name: 'Add reminder' }).click()
  for (const [name, type, kind] of [['Oil change', 'oil_change', 'interval'], ['Insurance', 'insurance', 'fixed'], ['Vignette', 'vignette', 'fixed'], ['Inspection', 'inspection', 'fixed']]) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page.getByLabel('Title')).toHaveValue(name!)
    await expect(page.getByLabel('Matching entry type')).toHaveValue(type!)
    await expect(page.getByLabel('Repeats')).toHaveValue(kind!)
  }
})

test('over http the app asks for the https address instead of failing', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'isSecureContext', { value: false }))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Open the https address' })).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
})

test('Done with no next date removes the reminder and keeps the history', async ({ page }) => {
  await addCar(page)
  await addFixed(page, 'Wipers', '2026-04-01')
  await addFixed(page, 'Insurance', '2026-05-01')
  await tab(page, 'Due next')
  await done(page, 'Wipers')
  await page.getByRole('button', { name: 'Save entry' }).click()
  await page.getByRole('button', { name: 'No next date, remove reminder' }).click()
  await expect(item(page, 'Insurance')).toBeVisible()
  await expect(item(page, 'Wipers')).toHaveCount(0)
  await tab(page, 'Cars')
  await page.getByRole('button', { name: /Blue car/ }).click()
  await expect(page.getByRole('list', { name: 'Service history' })).toContainText('Wipers')
})

test('a mistyped odometer can be corrected downwards in the car form the same day', async ({ page }) => {
  await addCar(page, '150000')
  await tab(page, 'Cars')
  await page.getByRole('button', { name: /Blue car/ }).click()
  await page.getByRole('button', { name: 'Edit car' }).click()
  await page.getByLabel('Current odometer (km)').fill('15000')
  await page.getByRole('button', { name: 'Save car' }).click()
  await page.getByRole('button', { name: 'Edit car' }).click()
  await expect(page.getByLabel('Current odometer (km)')).toHaveValue('15000')
})
