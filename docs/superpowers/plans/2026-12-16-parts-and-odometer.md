# Parts list and odometer reminders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (native, chosen by the owner for the previous plan).

**Goal:** Parts rows with OE numbers and search; a monthly calendar nudge for km reminders with no date.
**Spec:** `docs/superpowers/specs/2026-12-16-parts-and-odometer-design.md`
**Tech Stack:** as the app. No new dependencies.

## Global Constraints
- All new text in `src/shared/strings.ts`, English and Romanian; ș ț with comma below.
- `src/shared` and `src/server` run under Node type stripping.
- Old data (`parts: string`) must keep loading: phone database, restore, import, server uploads. `formatVersion` stays 1.
- No push, tag or version bump without the owner's yes.

## Review Focus
1. A 1.2.1 phone database upgrades without losing part text.
2. An old backup restores and imports into the new app.
3. A months+km reminder with a month date gets no second event.
4. Editing an old entry and saving keeps its part text.
5. A search typed without spaces finds a spaced OE number.

### Task 1: Parts rows, conversion and search
**Files:** create `src/shared/parts.ts`; modify `types.ts`, `backup.ts`, `app/db/db.ts`, `screens/{EntryForm,CarHistory,Cars}.tsx`, `App.tsx` if needed, `strings.ts`, `app.css` or the existing stylesheet; tests `tests/unit/{parts,backup,repo}.test.ts`, `tests/e2e/parts.spec.ts`, fixtures.
**Produces:** `interface Part { name: string; oe: string }`; `ServiceEntry.parts: Part[]`; `partsFromText(value: string | Part[]): Part[]`; `findParts(data: Dataset, query: string): { car: Car; entry: ServiceEntry; part: Part }[]`, newest first.
- [ ] Tests first: `'Filter'` -> `[{name:'Filter',oe:''}]`, `''` -> `[]`; `parseBackup` of an old-shape backup returns rows, refuses `[{name:1}]`; a version 1 Dexie database reopened by `openDb` holds rows; `findParts(..,'06j115403q')` finds `06J 115 403 Q`; e2e: add entry with a part, search it on Cars, open the car.
- [ ] Implement: `db.version(2)` upgrade and `parseBackup` both call `partsFromText`; empty rows dropped on save; history renders parts on their own lines (not in the joined meta line).
- [ ] `npm run typecheck && npm test && npm run e2e`; commit.

### Task 2: Monthly odometer event
**Files:** modify `src/shared/ics.ts`, `src/server/feed.ts`, `strings.ts`; tests `tests/unit/{ics,romanian-date}.test.ts`.
**Produces:** `CalEvent.monthly?: true` -> `RRULE:FREQ=MONTHLY` and only the `PT9H` alarm.
- [ ] Tests first: a km-only reminder with one reading gives uid `<id>-odometer@car-logbook`, date = next 1st (today if it is the 1st, Romanian date), monthly; none for months+km with a month date, none in oneoff mode, none once an estimate exists. Tighten the midnight test to assert the estimated summary.
- [ ] Implement in `feedEvents` (not `calendarEvents`, which also makes one-off files): `dueDate === null && needsOdometer && lastDoneKm !== null`.
- [ ] `npm run typecheck && npm test && npm run e2e`; commit.
