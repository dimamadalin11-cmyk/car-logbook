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

test('a car, a reminder and an entry work in Romanian', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-03-15T12:00:00'))
  await chooseRomanian(page)
  await page.getByLabel('Monedă').selectOption('RON')
  const tab = (name: string) => nav(page).getByRole('button', { name, exact: true }).click()
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()

  await tab('Mașini')
  await click('Adaugă mașină')
  await page.getByLabel('Nume').fill('Dacia')
  await click('Salvează mașina')

  await tab('Mementouri')
  await click('Adaugă memento')
  await click('Schimb de ulei')
  await page.getByLabel('La fiecare (luni)').fill('12')
  await click('Salvează mementoul')
  await expect(page.getByText('La fiecare 12 luni, ultima dată 15.03.2026')).toBeVisible()

  await tab('Adaugă')
  await page.getByLabel('Cost (lei)').fill('1250,50')
  await click('Salvează înregistrarea')
  await click('Nu acum')
  const history = page.getByRole('list', { name: 'Istoric service' })
  await expect(history).toContainText('1.250,50 lei')

  await page.locator('summary').click()
  await click('Modifică')
  await expect(page.getByLabel('Cost (lei)')).toHaveValue('1250,50')
  await click('Salvează înregistrarea')
  await expect(history).toContainText('1.250,50 lei')

  await tab('Scadențe')
  await expect(page.getByRole('list', { name: 'Scadențe' })).toContainText('Programat · 15.03.2027')
  await expect(page.getByRole('progressbar', { name: 'Schimb de ulei: consumat' })).toBeVisible()
})
