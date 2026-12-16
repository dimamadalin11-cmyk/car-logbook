# Parts list and km-only reminders in Calendar

Date: 2026-12-16. Status: **approved** (approaches and design chosen in conversation).

## Why
The owner wants to find a part again by its OE number, and wants km-only reminders to stop being silently missed.

## Approaches
- Parts: (1) rows of name + OE number per entry; (2) keep one text box and search inside it. **Chosen: 1**, because it is a real list.
- Calendar: (1) assume a yearly distance to invent a date; (2) a monthly "add the odometer" event. **Chosen: 2**, it never invents a date.

## Parts list
- Each entry has "Add part" rows: name and OE number. They replace the single Parts box.
- Text already typed there is kept as the first row's name, on the phone and in old backups or files. Rows with both fields empty are not saved.
- The car history shows each part with its OE number.
- A search box on the Cars screen looks across all cars, in OE numbers and names, ignoring spaces, dashes, dots, slashes and capitals. Each match shows car, date, odometer and part; tapping it opens that car.

## Calendar
- A km reminder with no date yet (it needs odometer readings) gets "<car>: add the odometer (<title>)" on the 1st of each month, with one alert at 09:00.
- "Today" is the Romanian date. The event goes away once a date can be estimated.
- Subscribed calendar only, not one file per reminder.

## Not in this change
Editing parts from the search results; assumed yearly distance.
