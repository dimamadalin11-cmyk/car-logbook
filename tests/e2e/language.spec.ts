import { expect, test, type Page } from '@playwright/test'

const nav = (page: Page) => page.getByRole('navigation')

async function chooseRomanian(page: Page) {
  await page.goto('/')
  await nav(page).getByRole('button', { name: 'Settings' }).click()
  await page.getByLabel('Language').selectOption('ro')
  await expect(page.getByRole('heading', { name: 'Setări' })).toBeVisible()
}

test('switching to Romanian applies at once and stays', async ({ page }) => {
  await chooseRomanian(page)
  await expect(page.locator('html')).toHaveAttribute('lang', 'ro')
  await page.reload()
  for (const name of ['Scadențe', 'Mașini', 'Adaugă', 'Mementouri', 'Setări']) {
    await expect(nav(page).getByRole('button', { name, exact: true })).toBeVisible()
  }
  // A wrapped label has more than one line box.
  const lines = await nav(page).getByRole('button').evaluateAll((buttons) => buttons.map((b) => {
    const range = document.createRange()
    range.selectNodeContents(b.lastChild!)
    return range.getClientRects().length
  }))
  expect(lines).toEqual([1, 1, 1, 1, 1])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test.describe('a Romanian phone before setup', () => {
  test.use({ locale: 'ro-RO', baseURL: 'http://localhost:4174' })
  test('shows the first-run screen in Romanian', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Mai întâi adaugă pe ecranul principal' })).toBeVisible()
  })
})
