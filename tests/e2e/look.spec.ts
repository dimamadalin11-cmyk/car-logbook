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

test('the app is dark even when the phone is light', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(13, 17, 16)')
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
