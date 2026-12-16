# Romanian as a language choice

Date: 2026-12-16. Status: **approved and built on `build`, not released**. "(call)" marks a choice made by the assistant.

## Intent

Let the owner use the app in Romanian, and keep all text in one place so languages are easy to maintain. (call: the reason, as read from the request)

## Decided by the owner

- Add Romanian as a choice. English stays.
- All currencies stay. The owner's costs are in RON.
- One strings file, not a translation library.
- From the original list item: lei, DD.MM.YYYY, all text in one file.

## Approaches

| Approach | Trade-off | Result |
|---|---|---|
| Own strings file, English and Romanian side by side | No new dependency; a missing text fails the type check | **Picked by owner** |
| Translation library | Better for many languages; extra weight in the app and on the server | Not picked |

## Not in this change

The midnight date bug, km-only reminders in Calendar, the parts list, and Romanian text in the Umbrel store listing. The name "Car Logbook" is not translated. (call)

## What changes

**Choosing the language**
- Settings gets a Language option: English or Română. The change applies at once.
- Saved as `language: 'en' | 'ro'` in the settings, so it travels in backups.
- Optional field. Missing means English. Existing phones and old backup files must load unchanged.
- The "Add to Home Screen" and "open the https address" screens run before any data loads, so they follow the phone's language.
- The restore screen on a fresh install uses English, because no language is chosen yet. (call)
- The page's `lang` attribute follows the chosen language. (call)

**Formats**

| | English (as today) | Romanian |
|---|---|---|
| Date | 16 Dec 2026 | 16.12.2026 |
| Date and time | 16 Dec 2026, 14:30 | 16.12.2026, 14:30 |
| Distance | 12,345 km | 12.345 km |
| RON | RON 250.50 | 250,50 lei |
| Other currencies | €250.50 | 250,50 EUR (the standard Romanian form) |
| Cost when editing an entry | 250.50 | 250,50 (call) |

The standard Romanian formatter prints "RON", so "lei" needs its own handling.

**Text**
- Every visible and screen-reader text comes from the strings file, including errors, confirm questions, entry types, reminder suggestions, and the calendar events and calendar name made by the server.
- Counted phrases follow Romanian plural forms: 1 lună, 2 luni, 20 de luni.
- Diacritics use ș and ț with a comma below, not a cedilla.
- Saved text is never translated: car names, descriptions, notes, and reminder titles already saved. A new reminder made from a suggestion gets the title in the current language.

**Outside the app's control**
The date pickers and the buttons on confirm boxes follow the iPhone's own language and region.

## Constraints

- The strings file lives in `src/shared/`, because the server imports it and runs the TypeScript directly with Node (no enums or other syntax Node cannot strip).
- The release workflow already runs the type check, so a missing Romanian text stops a release. `npm run build` alone does not check types.

## Testing

- English stays the default, so the existing tests keep their selectors.
- New: Romanian formats and plurals; a backup without `language` imports; a Romanian calendar feed folds lines correctly with diacritics; no cedilla letters in the strings; one browser test that switches language.

## Left to the builder

Key names and layout of the strings file, and the Romanian wording. The owner reads the Romanian on the phone and corrects it before release. (call)

## Release

Publishing needs the owner's go-ahead.
