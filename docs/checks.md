# Platform checks (Task 2)

Status: image v0.1.0 published and pullable without login (amd64, arm64). Owner checks pending.

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Install survives reboot and update, data included | pending | marker file, reboot, update to 0.1.1 |
| 2 | `tailscale serve --bg --https=8443 http://localhost:8484` reaches the app | pending | |
| 3 | Calendar subscription to the Tailscale address, alerts kept | pending | pasted https address first, webcal link second |
| 4 | One-off .ics from the home screen app | pending | server file and local file |
| 5 | Browser data carries over to the home screen app | pending | |
