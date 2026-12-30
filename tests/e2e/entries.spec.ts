import { expect, test, type Page } from '@playwright/test'

const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
const history = (page: Page) => page.getByRole('list', { name: 'Service history' })

async function addCar(page: Page, odometer = '1000') {
  await page.goto('/')
  await tab(page, 'Cars')
  await page.getByRole('button', { name: 'Add car' }).click()
  await page.getByLabel('Name').fill('Blue car')
  await page.getByLabel('Current odometer (km)').fill(odometer)
  await page.getByRole('button', { name: 'Save car' }).click()
  await expect(page.getByRole('button', { name: /Blue car/ })).toBeVisible()
}

async function fillEntry(page: Page, { cost = '', odometer = '', description = 'Oil and filter' }) {
  await tab(page, 'Add')
  await page.getByLabel('Type').selectOption('oil_change')
  await page.getByLabel('Description').fill(description)
  await page.getByLabel('Odometer (km)').fill(odometer)
  await page.getByLabel(/^Cost/).fill(cost)
  await page.getByRole('button', { name: 'Save entry' }).click()
}

test('in a browser tab only the install instructions show', async ({ page }) => {
  await page.goto('http://localhost:4174/')
  await expect(page.getByRole('heading', { name: 'Add to Home Screen first' })).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
})

test('with no car, adding an entry points to adding a car', async ({ page }) => {
  await page.goto('/')
  await tab(page, 'Add')
  await expect(page.getByRole('button', { name: 'Add car' })).toBeVisible()
})

test('an oil change with a decimal comma shows in history and totals, and survives reload', async ({ page }) => {
  await addCar(page)
  await fillEntry(page, { cost: '250,50', odometer: '1200' })
  await expect(history(page)).toContainText('Oil and filter')
  await expect(history(page)).toContainText('250.50')
  await expect(page.locator('.year')).toContainText('250.50')
  await page.reload()
  await tab(page, 'Cars')
  await expect(page.getByRole('button', { name: /Blue car/ })).toContainText('1,200 km')
  await page.getByRole('button', { name: /Blue car/ }).click()
  await expect(history(page)).toContainText('Oil and filter')
})

test('an unreadable cost is refused and nothing is saved', async ({ page }) => {
  await addCar(page)
  await fillEntry(page, { cost: 'abc' })
  await expect(page.getByRole('alert')).toContainText('cost')
  await tab(page, 'Cars')
  await page.getByRole('button', { name: /Blue car/ }).click()
  await expect(page.getByText('No service entries yet')).toBeVisible()
})

test('a lower odometer asks before saving', async ({ page }) => {
  await addCar(page, '5000')
  await page.getByRole('button', { name: /Blue car/ }).click()
  // An older reading above today's value makes the new one run backwards.
  await tab(page, 'Add')
  await page.getByLabel('Date').fill('2099-01-01')
  await page.getByLabel('Odometer (km)').fill('100')
  const asked: string[] = []
  page.once('dialog', (d) => { asked.push(d.message()); void d.dismiss() })
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect.poll(() => asked.length).toBe(1)
  await expect(page.getByRole('button', { name: 'Save entry' })).toBeVisible()
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect(history(page).getByRole('listitem')).toHaveCount(1)
})

test('entries can be edited and deleted', async ({ page }) => {
  await addCar(page)
  await fillEntry(page, { description: 'First text' })
  await page.locator('summary').click()
  await page.getByRole('button', { name: 'Edit entry' }).click()
  await page.getByLabel('Description').fill('Changed text')
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect(history(page)).toContainText('Changed text')
  await page.locator('summary').click()
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Delete entry' }).click()
  await expect(page.getByText('No service entries yet')).toBeVisible()
})

test('deleting a car asks first', async ({ page }) => {
  await addCar(page)
  await page.getByRole('button', { name: /Blue car/ }).click()
  page.once('dialog', (d) => void d.dismiss())
  await page.getByRole('button', { name: 'Delete car' }).click()
  await expect(page.getByRole('heading', { name: 'Blue car' })).toBeVisible()
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Delete car' }).click()
  await expect(page.getByText('No cars yet')).toBeVisible()
})

test('history filters by type, searches text, and totals spend across years', async ({ page }) => {
  await addCar(page)
  await tab(page, 'Add')
  await page.getByLabel('Type').selectOption('oil_change')
  await page.getByLabel('Date').fill('2025-05-01')
  await page.getByLabel('Description').fill('Annual oil')
  await page.getByLabel('Workshop').fill('Nord Garage')
  await page.getByLabel(/^Cost/).fill('100')
  await page.getByRole('button', { name: 'Save entry' }).click()

  await tab(page, 'Add')
  await page.getByLabel('Type').selectOption('repair')
  await page.getByLabel('Date').fill('2026-06-01')
  await page.getByLabel('Description').fill('Brake caliper')
  await page.getByLabel(/^Cost/).fill('250,50')
  await page.getByRole('button', { name: 'Save entry' }).click()

  await expect(page.locator('.total-bar')).toContainText('350.50')
  await page.getByRole('button', { name: 'Repair', exact: true }).click()
  await expect(history(page).getByRole('listitem')).toHaveCount(1)
  await expect(page.locator('.total-bar')).toContainText('250.50')
  await page.getByRole('button', { name: 'All', exact: true }).click()
  await page.getByLabel('Search history').fill('nord')
  await expect(history(page).getByRole('listitem')).toHaveCount(1)
  await expect(history(page)).toContainText('Annual oil')
})

test('entry form shows last odometer hint and Cancel leaves history unchanged', async ({ page }) => {
  await addCar(page, '12345')
  await tab(page, 'Add')
  await expect(page.getByText(/Last reading: 12,345 km/)).toBeVisible()
  await page.getByLabel('Description').fill('Should not save')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await tab(page, 'Cars')
  await page.getByRole('button', { name: /Blue car/ }).click()
  await expect(page.getByText('No service entries yet')).toBeVisible()
})
