# Car Logbook Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An offline iPhone web app that logs car service, puts reminders in the iPhone calendar and backs up to an Umbrel home lab.

**Architecture:** One npm package with three parts: `src/shared` (pure rules: dates, due, mileage, calendar, backup format), `src/app` (React PWA, IndexedDB) and `src/server` (Node HTTP service: static app, backup files, calendar feed). App and server import the same shared rules.

**Tech Stack:** TypeScript, React 19, Vite 8, vite-plugin-pwa 2, Dexie 4, Vitest 5, Playwright (WebKit), Node 26 (`node:26-alpine`, same major as local, runs `.ts` directly), GitHub Actions, GHCR.

**Spec:** `docs/superpowers/specs/2026-12-04-car-logbook-design.md`

## Global Constraints

- UI language English; distances in km; one currency chosen in settings.
- All writes are local first; every feature except backup, restore-from-lab and the feed works offline.
- The phone uses only the `https://<machine>.<tailnet>.ts.net:8443` address. No login. Tailscale Funnel stays off.
- Nothing is pushed or published before the owner confirms it. `docs/` is committed, and commits use the owner's GitHub noreply email.
- No personal data (names, plates, tailnet name) in the repository or image; test data is invented.
- Calendar dates are `YYYY-MM-DD` strings; date arithmetic uses UTC; "today" is passed in as a parameter.
- Server imports use `.ts` extensions; `tsconfig` sets `erasableSyntaxOnly`, `allowImportingTsExtensions` and `verbatimModuleSyntax` (type imports must say `import type`).
- Server runtime has no npm dependencies.

## Review Focus

1. Cost typed with a decimal comma (`250,50`) is stored as 25050 minor units; unreadable text is refused, never saved as 0. (Task 6)
2. Interval starting at a month end (31 January + 1 month) lands on the last day of February. (Task 3)
3. Odometer typo (lower than an earlier-dated reading) asks for confirmation and never produces a negative estimate. (Tasks 4, 9)
4. Titles with Romanian letters, commas, semicolons or line breaks give a valid calendar. (Task 5)
5. A corrupt or newer-version backup file is refused and local data stays unchanged. (Tasks 7, 11)

## File Structure

```
src/shared/  types.ts dates.ts due.ts mileage.ts money.ts ics.ts backup.ts
src/app/     main.tsx App.tsx db/{db,repo}.ts backup/client.ts screens/*.tsx
src/server/  main.ts http.ts store.ts retention.ts
tests/       unit/*.test.ts e2e/*.spec.ts
Dockerfile  .github/workflows/image.yml
umbrel-app-store.yml  garage-car-logbook/{umbrel-app.yml,docker-compose.yml,data/.gitkeep}
docs/checks.md  docs/iphone-checklist.md
```

---

### Task 1: Skeleton app and probe server

**Files:** Create `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `src/app/{main,App}.tsx`, `src/server/{main,http}.ts`, `tests/unit/http.test.ts`

**Interfaces:**
- Produces: `createServer(opts: {staticDir: string; dataDir: string; now?: () => Date}): http.Server`; env `PORT` (8484), `DATA_DIR` (`/data`), `STATIC_DIR` (`dist`). Scripts `dev`, `build`, `start`, `test` (`vitest run`), `typecheck` (`tsc --noEmit`), `e2e`.

- [ ] **Step 1:** `git init`; set repo-local `user.email` to the GitHub noreply address (`gh api user` gives id and login: `<id>+<login>@users.noreply.github.com`). `.gitignore`: `node_modules`, `dist`, `/data/`.
- [ ] **Step 2:** Write failing tests: `GET /health` → 200 `{"ok":true}`; `GET /` → the built `index.html`; `GET /../package.json` and its `%2e%2e` form → not the file; `GET /probe/feed.ics` and `/probe/one-off.ics` → 200, `content-type` starting `text/calendar`, containing `BEGIN:VALARM`; `one-off.ics` has `content-disposition: attachment`.
- [ ] **Step 3:** Run `npm test`. Expected: FAIL.
- [ ] **Step 4:** Implement with `node:http`. Probe events are hardcoded, dated 2 days after `now()`, alarm `-P1D`.
- [ ] **Step 5:** Add a temporary probe block in `App.tsx`: a text field saved to IndexedDB, a link to `/probe/one-off.ics`, a button that downloads the same event as a locally built file, and the full `https://<host>:8443/probe/feed.ics` address as copyable text (from `location.origin`) with the steps: iPhone Settings → Calendar accounts → Add Account → Other → Add Subscribed Calendar. Also a `webcal://` link as a second path.
- [ ] **Step 6:** `npm test && npm run typecheck && npm run build`. Expected: all pass.
- [ ] **Step 7:** `npx playwright install webkit` and run one blank-page test. If WebKit cannot launch on this Arch-based machine, make `npm run e2e` run in `mcr.microsoft.com/playwright:v1.65.2-noble` and re-run the test. Expected: PASS.
- [ ] **Step 8:** Commit `chore: scaffold app and probe server`.

### Task 2: Install on Umbrel and run the five early checks

**Files:** Create `Dockerfile`, `.dockerignore`, `.github/workflows/image.yml`, `umbrel-app-store.yml`, `garage-car-logbook/*`, `docs/checks.md`

**Interfaces:**
- Produces: image `ghcr.io/<login>/car-logbook:<version>` (linux/amd64 and arm64), built on tag `v*`. Store id `garage`, app id `garage-car-logbook`, port 8484, volume `${APP_DATA_DIR}/data:/data`, user `1000:1000`.

- [ ] **Step 1:** Check the current manifest and compose format against Umbrel's community app store template, then write the files. `app_proxy` gets `APP_HOST: garage-car-logbook_server_1`, `APP_PORT: 8484`, `PROXY_AUTH_ADD: "false"` (the calendar cannot pass an Umbrel login). The manifest carries no personal name.
- [ ] **Step 2:** `docker build -t car-logbook . && docker run --rm -d --name clb -p 8484:8484 car-logbook`, then `curl -f localhost:8484/health`. Expected: `{"ok":true}`. Then `docker stop clb`. Commit.
- [ ] **Step 3: STOP. Owner confirms** repository name and public visibility. Then create the repo, push, tag `v0.1.0`, and have the GHCR package set to public.
- [ ] **Step 4 (owner):** add the store URL in Umbrel, install the app, enable MagicDNS and HTTPS certificates in Tailscale, run in the Tailscale app terminal: `tailscale serve --bg --https=8443 http://localhost:8484`. If localhost is unreachable from there, use the Umbrel LAN IP as target and record it.
- [ ] **Step 5 (owner, guided):** run checks 1–5 from the spec. For check 3, try the pasted `https` address first and the `webcal` link second; record which worked, where the subscription is stored, and whether alerts survive. For check 1: put a marker file in the app's data folder, reboot, then release `v0.1.1` and update; the marker must remain. After the reboot, the `ts.net` address must still respond.
- [ ] **Step 6:** Record pass/fail and exact steps in `docs/checks.md` (no tailnet name). **If check 1 or 2 fails, stop and revisit the design.** If 3 fails, default calendar mode is `oneoff`. If 4 fails with both files, stop and revisit; if only the local file fails, use the server-served method. If 5 shows data does carry over, keep the first-run rule anyway.
- [ ] **Step 7:** Commit `feat: Umbrel packaging and platform checks`.

### Task 3: Types, dates and due rules

**Files:** Create `src/shared/{types,dates,due,mileage}.ts`, `tests/unit/{dates,due}.test.ts`

**Interfaces:**
- Produces:

```ts
type ISODate = string
type EntryType = 'oil_change'|'part_change'|'repair'|'inspection'|'insurance'|'other'
interface Car { id: string; name: string; plate: string; make: string; model: string; year: number|null }
interface Reading { id: string; carId: string; date: ISODate; km: number; entryId: string|null }
interface ServiceEntry { id: string; carId: string; date: ISODate; odometerKm: number|null; type: EntryType; description: string; parts: string; costMinor: number|null; workshop: string; note: string }
type Rule = { kind: 'fixed'; dueDate: ISODate }
          | { kind: 'interval'; months: number|null; km: number|null; lastDoneDate: ISODate; lastDoneKm: number|null }
interface Reminder { id: string; carId: string; title: string; matches: EntryType|null; rule: Rule; exportedDue: ISODate|null }
interface Prefs { currency: string; calendarMode: 'feed'|'oneoff'; feedToken: string }
interface Dataset { cars: Car[]; entries: ServiceEntry[]; reminders: Reminder[]; readings: Reading[]; prefs: Prefs }
interface DueResult { dueDate: ISODate|null; estimated: boolean; status: 'overdue'|'due_now'|'upcoming'|'unknown'; needsOdometer: boolean }

addDays(d: ISODate, n: number): ISODate
addMonths(d: ISODate, n: number): ISODate
diffDays(from: ISODate, to: ISODate): number
computeDue(r: Reminder, readings: Reading[], today: ISODate): DueResult   // readings of that car
restartInterval(r: Reminder, e: ServiceEntry): Reminder   // sets lastDoneDate, lastDoneKm from the entry
setNextFixed(r: Reminder, dueDate: ISODate): Reminder
// mileage.ts (completed and tested in Task 4)
kmPerDay(readings: Reading[], today: ISODate): number|null
latestReading(readings: Reading[]): Reading|null
```

A car's current odometer is its latest reading.

- [ ] **Step 1:** Failing tests:
  - `addMonths('2027-01-31',1) === '2027-02-28'`; `addMonths('2028-01-31',1) === '2028-02-29'`; `addDays('2027-03-27',2) === '2027-03-29'`.
  - Fixed date: before today → `overdue`; today → `due_now`; after → `upcoming`.
  - Interval 12 months from `2026-06-01` → `2027-06-01`, `estimated:false`.
  - 10000 km from 50000, readings 50000 on `2026-10-01` and 52000 on `2026-11-10` (50 km/day), today `2026-12-04` → `2027-04-19`, `estimated:true`.
  - Both rules: the earlier date wins.
  - Latest reading ≥ limit → `due_now`, `dueDate` = that reading's date, `estimated:false`.
  - km only with one reading → `unknown`, `dueDate:null`, `needsOdometer:true`; km+months with one reading → month date, `needsOdometer:true`.
  - `lastDoneKm:null` with a km rule → `needsOdometer:true`.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement. Estimated date = newest reading date + `ceil(remainingKm / kmPerDay)`.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: due rules`.

### Task 4: Mileage estimate edge cases

**Files:** Modify `src/shared/mileage.ts`; Test `tests/unit/mileage.test.ts`

**Interfaces:**
- Produces: `conflictsWithHistory(readings: Reading[], date: ISODate, km: number): boolean` (below an earlier-dated or above a later-dated reading).

- [ ] **Step 1:** Tests: oldest and newest within the last 12 months only (a 2-year-old reading is ignored); 13 days apart → `null`; 14 days → a number; equal km → `null`; newest lower than oldest → `null`; unsorted input gives the same result; `latestReading` ties go to highest km; `conflictsWithHistory` true for both directions, false otherwise.
- [ ] **Step 2:** `npm test`. Expected: FAIL (at least `conflictsWithHistory`).
- [ ] **Step 3:** Implement; "12 months" means date ≥ `addMonths(today,-12)`.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: mileage estimate`.

### Task 5: Calendar text

**Files:** Create `src/shared/ics.ts`, `tests/unit/ics.test.ts`

**Interfaces:**
- Produces: `calendarEvents(data: Dataset, today: ISODate): CalEvent[]` where `CalEvent = {uid: string; date: ISODate; summary: string; description: string}`; `buildCalendar(events: CalEvent[], now: Date): string`.

- [ ] **Step 1:** Failing tests: `uid === '<reminderId>@car-logbook'` and unchanged after the date changes; summary `"<car name>: <title>"`, plus `" (estimated)"` when estimated; reminders with `dueDate:null` omitted; all-day `DTSTART;VALUE=DATE` with `DTEND` next day; exactly three alarms with triggers `-P29DT15H`, `-P6DT15H`, `PT9H` (09:00: 30 days before, 7 before, same day); CRLF endings; `,` `;` `\` and newline escaped; lines ≤ 75 bytes with folding that keeps `ș` and `ț` intact after unfolding.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement per RFC 5545, measuring bytes with `TextEncoder`.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: calendar generation`.

### Task 6: Local storage

**Files:** Create `src/app/db/{db,repo}.ts`, `src/shared/money.ts`, `tests/unit/{repo,money}.test.ts` (use `fake-indexeddb`)

**Interfaces:**
- Produces: `parseCost(text: string): number|null|'invalid'`; `repo` with `saveCar`, `deleteCar(id)`, `saveEntry`, `deleteEntry(id)`, `saveReading`, `saveReminder`, `deleteReminder(id)`, `savePrefs`, `exportDataset(): Promise<Dataset>`, `replaceAll(data: Dataset): Promise<void>`, `isEmpty(): Promise<boolean>`, `meta(): Promise<Meta>`, `setMeta(patch: Partial<Meta>)`, where `Meta = {lineageId: string; lastBackupAt: string|null; dirtySince: string|null; revision: number; restoreAnswered: boolean}`; `costTotals(entries: ServiceEntry[]): Record<number, number>` (year → minor units).

- [ ] **Step 1:** Failing tests: `parseCost('250,50') === 25050`, `'250.5'` → 25050, `''` → `null`; `'abc'`, `'-3'`, `'1.234,5'` → `'invalid'`; an entry with an odometer creates one linked reading, editing updates it, deleting removes it; `deleteCar` removes its entries, readings and reminders; every data change increments `revision` and sets `dirtySince` if null; a failing `replaceAll` leaves old data; a fresh database has a random UUID `lineageId` and a `feedToken` of ≥ 32 hex characters; `isEmpty` ignores prefs.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement with Dexie transactions.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: local storage`.

### Task 7: Backup format and server store

**Files:** Create `src/shared/backup.ts`, `src/server/{store,retention}.ts`, `tests/unit/{backup,store,retention}.test.ts`

**Interfaces:**
- Produces:

```ts
interface BackupFile { formatVersion: 1; createdAt: string; lineageId: string; data: Dataset }
interface BackupInfo { lineageId: string; id: string; storedAt: string; cars: number; entries: number; reminders: number }
parseBackup(json: unknown): {ok: true; backup: BackupFile} | {ok: false; reason: 'invalid'|'newer_version'}
isEmptyDataset(d: Dataset): boolean   // no cars, entries, reminders or readings
selectForDeletion(files: {id: string; storedAt: Date}[]): string[]
createStore(dataDir: string): {
  save(b: BackupFile, now: Date): Promise<{id: string; storedAt: string}>
  list(): Promise<BackupInfo[]>
  read(lineageId: string, id: string): Promise<BackupFile|null>
  latestByFeedToken(token: string): Promise<BackupFile|null>
}
```

- [ ] **Step 1:** Failing tests: round trip; missing arrays, wrong field types and an entry pointing to no car → `invalid`; `formatVersion: 2` → `newer_version`; retention keeps the latest copy of each of the 30 most recent days that have one and of each of the 12 most recent months, and deletes the rest; saving into lineage B never deletes from lineage A; a non-UUID lineage id, or an id containing `/` or `..`, is rejected; a leftover temp file is not listed.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement: `<dataDir>/backups/<lineageId>/<UTC timestamp with ms>.json`, write to temp then rename; validation hand-written; ordering by server time.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: backup format and store`.

### Task 8: Server API and feed

**Files:** Modify `src/server/http.ts` (remove probe routes and their tests); Test `tests/unit/http.test.ts`

**Interfaces:**
- Produces: `PUT /api/backups/:lineageId` → 201 `{id, storedAt}`; 400 invalid or lineage mismatch; 409 empty dataset; 413 over 5 MB. `GET /api/backups` → `BackupInfo[]`, newest first. `GET /api/backups/:lineageId/:id` → `BackupFile` or 404. `GET /feed/:token.ics` → calendar, or 404 for an unknown token.

- [ ] **Step 1:** Failing tests for each status above; the feed contains the reminder from the latest backup, and the changed date after a second upload; `calendarMode:'oneoff'` → valid calendar with no events; no `access-control-allow-origin` header on any response.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement using `calendarEvents` and `buildCalendar`.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5:** Container smoke test: build the image (it must copy `src/shared`), run it, `PUT` an invented fixture backup, `GET /feed/<token>.ics`. Expected: 201, then a calendar with the event. Add the same smoke test to `.github/workflows/image.yml`.
- [ ] **Step 6:** Commit `feat: backup API and calendar feed`.

### Task 9: App shell, cars and service entries

**Files:** Modify `src/app/App.tsx` (remove probe block); Create `src/app/screens/{FirstRun,Cars,CarHistory,EntryForm}.tsx`, `playwright.config.ts`, `tests/e2e/entries.spec.ts`

**Interfaces:**
- Consumes: `repo`, `parseCost`, `costTotals`, `conflictsWithHistory`, `latestReading`.
- Produces: `isInstalled(): boolean` (`navigator.standalone` or `display-mode: standalone`; build flag `VITE_ALLOW_BROWSER=1` bypasses it for tests).

- [ ] **Step 1:** Load `ecc:frontend-design-direction` and `ecc:frontend-a11y`. Layout is phone-first with a bottom tab bar: Due next, Cars, Add, Reminders, Settings.
- [ ] **Step 2:** Failing WebKit tests (iPhone viewport): without the flag, only "Add to Home Screen" instructions show; add a car with its current odometer, add an oil change with cost `250,50`, see it in history and in the year total; cost `abc` shows an error and saves nothing; a lower odometer asks to confirm; edit and delete work; deleting a car asks to confirm; data survives reload.
- [ ] **Step 3:** `npm run e2e`. Expected: FAIL.
- [ ] **Step 4:** Implement the screens; call `navigator.storage.persist()` on start.
- [ ] **Step 5:** `npm test && npm run typecheck && npm run e2e`. Expected: PASS. Commit `feat: cars and service entries`.

### Task 10: Reminders, Due next and one-off calendar files

**Files:** Create `src/app/screens/{DueNext,Reminders,ReminderForm}.tsx`, `tests/e2e/reminders.spec.ts`

**Interfaces:**
- Consumes: `computeDue`, `restartInterval`, `setNextFixed`, `calendarEvents`, `buildCalendar`.

- [ ] **Step 1:** Failing tests: Due next orders overdue, due now, upcoming by date, then unknown; estimated dates read "estimated"; a km rule without enough readings reads "add an odometer reading" and a reading can be added there; saving a matching entry offers restart (interval) or a next date (fixed), and declining changes nothing; in `oneoff` mode "Add to calendar" produces a file and stores `exportedDue`; a later date change shows "calendar out of date"; in `feed` mode there is no per-reminder button.
- [ ] **Step 2:** `npm run e2e`. Expected: FAIL.
- [ ] **Step 3:** Implement, using the one-off method recorded in `docs/checks.md`. For the server-served method add `POST /api/oneoff` and `GET /api/oneoff/:id.ics`, with tests in `http.test.ts` (this method needs the lab reachable; say so on screen).
- [ ] **Step 4:** All test commands pass. Commit `feat: reminders`.

### Task 11: Backup, restore and settings

**Files:** Create `src/app/backup/client.ts`, `src/app/screens/{Settings,RestoreOffer}.tsx`, `tests/unit/client.test.ts`, `tests/e2e/backup.spec.ts`

**Interfaces:**
- Produces: `uploadIfNeeded(deps: {repo; fetch; now}): Promise<'uploaded'|'skipped_empty'|'skipped_clean'|'unreachable'|'rejected'>`; `restore(info: BackupInfo, deps): Promise<void>` (adopts that backup's `lineageId`).

- [ ] **Step 1:** Failing tests: empty data never calls PUT; success sets `lastBackupAt` and clears `dirtySince`; a network error or non-201 changes neither; a change made during an upload (`revision` moved) stays dirty; the home screen warns when `dirtySince` is over 14 days old; an empty fresh install with server backups shows the restore offer, and declining keeps the new lineage; restore lists dated copies and confirms; an exported file imports back; corrupt and newer-version files show a message and change nothing.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Upload on app open, on return to foreground, and 5 seconds after a change. Settings: last backup time, currency, calendar mode (default per `docs/checks.md`), feed subscribe link with the instructions proven in check 3, export, import, restore.
- [ ] **Step 4:** All test commands pass. Commit `feat: backup and restore`.

### Task 12: Offline install and release

**Files:** Modify `vite.config.ts`, `garage-car-logbook/{umbrel-app.yml,docker-compose.yml}`, `.github/workflows/image.yml` (run tests before building); Create icons, `tests/e2e/offline.spec.ts`, `docs/iphone-checklist.md`, `README.md`

- [ ] **Step 1:** Failing test: after one load, the built app opens and saves an entry with the server stopped (if Playwright WebKit cannot exercise service workers, run this one test on Chromium and rely on the checklist for iPhone). `/api` and `/feed` are never cached.
- [ ] **Step 2:** Configure vite-plugin-pwa with `autoUpdate` and an Apple touch icon.
- [ ] **Step 3:** All test commands pass; run `ecc:security-review` over `src/server`.
- [ ] **Step 4:** Write `docs/iphone-checklist.md`: install, log offline, subscribe to the feed, change a date and see it move, back up, delete the home screen app, reinstall, restore. Commit `docs: release checklist`.
- [ ] **Step 5: STOP. Owner confirms** the release; bump the Umbrel version, push, tag `v1.0.0`.
- [ ] **Step 6 (owner):** run the checklist.
