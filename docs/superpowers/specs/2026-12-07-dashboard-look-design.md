# Car Logbook: dashboard look

Date: 2026-12-07. Status: **awaiting the owner's approval**. A small change.

"(call)" marks a choice made by the assistant that the owner has not yet agreed to.

## Intent

The owner finds the app too bland and asked for icons or similar graphics.

## Approaches

Shown to the owner as mockups of the Due next screen.

| Approach | Trade-off | Result |
|---|---|---|
| A: icons only | Smallest change, still plain | Not picked |
| B: icons, car banner, status colours | Keeps light and dark; assistant's recommendation | Not picked |
| C: dark dashboard with odometer gauge and progress bars | Boldest; no light mode | **Picked by owner** |

## Decided by the owner

Approach C: always dark, an odometer gauge on Due next, progress bars on reminders, icons on tabs and cards.

## The look (call, following mockup C)

- Background near black (`#0d1110`), cards `#171e1c`, accent teal `#6fd3bd`, amber `#f2b84b`, red `#ff7a6b`. The system light setting is ignored.
- One set of line icons drawn for the app, as inline SVG: five tabs, six entry types, car. No new libraries or downloaded art.
- A reminder's icon follows its matching entry type, or a bell when it has none.
- Entry history, car list, reminders, forms and settings get the same cards and colours. Delete buttons become quieter than Edit.

## Gauge (call)

- Shows one car: its newest odometer reading, in the middle.
- The arc shows how much of that car's nearest km-based interval has been driven. A line under it names the reminder ("Oil change: 3,200 km left"). With no km-based reminder or no reading, the arc stays empty and says nothing about service.
- With more than one car, a row of car names above the gauge switches between them. The reminder list below still shows every car.
- With no car, there is no gauge.

## Progress bars (call)

- Interval reminders: the larger of the share of months passed and the share of km driven.
- Fixed dates (insurance, inspection) have no start date, so the bar fills over the last 90 days before the due date.
- Overdue and due now: full and red. Within 30 days or at 80 % or more: amber. Otherwise teal.
- No date and no km figure: no bar.

## Must stay true

- Status is always written in words as well as shown in colour.
- Text meets 4.5:1 contrast; buttons stay at least 44 px; tab icons keep their text labels.
- "estimated", "add an odometer reading" and "calendar out of date" still show.
- No change to stored data, backups, the calendar or the server.
- Works offline.

## Not included (call)

A light theme, animations, car photos, charts, a new app icon.

## Left to the builder

Icon drawings, spacing, file layout.
