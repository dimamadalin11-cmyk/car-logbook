# Car Logbook: Design

Date: 2026-12-04. Status: **approved 2026-12-04**, with the community app store (public GitHub repository is acceptable to the owner).

"(call)" marks a choice made by the assistant that the owner has not yet agreed to.

## Intent

One place on the owner's iPhone to record car service work (oil changes, part changes and the like) and to be reminded before insurance, inspection and service are due. Data is backed up to the owner's home lab.

## Decided by the owner

- Reminders appear in the phone calendar.
- A web app on the iPhone home screen, with data stored on the phone.
- Backup to the home lab, which runs umbrelOS with Docker and Tailscale.

## Goals

- Log a service entry on the phone in under a minute, also offline. (call: the time target)
- See at a glance what is due next, by date or mileage.
- Calendar reminders for insurance, inspection and service.
- Recover data on a new or wiped phone from the latest home lab backup.

## Non-goals for version 1 (call)

Receipt photos, fuel tracking, several users, two-way sync between devices, Android, public internet access.

## Anti-goals

- Losing data silently, or showing a backup as current when it is not.
- A reminder that stays on an outdated date without the app saying so.

## Approaches

| Approach | Trade-off | Result |
|---|---|---|
| Home screen web app, data on phone | No account; works offline; needs backup | **Picked by owner** |
| Web app with login and online database | Sync and safety; account and security upkeep | Not picked |
| Google Sheet with a script | Fastest; awkward on a phone | Not picked |

## What the app does (call, unless listed above)

**Cars:** one or more. Name, plate, make and model, year, current odometer (km).

**Service entries:** date, odometer, type (oil change, part change, repair, inspection, insurance, other), description, parts, cost, workshop, note. Entries can be edited and deleted. Cost totals per car per year. One currency, chosen in settings.

**Reminders:** each has a car, title, and either a fixed due date (insurance, inspection) or an interval in months, km, or both, whichever comes first. An interval counts from a last-done date and odometer, entered when the reminder is created. The user sets intervals; the app ships no manufacturer schedules. Logging a matching service entry offers to restart the interval, or to set the next fixed date. Alerts: 30 days before, 7 days before, and on the day.

**Mileage estimate:** km per day between the oldest and newest odometer readings of the last 12 months, needing two readings at least 14 days apart. The km due date counts forward from the newest reading. Without enough readings, or with no distance driven, the km rule shows "add an odometer reading" and only the month rule produces a date. Estimated dates are labelled "estimated". A km limit already reached shows as due now.

**Screens:** Due next (home), Car history, Add entry, Reminders, Settings and backup.

**First run:** opened in the browser instead of from the home screen, the app asks the user to "Add to Home Screen" before it allows entries.

**Language and units:** English, km.

## Calendar reminders (call)

1. **Primary: calendar feed.** The home lab serves a subscribable `.ics` feed built from the latest backup. Date changes reach the calendar without re-adding events. The calendar updates only when the phone next reaches the lab.
2. **Fallback: one-off `.ics` per reminder.** The app records the date exported and flags the reminder when its date has since changed.

The user picks one mode in settings, to avoid duplicate events. Events keep a stable ID. The feed URL contains a random token.

## Backup and restore (call)

- Saved locally first. The app uploads when opened, and after changes, if the lab is reachable. No background upload is assumed.
- The server keeps the latest copy of each of the 30 most recent days with a backup, and of each of the 12 most recent months.
- An empty app never uploads. A fresh install that finds existing backups offers restore. If the user declines, the server keeps the old copies and never prunes them in favour of the new install's.
- Settings shows the time of the last successful backup. The home screen warns when changes have gone 14 days without one.
- Restore lists dated copies and confirms before replacing local data.
- Manual export and import of a backup file works without the lab.
- Backup files carry a format version.
- The app requests persistent storage from the browser.

## How it is built (call)

- **App:** TypeScript, React, Vite, installable and offline-capable, data in IndexedDB.
- **Server:** one small Node service that serves the app, stores backups as files and serves the feed.
- **Shared logic:** due-date and mileage rules live in one module used by both app and server, so the feed and the Due next screen agree.
- **Tests:** unit tests for due-date, mileage, calendar and backup logic; browser tests on the WebKit engine; a manual checklist on the iPhone.

## Running it on Umbrel (call)

- Installed through a personal **community app store** (a git repository Umbrel reads), with the container image published to a registry and backups kept under `${APP_DATA_DIR}`. This likely requires a public repository and image. **Nothing is published without the owner's go-ahead.** No personal data goes into either.
- Alternative if the owner wants nothing public: a Portainer stack with a named volume.
- HTTPS through `tailscale serve`, giving a `*.ts.net` address. The owner enables MagicDNS and HTTPS certificates in the Tailscale admin console.
- **The `*.ts.net` address is the only one ever used on the phone.** The phone stores data per address, so changing it leaves data behind (restore from backup to recover).
- **No login.** Access control is the owner's private Tailscale network. Tailscale Funnel stays off; nothing is exposed publicly. Anyone on that network, or on the home network if the app's port is open there, can reach the app and backups.
- Backups live on the home lab only. Copying them off that machine is the owner's choice and out of scope.

## Check early, before building on it

1. Umbrel install route survives a reboot and an app update, data included.
2. `tailscale serve` from Umbrel's Tailscale app can reach the app's port.
3. On the iPhone, a calendar subscription to a Tailscale-only address works (likely must be stored "On My iPhone", not iCloud, since Apple's servers cannot reach the lab) and keeps alerts.
4. On the iPhone, opening a one-off `.ics` from the home screen app works.

5. On the iPhone, whether data entered in the browser carries over to the home screen app (assumed not; hence the first-run rule).

If 3 fails, one-off files become the primary mode. If 4 fails, try a server-served download link.

## Left to the builder

Visual design, data schema, endpoint shapes, library choices beyond those named, file layout.
