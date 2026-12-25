# Insurance and vignette entries

Date: 2026-12-25. Status: **approved** (option B and its mockup chosen in conversation).

## Why
Insurance (RCA) and vignettes (rovinietă) have no workshop or parts, so the form should not ask for them. What matters is when they expire.

## Approaches
- (A) Only hide the two fields. (B) Also store a "Valid until" date and carry it into the reminder. **Chosen: B.**

## Behaviour
- Vignette is an entry type of its own, with an icon and a button in New reminder.
- For insurance and vignette the form hides parts and workshop, and shows an optional "Valid until". It cannot be before the entry's date.
- An entry that already has parts or a workshop keeps showing them, so nothing is lost.
- After a new entry is saved, a matching fixed-date reminder is offered with "Valid until" filled in, if it is later than the present due date. The owner confirms it.
- With no matching reminder, the app offers to add one, unless the date has already passed. (call)
- The car history shows the date.

## Data
`validUntil` is an optional field, so there is no migration and backups keep format 1. Version 1.3.1 and older refuse a backup that contains a vignette.

## Not in this change
Moving old "Other" entries or their reminders to the new type.
