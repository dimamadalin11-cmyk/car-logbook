import { expect, test } from '@playwright/test'

test('a part is found again by its OE number', async ({ page }) => {
  await page.goto('/')
  const tab = (name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await tab('Cars')
  await click('Add car')
  await page.getByLabel('Name').fill('Blue car')
  await click('Save car')

  await tab('Add')
  await click('Add part')
  await page.getByLabel('Part name').fill('Oil filter')
  await page.getByLabel('OE number').fill('06J 115 403 Q')
  await click('Add part') // an empty row is not saved
  await click('Save entry')
  const history = page.getByRole('list', { name: 'Service history' })
  await expect(history).toContainText('Oil filter · OE 06J 115 403 Q')

  await page.locator('summary').click()
  await click('Edit entry')
  await expect(page.getByLabel('Part name')).toHaveValue('Oil filter')
  await click('Save entry')

  await tab('Cars')
  await page.getByLabel('Search parts').fill('06j115403q')
  const found = page.getByRole('list', { name: 'Matching parts' })
  await expect(found).toContainText('06J 115 403 Q')
  await found.getByRole('button').click()
  await expect(page.getByRole('heading', { name: 'Blue car' })).toBeVisible()
  await page.getByRole('button', { name: '‹ All cars' }).click()
  await page.getByLabel('Search parts').fill('zzz')
  await expect(page.getByText('No part matches.')).toBeVisible()
})
