# iPhone release checklist

Needs Tailscale on, and the app updated on Umbrel. Use test data until the restore at the end has worked.

| # | Step | Expect | OK |
|---|------|--------|----|
| 1 | Open the home screen app. If the old test screen shows, close it fully and open it again. | Due next, or an offer to restore | |
| 2 | Add a car with its odometer | It shows under Cars | |
| 2a | Edit the car, pick another colour, save, scroll down a long page | The app takes the colour; the clock and battery stay readable | |
| 3 | Turn on airplane mode, close the app, open it, log an oil change | App opens, entry is saved | |
| 4 | Airplane mode off. Settings | "Last backup" shows the time within a minute | |
| 5 | Add a reminder due in 10 days. Settings, Subscribe (remove the old test calendar first) | The event appears in Calendar with alerts | |
| 6 | Change the reminder date, open Settings, Back up now, then refresh Calendar | The event moves | |
| 7 | Delete the home screen app, add it again from Safari | An offer to restore | |
| 8 | Restore the newest backup | Car, entry and reminder are back; the calendar still updates | |
