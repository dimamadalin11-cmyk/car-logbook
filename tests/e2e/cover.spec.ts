import { expect, test, type Page } from '@playwright/test'

const TODAY = '2026-03-15'
const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
const history = (page: Page) => page.getByRole('list', { name: 'Service history' })
const reminders = (page: Page) => page.getByRole('list', { name: 'Reminders' })
const save = (page: Page) => page.getByRole('button', { name: 'Save entry' }).click()

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00`))
  await page.goto('/')
  await tab(page, 'Cars')
  await page.getByRole('button', { name: 'Add car' }).click()
  await page.getByLabel('Name').fill('Blue car')
  await page.getByRole('button', { name: 'Save car' }).click()
  await expect(page.getByRole('button', { name: /Blue car/ })).toBeVisible()
})

async function addReminder(page: Page, preset: string, date: string) {
  await tab(page, 'Reminders')
  await page.getByRole('button', { name: 'Add reminder' }).click()
  await page.getByRole('button', { name: preset, exact: true }).click()
  await page.getByLabel('Due date').fill(date)
  await page.getByRole('button', { name: 'Save reminder' }).click()
  await expect(reminders(page)).toContainText(preset)
}

async function newEntry(page: Page, type: string, validUntil = '') {
  await tab(page, 'Add')
  await page.getByLabel('Type').selectOption(type)
  await page.getByLabel('Valid until').fill(validUntil)
}

for (const type of ['insurance', 'vignette']) {
  test(`${type} asks for an end date, not for a workshop or parts`, async ({ page }) => {
    await tab(page, 'Add')
    await expect(page.getByLabel('Workshop')).toBeVisible()
    await expect(page.getByLabel('Valid until')).toHaveCount(0)
    await page.getByLabel('Type').selectOption(type)
    await expect(page.getByLabel('Valid until')).toBeVisible()
    await expect(page.getByLabel('Workshop')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Add part' })).toHaveCount(0)
  })
}

test('the end date moves a matching reminder once confirmed, and stays on the entry', async ({ page }) => {
  await addReminder(page, 'Insurance', '2026-04-01')
  await newEntry(page, 'insurance', '2027-04-01')
  await save(page)
  await expect(page.getByLabel('Next due date')).toHaveValue('2027-04-01')
  await page.getByRole('button', { name: 'Set next date' }).click()
  await expect(history(page)).toContainText('Valid until 1 Apr 2027')
  await page.locator('summary').click()
  await page.getByRole('button', { name: 'Edit entry' }).click()
  await expect(page.getByLabel('Valid until')).toHaveValue('2027-04-01')
  await tab(page, 'Reminders')
  await expect(reminders(page)).toContainText('On 1 Apr 2027')
})

test('Done on a vignette reminder uses the end date', async ({ page }) => {
  await addReminder(page, 'Vignette', '2026-04-01')
  await tab(page, 'Due next')
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByLabel('Type')).toHaveValue('vignette')
  await page.getByLabel('Valid until').fill('2027-03-31')
  await save(page)
  await page.getByRole('button', { name: 'Set next date' }).click()
  await expect(page.getByRole('list', { name: 'Due next' })).toContainText('31 Mar 2027')
})

test('an older policy does not suggest moving the reminder back', async ({ page }) => {
  await addReminder(page, 'Insurance', '2026-04-01')
  await newEntry(page, 'insurance', '2026-03-20')
  await save(page)
  await expect(page.getByLabel('Next due date')).toHaveValue('')
})

test('with no matching reminder one is offered', async ({ page }) => {
  await newEntry(page, 'vignette', '2027-03-14')
  await save(page)
  await expect(page.getByLabel('Due date')).toHaveValue('2027-03-14')
  await page.getByRole('button', { name: 'Add reminder' }).click()
  await expect(history(page)).toContainText('Valid until 14 Mar 2027')
  await tab(page, 'Reminders')
  await expect(reminders(page)).toContainText('Vignette')
  await expect(reminders(page)).toContainText('On 14 Mar 2027')
})

test('Not now adds no reminder, and an expired or missing end date offers none', async ({ page }) => {
  await newEntry(page, 'vignette', '2027-03-14')
  await save(page)
  await page.getByRole('button', { name: 'Not now' }).click()
  await expect(history(page).getByRole('listitem')).toHaveCount(1)
  await newEntry(page, 'vignette')
  await save(page)
  await expect(history(page).getByRole('listitem')).toHaveCount(2)
  await newEntry(page, 'vignette', '2025-03-14')
  await page.getByLabel('Date').fill('2024-03-15')
  await save(page)
  await expect(history(page).getByRole('listitem')).toHaveCount(3)
  await tab(page, 'Reminders')
  await expect(page.getByText('No reminders yet.')).toBeVisible()
})

test('an end date before the entry date is refused', async ({ page }) => {
  await newEntry(page, 'insurance', '2026-03-14')
  await save(page)
  await expect(page.getByRole('alert')).toContainText('before')
})

test('a workshop and parts already typed stay visible and are kept', async ({ page }) => {
  await tab(page, 'Add')
  await page.getByLabel('Workshop').fill('City garage')
  await page.getByRole('button', { name: 'Add part' }).click()
  await page.getByLabel('Part name').fill('Sticker')
  await page.getByLabel('Type').selectOption('insurance')
  await expect(page.getByLabel('Part name')).toHaveValue('Sticker')
  // Clearing the box must not make it disappear while typing.
  await page.getByLabel('Workshop').fill('')
  await page.getByLabel('Workshop').fill('Other garage')
  await save(page)
  await page.locator('summary').click()
  await page.getByRole('button', { name: 'Edit entry' }).click()
  await expect(page.getByLabel('Workshop')).toHaveValue('Other garage')
  await expect(page.getByLabel('Part name')).toHaveValue('Sticker')
})

test('quick duration chips fill Valid until from the entry date', async ({ page }) => {
  await tab(page, 'Add')
  await page.getByLabel('Type').selectOption('insurance')
  await page.getByRole('button', { name: '+6 months' }).click()
  await expect(page.getByLabel('Valid until')).toHaveValue('2026-09-15')
  await page.getByRole('button', { name: '+1 year' }).click()
  await expect(page.getByLabel('Valid until')).toHaveValue('2027-03-15')
})
