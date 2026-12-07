# Dashboard Look Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the app a dark dashboard look with icons, an odometer gauge and progress bars.

**Architecture:** The gauge and bar figures are pure functions beside the app code. Icons are inline SVG in one component. Everything else is CSS and small markup changes.

**Tech Stack:** TypeScript, React 19, plain CSS, Vitest, Playwright (WebKit, `npm run e2e`).

**Spec:** `docs/superpowers/specs/2026-12-07-dashboard-look-design.md`

## Global Constraints

- Always dark: `color-scheme: dark`. Background `#0d1110`, cards `#171e1c`, accent `#6fd3bd`, amber `#f2b84b`, red `#ff7a6b`.
- No new dependencies and no downloaded art.
- Status is written in words as well as colour. Text contrast 4.5:1. Buttons at least 44 px. Tabs keep text labels.
- "estimated", "add an odometer reading" and "calendar out of date" still show.
- No change to stored data, backups, calendar or server. Works offline.
- No light theme, animations, car photos, charts or new app icon.

## Review Focus

1. Newest reading below the last-done odometer: arc and bar stay empty, "km left" never exceeds the interval.
2. Km limit already passed: arc full, reads "due now", never a negative number.
3. Several cars with long names: the switcher wraps, the page never scrolls sideways.
4. A 7-digit odometer fits inside the gauge.
5. Status colour on its own never carries meaning: the words are present.

---

### Task 1: Gauge and bar figures

**Files:** Create `src/app/progress.ts`, `tests/unit/progress.test.ts`

**Interfaces:**
- Consumes: `computeDue`, `latestReading`, `addMonths`, `diffDays`.
- Produces:
  - `reminderProgress(r: Reminder, readings: Reading[], today: ISODate): { share: number; tone: 'red' | 'amber' | 'teal' } | null`
  - `kmGauge(reminders: Reminder[], readings: Reading[]): { title: string; kmLeft: number; share: number } | null`
  - Both receive one car's readings (`kmGauge` also only that car's reminders). `share` is 0..1.

- [ ] **Step 1:** Failing tests, with `today = '2026-03-15'`:
  - fixed, due `2026-06-13` (90 days): share `0`, teal; due `2026-04-29` (45 days): `0.5`, teal; due `2026-04-14` (30 days): amber; due `2026-03-01`: share `1`, red; due today: `1`, red.
  - interval 12 months from `2025-09-15`, no km: share about `0.5`.
  - interval 12 months and 10000 km, last done `2026-03-01` at 1000, reading 9500: share `0.85`, amber (the larger of the two).
  - km-only interval with no reading: `null`.
  - reading 500 with last done at 1000: share from km is `0`; `kmGauge` gives `kmLeft` 10000, share `0`.
  - reading 12000, last done 1000, km 10000: `kmGauge` gives `kmLeft` `0`, share `1`.
  - two km reminders: `kmGauge` returns the one with the smaller `kmLeft`.
  - no km reminder, or no reading: `kmGauge` is `null`.
- [ ] **Step 2:** `npx vitest run progress`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement. Fixed share is `1 - daysUntil / 90`. Interval share is the larger of days passed over days in the interval and km driven over `km`. Overdue or due now is always `1`, red. Amber when 30 days or fewer remain or share is `0.8` or more. `kmLeft` is clamped to `0..km`.
- [ ] **Step 4:** `npx vitest run && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: gauge and progress figures`.

### Task 2: Dark theme and icons

**Files:** Create `src/app/Icon.tsx`, `tests/e2e/look.spec.ts`; modify `src/app/styles.css`, `src/app/App.tsx`, `src/app/screens/{CarHistory,Cars,Reminders}.tsx`, `index.html`, `vite.config.ts`

**Interfaces:**
- Produces: `Icon({ name }: { name: IconName })`, `IconName = EntryType | 'due' | 'car' | 'add' | 'bell' | 'gear'`; renders an `aria-hidden` `<svg data-icon={name}>` with `stroke="currentColor"`.

- [ ] **Step 1:** Failing tests in `look.spec.ts`:
  - with `page.emulateMedia({ colorScheme: 'light' })`, `body` background is `rgb(13, 17, 16)`.
  - each of the five nav buttons holds one `svg[data-icon]` and still has its text name.
  - an oil change in history and in the car's list shows `svg[data-icon="oil_change"]` and `svg[data-icon="car"]`.
- [ ] **Step 2:** `npm run e2e -- tests/e2e/look.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Replace `light-dark()` values with the dark constants. Icons on tabs, history entries, car rows and reminder cards (matching type, else `bell`). Delete buttons: no border or fill, red text. `index.html`: `theme-color` `#0d1110` and `apple-mobile-web-app-status-bar-style` `black`. Manifest `theme_color` and `background_color` `#0d1110`.
- [ ] **Step 4:** `npm run typecheck && npm run e2e`. Expected: PASS, old tests included.
- [ ] **Step 5:** Commit `feat: dark theme and icons`.

### Task 3: Due next dashboard

**Files:** Create `src/app/screens/Gauge.tsx`; modify `src/app/screens/DueNext.tsx`, `src/app/styles.css`, `tests/e2e/look.spec.ts`

**Interfaces:**
- Consumes: `reminderProgress`, `kmGauge`, `Icon`.
- Produces: `Gauge({ data }: { data: Dataset })`: a `<section aria-label="Odometer">`; nothing with no car. With two or more cars, one button per car with `aria-pressed`.

- [ ] **Step 1:** Failing tests:
  - no car: no "Odometer" region.
  - car at 7800 km, "Oil change" every 10000 km last done at 1000: region contains `7,800`, `Blue car`, `Oil change: 3,200 km left`.
  - same car without a km reminder: region has the km and no "left".
  - car with no reading: region says `No odometer reading`.
  - km limit passed: region contains `Oil change: due now`.
  - two cars with 60-character names and a 9999999 km reading: pressing the second car's button changes the region, the list still shows both cars' reminders, and `document.documentElement.scrollWidth <= window.innerWidth`.
  - an overdue fixed reminder's card holds `[role="progressbar"]` with `aria-valuenow="100"` and the word "Overdue"; a km-only reminder with no reading has no progressbar.
- [ ] **Step 2:** `npm run e2e -- tests/e2e/look.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Arc is an SVG half circle drawn with `pathLength={100}` and `strokeDasharray`; the number is HTML over it. Bar: `role="progressbar"`, `aria-label="<title> used up"`, `aria-valuenow` 0..100. Card keeps its `h2` title.
- [ ] **Step 4:** `npx vitest run && npm run typecheck && npm run e2e`. Expected: PASS.
- [ ] **Step 5:** Screenshot Due next, a car's history, the entry form and Settings at iPhone size; look at each and fix what is unreadable or clipped.
- [ ] **Step 6:** Commit `feat: dashboard on Due next`.

### Task 4: Release 1.1.0

**Files:** Modify `package.json`, `package-lock.json`, `garage-car-logbook/{umbrel-app.yml,docker-compose.yml}`

- [ ] **Step 1: STOP. Owner sees the screenshots and confirms the release.**
- [ ] **Step 2:** Set version `1.1.0`, release notes "New dark dashboard look.", run all tests and `tests/smoke.sh`.
- [ ] **Step 3:** Push tag `v1.1.0`, wait for the image build, check the image pulls without login, then fast-forward `main`.
- [ ] **Step 4 (owner):** update on Umbrel, open the app, confirm existing data is there.
