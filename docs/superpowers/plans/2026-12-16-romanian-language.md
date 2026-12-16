# Romanian Language Choice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Settings choice between English and Română, with all app text in one strings file.

**Architecture:** `src/shared/strings.ts` holds both languages; the server imports it for calendar events. The app keeps the current language in a small module (`src/app/i18n.ts`) that `Logbook` sets on each render from `data.prefs`, so screens read `t.*` without passing props.

**Tech Stack:** TypeScript, React 19, Dexie, Vite, Vitest, Playwright. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-16-romanian-language-design.md`

## Global Constraints

- English stays the default and its text stays character for character as today, so existing tests pass unchanged.
- `language` is optional in settings and backups. Missing means `'en'`.
- `src/shared/*` runs directly under Node: no enums or other non-strippable syntax, imports end in `.ts`.
- Romanian uses ș ț (U+0219, U+021B), never ş ţ (U+015F, U+0163).
- "Car Logbook" is not translated. Saved user text is never translated.
- Read `t.*` at render or call time. A module-level constant built from `t` freezes the first language.
- Branch `build`. No push, tag or version bump.

## Review Focus

1. Editing a Romanian cost and saving without changes keeps the same amount (no grouping dot in the input). Task 2.
2. A cost typed as `1.250,50` is refused with the Romanian message, never read as another number. Task 2.
3. Counts 0, 1, 19, 20, 101, 120 read correctly in Romanian. Task 2.
4. The five Romanian tab labels fit an iPhone width. Task 3.
5. A backup made before this change imports and shows English. Task 1.

## Glossary (tests rely on these)

| English | Romanian |
|---|---|
| Due next / Cars / Add / Reminders / Settings | Scadențe / Mașini / Adaugă / Mementouri / Setări |
| Language | Limbă |
| Oil change / Part change / Repair | Schimb de ulei / Schimb de piese / Reparație |
| Inspection / Insurance / Other | ITP / Asigurare / Altele |
| Overdue / Due now / Upcoming / Soon / No date yet | Depășit / Scadent acum / Programat / Curând / Fără dată |
| Add to Home Screen first | Mai întâi adaugă pe ecranul principal |

Other wording is the implementer's choice.

---

### Task 1: Language setting, strings file, Romanian calendar

**Files:**
- Create: `src/shared/strings.ts`
- Modify: `src/shared/types.ts`, `src/shared/backup.ts`, `src/shared/ics.ts`
- Test: `tests/unit/strings.test.ts` (new), `tests/unit/backup.test.ts`, `tests/unit/ics.test.ts`

**Interfaces — Produces:**
- `types.ts`: `type Language = 'en' | 'ro'`; `Prefs.language?: Language`
- `strings.ts`: `const APP_NAME = 'Car Logbook'`; `type Strings = typeof en` (declare `en` without `as const`, or `ro` would have to repeat the English words); `const ro: Strings`; `const STRINGS: Record<Language, Strings>`; `languageOf(prefs: { language?: Language }): Language`; `phoneLanguage(tag: string): Language`; `roCount(n: number, one: string, many: string): string`
- `en.calendar`: `{ estimated, estimatedNote, carFallback }`; later tasks add sections beside it.

- [ ] **Step 1: Write the failing tests**

```ts
// strings.test.ts
test('phone language', () => {
  expect(phoneLanguage('ro-RO')).toBe('ro')
  expect(phoneLanguage('ro-MD')).toBe('ro')
  expect(phoneLanguage('en-GB')).toBe('en')
})
test('a missing language means English', () => expect(languageOf({})).toBe('en'))
test.each([[0, '0 luni'], [1, '1 lună'], [19, '19 luni'], [20, '20 de luni'], [101, '101 luni'], [120, '120 de luni']])('count %i', (n, out) =>
  expect(roCount(n, 'lună', 'luni')).toBe(out))
test('no cedilla letters', () => expect(readFileSync('src/shared/strings.ts', 'utf8')).not.toMatch(/[ŞşŢţ]/))

// backup.test.ts: the existing fixture has no language, which covers old backups
test('accepts Romanian and refuses other languages', () => {
  expect(broken((b) => (b.data.prefs.language = 'ro')).ok).toBe(true)
  expect(broken((b) => (b.data.prefs.language = 'fr')).ok).toBe(false)
})

// ics.test.ts
test('events follow the chosen language', () => {
  const prefs = { currency: 'RON', calendarMode: 'feed' as const, feedToken: 't', language: 'ro' as const }
  const readings = [
    { id: 'a', carId: 'c1', date: '2026-10-01', km: 50000, entryId: null },
    { id: 'b', carId: 'c1', date: '2026-11-10', km: 52000, entryId: null },
  ]
  const oil: Reminder = { id: 'r2', carId: 'c1', title: 'Ulei', matches: null, rule: { kind: 'interval', months: null, km: 10000, lastDoneDate: '2026-06-01', lastDoneKm: 50000 }, exportedDue: null }
  expect(calendarEvents(data([oil], { prefs, readings }), today)).toMatchObject([{ summary: 'Blue car: Ulei (estimat)', description: 'Dată estimată din ultimele citiri ale kilometrajului.' }])
})
```

- [ ] **Step 2:** `npx vitest run tests/unit/strings.test.ts tests/unit/backup.test.ts tests/unit/ics.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** `roCount` uses `Intl.PluralRules('ro')`: `one` → `1 ${one}`, `few` → `${n} ${many}`, `other` → `${n} de ${many}`. In `backup.ts` the `prefs` shape gets `language: (v) => v === undefined || v === 'en' || v === 'ro'`. `calendarEvents` reads `STRINGS[languageOf(data.prefs)].calendar`; `buildCalendar` keeps its signature and uses `APP_NAME` for `X-WR-CALNAME`.
- [ ] **Step 4:** `npm test && npm run typecheck`. Expected: all pass.
- [ ] **Step 5:** Commit `feat: language setting and Romanian calendar events`.

### Task 2: Formats and the current language

**Files:**
- Create: `src/app/i18n.ts`, `tests/unit/format.test.ts`
- Modify: `src/app/format.ts`, `src/app/screens/EntryForm.tsx`, `src/app/screens/Gauge.tsx`

**Interfaces:**
- Consumes: `STRINGS`, `Language`.
- Produces: `i18n.ts` exports `let lang: Language`, `let t: Strings`, `applyLanguage(next: Language): void` (also sets `document.documentElement.lang` when `document` exists). `format.ts` adds `formatNumber(n: number): string`, `formatCostInput(minor: number): string`, `currencyName(code: string): string`; existing formatters keep their signatures and follow `lang`.

- [ ] **Step 1: Write the failing tests**

```ts
beforeEach(() => applyLanguage('ro'))
afterAll(() => applyLanguage('en'))
test('Romanian formats', () => {
  expect(formatDate('2026-12-16')).toBe('16.12.2026')
  expect(formatDateTime(new Date(2026, 11, 16, 14, 30).toISOString())).toBe('16.12.2026, 14:30')
  expect(formatKm(12345)).toBe('12.345 km')
  expect(formatKm(1234)).toBe('1.234 km')
  expect(formatMoney(125050, 'RON')).toBe('1.250,50 lei')
  expect(formatMoney(25050, 'EUR')).toBe('250,50 EUR')
  expect(formatMoney(25050, 'XX')).toBe('250,50 XX')
  expect(currencyName('RON')).toBe('lei')
})
test('a cost survives editing', () => {
  expect(formatCostInput(125050)).toBe('1250,50')
  expect(parseCost(formatCostInput(125050))).toBe(125050)
  expect(parseCost('1.250,50')).toBe('invalid')
  expect(parseCost('1.250')).toBe('invalid')
})
test('English is unchanged', () => {
  applyLanguage('en')
  expect(formatDate('2026-12-16')).toBe('16 Dec 2026')
  expect(formatKm(12345)).toBe('12,345 km')
  expect(formatMoney(25050, 'RON')).toBe('RON 250.50')
  expect(formatCostInput(125050)).toBe('1250.50')
})
```

- [ ] **Step 2:** `npx vitest run tests/unit/format.test.ts`. Expected: FAIL, `../../src/app/i18n.ts` not found.
- [ ] **Step 3: Implement.** Locale `ro-RO` or `en-GB`. Romanian dates use 2-digit day and month. The standard formatter prints "RON", so Romanian RON is the number with two decimals plus ` lei`. `currencyName` returns `lei` only for RON in Romanian. `EntryForm` fills the cost with `formatCostInput` and labels it `Cost (${currencyName(...)})`; `Gauge` uses `formatNumber`.
- [ ] **Step 4:** `npm test && npm run typecheck`. Expected: all pass.
- [ ] **Step 5:** Commit `feat: Romanian dates, distances and money`.

### Task 3: Language switch and the app shell text

**Files:**
- Modify: `src/shared/strings.ts`, `src/app/App.tsx`, `src/app/screens/{Settings,FirstRun,NeedsHttps,RestoreOffer}.tsx`
- Test: `tests/e2e/language.spec.ts` (new)

**Interfaces:**
- Consumes: `applyLanguage`, `t`, `languageOf`, `phoneLanguage`, `roCount`.
- Produces: `t.tabs` with keys `due | cars | add | reminders | settings` (the `Tab` type becomes `keyof Strings['tabs']`), `t.app`, `t.settings`, `t.firstRun`, `t.needsHttps`, `t.restore`.

- [ ] **Step 1: Write the failing test**

```ts
const nav = (page: Page) => page.getByRole('navigation')

test('switching to Romanian applies at once and stays', async ({ page }) => {
  await page.goto('/')
  await nav(page).getByRole('button', { name: 'Settings' }).click()
  await page.getByLabel('Language').selectOption('ro')
  await expect(page.getByRole('heading', { name: 'Setări' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ro')
  await page.reload()
  for (const name of ['Scadențe', 'Mașini', 'Adaugă', 'Mementouri', 'Setări']) {
    const button = nav(page).getByRole('button', { name, exact: true })
    await expect(button).toBeVisible()
  }
  // A wrapped label makes its button's text taller than the others.
  const heights = await nav(page).getByRole('button').evaluateAll((buttons) => buttons.map((b) => {
    const range = document.createRange()
    range.selectNodeContents(b.lastChild!)
    return range.getClientRects().length
  }))
  expect(heights).toEqual([1, 1, 1, 1, 1])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test.describe('a Romanian phone before setup', () => {
  test.use({ locale: 'ro-RO', baseURL: 'http://localhost:4174' })
  test('shows the first-run screen in Romanian', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Mai întâi adaugă pe ecranul principal' })).toBeVisible()
  })
})
```

- [ ] **Step 2:** `npm run e2e -- tests/e2e/language.spec.ts`. Expected: FAIL, no "Language" label.
- [ ] **Step 3: Implement.**
  - `App`: before returning `NeedsHttps` or `FirstRun`, `applyLanguage(phoneLanguage(navigator.language))`. `Logbook` calls `applyLanguage(data ? languageOf(data.prefs) : phoneLanguage(navigator.language))` at the top of each render.
  - `Settings`: a `Field` at the top labelled `t.settings.language`, options `en` "English" and `ro` "Română" (not translated); saving it also clears the status message. `RESULTS` moves into `t.settings`.
  - Move every visible text, `aria-label` and `window.confirm` question of these files into `strings.ts`, English and Romanian. Text with values becomes a function; counts (cars, entries, reminders in the backup list) use `roCount` in Romanian.
- [ ] **Step 4:** `npm test && npm run typecheck && npm run e2e`. Expected: all pass.
- [ ] **Step 5:** Commit `feat: choose Romanian in Settings`.

### Task 4: Logbook screen text

**Files:**
- Modify: `src/shared/strings.ts`, `src/app/format.ts` (remove `ENTRY_TYPES`), `src/app/screens/{DueNext,Gauge,OdometerForm,Cars,CarHistory,EntryForm,RestartOffer,Reminders,ReminderForm}.tsx`
- Test: `tests/e2e/language.spec.ts`

**Interfaces:**
- Consumes: `t`, `roCount`.
- Produces: `t.entryTypes: Record<EntryType, string>`, `t.presets`, and one section per screen.

- [ ] **Step 1: Write the failing test**

```ts
test('a car, a reminder and an entry work in Romanian', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-03-15T12:00:00'))
  // Switch to Română as in the first test, then drive the screens by their Romanian names.
  // Assert: a new reminder from the "Schimb de ulei" suggestion (every 12 months)
  //   shows "La fiecare 12 luni, ultima dată 15.03.2026" in Mementouri;
  // an entry with cost "1250,50" and currency RON shows "1.250,50 lei" in the car history;
  // opening it for editing shows "1250,50" in the field labelled "Cost (lei)".
})
```

Write the body with the Romanian names chosen for each field; the three asserted strings are fixed.

- [ ] **Step 2:** `npm run e2e -- tests/e2e/language.spec.ts`. Expected: the new test FAILS.
- [ ] **Step 3: Implement.** Move all text of the listed screens into `strings.ts`, including the progress bar labels, gauge text, reminder suggestions (title taken from `t` at render, so a new reminder is saved in the current language) and reminder descriptions (months through `roCount`).
- [ ] **Step 4: Check nothing is left.** `grep -rnE ">[^<>{}]*[A-Za-z]{2,}[^<>{}]*<|setError\('|confirm\(\`|aria-label=\"|label=\"" src/app --include='*.tsx'` and read each hit. Expected: only "English", "Română", "Car Logbook" and units.
- [ ] **Step 5:** `npm test && npm run typecheck && npm run e2e`. Expected: all pass.
- [ ] **Step 6:** Commit `feat: Romanian logbook screens`.
- [ ] **Step 7:** Take Romanian screenshots of each screen at iPhone size into the scratchpad and show the owner, with `strings.ts`, to correct the wording before any release.
