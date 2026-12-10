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
