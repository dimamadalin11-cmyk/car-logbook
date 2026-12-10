# Quick Updates (1.2.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Done button on reminders, odometer update from the home screen, reminder presets, and four small fixes.

**Architecture:** No new data. Done reuses `EntryForm` and `RestartOffer`; the odometer form is pulled out of `DueNext.tsx` so the card prompt and the gauge share it.

**Tech Stack:** TypeScript, React 19, plain CSS, Vitest, Playwright (WebKit in Docker).

**Spec:** `docs/superpowers/specs/2026-12-10-quick-updates-design.md`

## Global Constraints

- The data format does not change. Old backups keep restoring.
- A reminder never restarts without a saved history entry.
- No new dependencies. Buttons at least 44 px. Status is written in words, not only colour.
- No push or tag without the owner's go-ahead.

## Review Focus

1. A mistyped odometer corrected the same day with a lower number: the correction wins.
2. Leaving the Done form through the tab bar: nothing changes, and the next "Add" is a blank form.
3. Car changed inside the Done form: the original reminder is not restarted.
4. Done saved with a date older than the last service: the reminder does not move back.
5. A km-based reminder saved from Done without a km: refused with a message.

New browser tests go in `tests/e2e/quick.spec.ts`. Copy `TODAY`, the fixed clock, `tab`, `due`, `item`, `addCar`, `addFixed` and `addInterval` from `tests/e2e/reminders.spec.ts`.

---

### Task 1: The four fixes

**Files:** Modify `src/app/progress.ts`, `src/app/screens/DueNext.tsx`. Test `tests/unit/progress.test.ts`, `tests/e2e/quick.spec.ts`.

- [ ] **Step 1: Failing unit tests**

```ts
test('a reminder not yet due never reads 100%', () => {
  expect(reminderProgress(interval({}), [reading(10999)], today)?.share).toBe(0.99)
})

test('a zero interval from a damaged backup is ignored', () => {
  expect(reminderProgress(interval({ km: 0 }), [reading(500)], today)).toBeNull()
  expect(reminderProgress(interval({ months: 0, km: null, lastDoneDate: '2026-04-01', lastDoneKm: null }), [], today)).toBeNull()
  expect(kmGauge([interval({ km: 0 })], [reading(500)])).toBeNull()
})
```

- [ ] **Step 2: Failing browser test**

```ts
test('an amber reminder says Soon, and a fixed date bar is named for time', async ({ page }) => {
  await addCar(page)
  await addFixed(page, 'Insurance', '2026-04-01')
  await addFixed(page, 'Inspection', '2026-09-01')
  await tab(page, 'Due next')
  await expect(item(page, 'Insurance').locator('strong')).toHaveText('Soon')
  await expect(item(page, 'Inspection').locator('strong')).toHaveText('Upcoming')
  await expect(item(page, 'Insurance').getByRole('progressbar', { name: 'Insurance, time until due' })).toBeVisible()
})
```

- [ ] **Step 3:** Run `npm test` and `npm run e2e -- tests/e2e/quick.spec.ts`. Expected: the new tests FAIL.
- [ ] **Step 4:** In `progress.ts`, clamp the not-yet-due share to `0.99`, and skip a `months` or `km` of 0 in both `reminderProgress` and `kmGauge`. In `DueNext.tsx`, show `Soon` when status is `upcoming` and the progress tone is `amber`; the bar's `aria-label` is `<title>, time until due` for fixed rules, `<title> used up` for intervals.
- [ ] **Step 5:** Run both again plus `npm run typecheck`. Expected: PASS.
- [ ] **Step 6:** Commit `fix: soon label, bar and zero-interval faults`.

### Task 2: Update km from the home screen

**Files:** Create `src/app/screens/OdometerForm.tsx`. Modify `DueNext.tsx`, `Gauge.tsx`. Test `tests/e2e/quick.spec.ts`.

**Produces:** `OdometerForm({ carId, readings, onSaved }: { carId: string; readings: Reading[]; onSaved?: () => void })`: the field `Odometer now (km)`, the last-reading line, the button `Save reading`, and the existing validation and "does not fit" confirm. The explanatory sentence about estimating stays in `DueNext.tsx`.

- [ ] **Step 1: Failing test**

```ts
test('the km can be updated under the gauge, and corrected the same day', async ({ page }) => {
  await addCar(page, '15000')
  await tab(page, 'Due next')
  const gauge = page.getByRole('region', { name: 'Odometer' })
  for (const km of ['150000', '15100']) {
    await gauge.getByRole('button', { name: 'Update km' }).click()
    await gauge.getByLabel('Odometer now (km)').fill(km)
    page.once('dialog', (d) => void d.accept())
    await gauge.getByRole('button', { name: 'Save reading' }).click()
    await expect(gauge.getByLabel('Odometer now (km)')).toHaveCount(0)
  }
  await expect(gauge).toContainText('15,100')
})
```

The car's first reading is also dated today, so it must be replaceable too: see Step 3.

- [ ] **Step 2:** Run it. Expected: FAIL, no `Update km` button.
- [ ] **Step 3:** Build `OdometerForm`. A reading typed here replaces every reading of that car dated today with `entryId === null`: add `saveTodayReading(reading: Reading)` to `src/app/db/repo.ts`, which deletes those and puts the new one inside one `change`. Readings that belong to history entries are never deleted. In `Gauge.tsx`, an `Update km` button toggles the form for the shown car and `onSaved` closes it; switching car closes it too.
- [ ] **Step 4:** Run `npm test`, `npm run typecheck`, `npm run e2e`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: update km from the home screen`.

### Task 3: Done button

**Files:** Modify `DueNext.tsx`, `EntryForm.tsx`, `App.tsx`. Test `tests/e2e/quick.spec.ts`.

**Produces:** `DueNext` prop `onDone: (reminder: Reminder) => void`. `EntryForm` optional prop `from?: Reminder`: for a new entry it presets car `from.carId`, type `from.matches ?? 'other'`, description `from.title`; when `from.rule` is an interval with `km !== null`, an empty odometer is refused with `Enter the odometer, this reminder counts km.`

- [ ] **Step 1: Failing tests**

```ts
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
  await done(page, 'Oil')
  await page.getByLabel('Car').selectOption({ label: 'Red car' })
  await page.getByRole('button', { name: 'Save entry' }).click()
  await tab(page, 'Due next')
  await expect(item(page, 'Oil')).toContainText('1 Apr 2026')
})
```

- [ ] **Step 2:** Run. Expected: FAIL, no `Done` button.
- [ ] **Step 3:** Implement. `App.tsx` holds the id of the reminder being done, cleared by `go()`, by editing an entry, and on save. On save with the same car: an interval whose `lastDoneDate <= saved.date` is saved with `restartInterval`; a fixed one goes first in the `offer` ids so `RestartOffer` asks for the date. If saving the reminder fails, put it in the offer so it can be retried. Other `matchingReminders` (excluding this one) follow in the offer. Return to the `due` tab. On a changed car, behave as a normal new entry.
- [ ] **Step 4:** Run `npm test`, `npm run typecheck`, `npm run e2e`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: done button on reminders`.

### Task 4: Reminder presets

**Files:** Modify `ReminderForm.tsx`. Test `tests/e2e/quick.spec.ts`.

- [ ] **Step 1: Failing test**

```ts
test('a preset fills the name, type and repeat', async ({ page }) => {
  await addCar(page)
  await tab(page, 'Reminders')
  await page.getByRole('button', { name: 'Add reminder' }).click()
  for (const [name, type, kind] of [['Oil change', 'oil_change', 'interval'], ['Insurance', 'insurance', 'fixed'], ['Inspection', 'inspection', 'fixed']]) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page.getByLabel('Title')).toHaveValue(name!)
    await expect(page.getByLabel('Matching entry type')).toHaveValue(type!)
    await expect(page.getByLabel('Repeats')).toHaveValue(kind!)
  }
})
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Three `type="button"` buttons in an `.actions` row under the heading, only when `reminder` is null. Each sets `title`, `matches`, `kind` and leaves the other fields.
- [ ] **Step 4:** Run `npm run typecheck`, `npm run e2e`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: reminder presets`.

### Task 5: Release (owner's go-ahead required)

- [ ] **Step 1:** Ask the owner whether to release. Stop here until they say yes.
- [ ] **Step 2:** Bump to `1.2.0` in the same files the `release: v1.1.0` commit changed (`git show --stat 79e29ef`), commit `release: v1.2.0`, and publish the same way.
- [ ] **Step 3:** Owner updates the app on Umbrel and confirms.
