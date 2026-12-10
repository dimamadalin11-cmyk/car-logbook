# Version 1.2.0: quick updates

Date: 2026-12-10. Status: **awaiting owner approval**. "(call)" marks a choice made by the assistant.

## Intent

Make the logbook quicker to keep up to date (call: the reason, as read from the features picked), and clear the four known small faults.

## Decided by the owner

- Scope: Done button, odometer update, reminder presets, and the four fixes.
- Done opens the entry form, filled in.

## Approaches to "Done"

| Approach | Trade-off | Result |
|---|---|---|
| Open the entry form, filled in | Slightly longer form; every field available | **Picked by owner** |
| Small form inside the reminder card | Stays on the home screen; no parts, workshop or notes; second form to maintain | Not picked |
| One tap, no form | Fastest; km may be stale, accidental taps change history | Not picked |

## What changes

**Done button** (on each card on Due next):
- Opens New entry with the car and type filled in, date today, and the reminder's title as description. A reminder with no matching type uses "Other". (call)
- Saving restarts an interval reminder without asking again. A km-based one needs the odometer before it saves. (call)
- A fixed-date reminder then asks for the next due date, on the screen that already does this.
- Afterwards you are back on Due next. Other reminders matching the same type are still offered, as today. (call)
- Leaving the form without saving changes nothing.

**Update km** (call: a button under the gauge): one field for the car shown on the gauge, saved as today's reading, with the same "does not fit your earlier readings" warning as elsewhere.

**Presets** (call: three buttons at the top of New reminder):

| Button | Title and type | Repeats |
|---|---|---|
| Oil change | Oil change | Every so many months or km |
| Insurance | Insurance | On a fixed date |
| Inspection | Inspection | On a fixed date |

Dates and intervals are still typed by the owner.

## Fixes (all call)

1. An amber reminder that is not yet due reads **Soon** instead of "Upcoming".
2. A reminder that is not yet due shows at most 99% on its bar.
3. Screen readers hear "<title> used up" only for intervals. A fixed date reads "<title>, time until due".
4. A 0 km or 0 month interval from a damaged backup is ignored by the bar and gauge. The backup still restores.

## Non-goals

Printable history, fuel tracking, receipt photos, sharing with other people.

## Anti-goals

A reminder that restarts without a saved history entry. Old backups that no longer restore.

## Constraints

The data format does not change. Releasing (push, tag) needs the owner's go-ahead.

## Left to the builder

Wording not given above, styling, file layout, tests.
