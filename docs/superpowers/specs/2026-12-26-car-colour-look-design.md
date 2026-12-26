# Car Logbook: the car's own colour

Date: 2026-12-26. Status: **look picked by the owner 2026-12-26**. Replaces the dark look of 2026-12-07.

"(call)" marks a choice made by the assistant that the owner has not yet agreed to.

## Intent

The owner finds the app too bland. Nothing in particular is broken.

## Approaches

Shown to the owner as mockups of Due next and a car's history.

| Approach | Trade-off | Result |
|---|---|---|
| A: night dashboard with a dial and needle | Closest to the old look | Not picked |
| B: the car's own colour, with a car drawing and number plate | Light background, brighter at night | **Picked by owner** |
| C: stamped paper service book | Fewer entries on a screen | Not picked |

## The look

- Every screen opens with a band in the colour of the car last looked at. Buttons and the current tab take the same colour.
- Due next and a car's page show the car, drawn on a road. The number plate shows on the Cars screen and on the car's page.
- An overdue reminder is a yellow card with a warning sign. The others show the days left as a large number.
- Overpass, a typeface drawn after road signs, ships inside the app, so it works offline.
- History is grouped by year, with that year's cost. Tapping an entry or a reminder opens the rest, with edit and delete.

## Calls

- The arc gauge is replaced by a bar under the car. It only shows when the car has a km reminder.
- Eight colours to choose from. A car without one gets a colour by its place in the list. (call)
- Always light, also when the phone is dark. (call)
- "Delete car" moves to the bottom of the car's page. (call)

## Must stay true

- Status is written in words as well as shown in colour. White text on every band meets 4.5:1 (unit test).
- Saved data and backups keep working. `colour` is an optional field on a car, so no migration is needed.
- No change to the calendar, reminders or due dates.
