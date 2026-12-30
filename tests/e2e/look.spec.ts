import { expect, test, type Page } from '@playwright/test'

const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()

async function addCar(page: Page, name = 'Blue car', odometer = '') {
  await tab(page, 'Cars')
  await page.getByRole('button', { name: 'Add car' }).click()
  await page.getByLabel('Name').fill(name)
  await page.getByLabel('Current odometer (km)').fill(odometer)
  await page.getByRole('button', { name: 'Save car' }).click()
  await expect(page.getByRole('button', { name: new RegExp(name) })).toBeVisible()
}

test('the app is light even when the phone is dark', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
})

test('every tab has an icon and keeps its name', async ({ page }) => {
  await page.goto('/')
  for (const name of ['Due next', 'Cars', 'Add', 'Reminders', 'Settings']) {
    await expect(page.getByRole('navigation').getByRole('button', { name, exact: true }).locator('svg[data-icon]')).toHaveCount(1)
  }
})

test('cars and history entries carry icons', async ({ page }) => {
  await page.goto('/')
  await addCar(page)
  await expect(page.getByRole('button', { name: /Blue car/ }).locator('svg[data-icon="car"]')).toHaveCount(1)
  await tab(page, 'Add')
  await page.getByLabel('Type').selectOption('oil_change')
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect(page.getByRole('list', { name: 'Service history' }).locator('svg[data-icon="oil_change"]')).toHaveCount(1)
})

const region = (page: Page) => page.getByRole('region', { name: 'Odometer' })
const card = (page: Page, title: string) =>
  page.getByRole('list', { name: 'Due next' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: title, exact: true }) })

async function addReminder(page: Page, title: string, rule: { due?: string; km?: string; lastKm?: string; car?: string }) {
  await tab(page, 'Reminders')
  await page.getByRole('button', { name: 'Add reminder' }).click()
  if (rule.car) await page.getByLabel('Car').selectOption({ label: rule.car })
  await page.getByLabel('Title').fill(title)
  if (rule.due) {
    await page.getByLabel('Due date').fill(rule.due)
  } else {
    await page.getByLabel('Repeats').selectOption('interval')
    await page.getByLabel('Every (km)').fill(rule.km!)
    await page.getByLabel('Last done at (km)').fill(rule.lastKm!)
  }
  await page.getByRole('button', { name: 'Save reminder' }).click()
  await expect(page.getByRole('button', { name: 'Add reminder' })).toBeVisible()
}

test('with no car there is no odometer', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Due next' })).toBeVisible()
  await expect(region(page)).toHaveCount(0)
})

test('the gauge shows the odometer and the km left to the nearest service', async ({ page }) => {
  await page.goto('/')
  await addCar(page, 'Blue car', '7800')
  await tab(page, 'Due next')
  await expect(region(page)).toContainText('7,800')
  await expect(region(page)).not.toContainText('left')
  await addReminder(page, 'Oil change', { km: '10000', lastKm: '1000' })
  await tab(page, 'Due next')
  await expect(region(page)).toContainText('Blue car')
  await expect(region(page)).toContainText('Oil change 3,200 km left')
})

test('a passed km limit reads due now', async ({ page }) => {
  await page.goto('/')
  await addCar(page, 'Blue car', '12000')
  await addReminder(page, 'Oil change', { km: '10000', lastKm: '1000' })
  await tab(page, 'Due next')
  await expect(region(page)).toContainText('Oil change due now')
})

test('a car without a reading says so, and its km reminder has no bar', async ({ page }) => {
  await page.goto('/')
  await addCar(page)
  await addReminder(page, 'Oil change', { km: '10000', lastKm: '1000' })
  await addReminder(page, 'Insurance', { due: '2020-01-01' })
  await tab(page, 'Due next')
  await expect(region(page)).toContainText('No odometer reading')
  await expect(card(page, 'Insurance').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
  await expect(card(page, 'Insurance')).toContainText('Overdue')
  await expect(card(page, 'Oil change').getByRole('progressbar')).toHaveCount(0)
})

test('with two cars the gauge switches, long names and big numbers fit', async ({ page }) => {
  const first = `First ${'wagon '.repeat(9)}`.trim()
  const second = `Second ${'x'.repeat(53)}`
  await page.goto('/')
  await addCar(page, first, '100')
  await addCar(page, second, '9999999')
  await addReminder(page, 'Insurance', { due: '2030-01-01', car: first })
  await addReminder(page, 'Inspection', { due: '2030-02-01', car: second })
  await tab(page, 'Due next')
  const secondButton = region(page).getByRole('button', { name: second })
  const firstButton = region(page).getByRole('button', { name: first })
  await secondButton.click()
  await expect(secondButton).toHaveAttribute('aria-pressed', 'true')
  await expect(firstButton).toHaveAttribute('aria-pressed', 'false')
  await expect(region(page)).toContainText('9,999,999')
  await expect(page.getByRole('list', { name: 'Due next' }).getByRole('listitem')).toHaveCount(1)
  await expect(page.getByRole('list', { name: 'Due next' })).toContainText('Inspection')
  await page.getByRole('button', { name: 'All cars', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Due next' }).getByRole('listitem')).toHaveCount(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('a km reminder card shows remaining km even without an estimated date', async ({ page }) => {
  await page.goto('/')
  await addCar(page, 'Blue car', '7800')
  await addReminder(page, 'Oil change', { km: '10000', lastKm: '1000' })
  await tab(page, 'Due next')
  await expect(card(page, 'Oil change')).toContainText('3,200 km left (at 11,000 km)')
})

test('the gauge agrees with the card when months run out before the km', async ({ page }) => {
  await page.goto('/')
  await addCar(page, 'Blue car', '3000')
  await tab(page, 'Reminders')
  await page.getByRole('button', { name: 'Add reminder' }).click()
  await page.getByLabel('Title').fill('Oil change')
  await page.getByLabel('Repeats').selectOption('interval')
  await page.getByLabel('Every (months)').fill('6')
  await page.getByLabel('Every (km)').fill('10000')
  await page.getByLabel('Last done on').fill('2020-01-01')
  await page.getByLabel('Last done at (km)').fill('1000')
  await page.getByRole('button', { name: 'Save reminder' }).click()
  await tab(page, 'Due next')
  await expect(card(page, 'Oil change')).toContainText('Overdue')
  await expect(region(page)).toContainText('Oil change overdue')
  await expect(region(page)).not.toContainText('left')
  await expect(region(page).locator('[data-tone="red"] i')).toHaveAttribute('style', 'width: 100%;')
})

test('the km bar takes the tone of the reminder bar', async ({ page }) => {
  await page.goto('/')
  await addCar(page, 'Blue car', '9500')
  await addReminder(page, 'Oil change', { km: '10000', lastKm: '1000' })
  await tab(page, 'Due next')
  await expect(region(page).locator('[data-tone="amber"]')).toHaveCount(1)
})

test('a car keeps its chosen colour, and the app takes it', async ({ page }) => {
  await page.goto('/')
  await addCar(page, 'First', '100')
  await addCar(page, 'Second', '200')
  const band = (name: string) => page.getByRole('button', { name: new RegExp(name) })
  // Without a choice, two cars still differ.
  await expect(band('First')).not.toHaveCSS('background-color', 'rgb(28, 107, 69)')
  await band('Second').click()
  await page.getByRole('button', { name: 'Edit car' }).click()
  await page.getByRole('radio', { name: 'Green' }).check()
  await page.getByRole('button', { name: 'Save car' }).click()
  await expect(page.getByRole('button', { name: 'Delete car' })).toBeVisible() // saved
  await page.reload()
  await tab(page, 'Cars')
  await expect(band('Second')).toHaveCSS('background-color', 'rgb(28, 107, 69)')
  await tab(page, 'Due next')
  await region(page).getByRole('button', { name: 'Second' }).click()
  await tab(page, 'Settings')
  await expect(page.getByRole('heading', { name: 'Settings' })).toHaveCSS('background-color', 'rgb(28, 107, 69)')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#1c6b45')
})
