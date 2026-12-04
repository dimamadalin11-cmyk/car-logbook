# Platform checks (Task 2)

Status: image v0.1.0 published and pullable without login (amd64, arm64). Owner checks pending.

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Install survives reboot and update, data included | pending | marker file, reboot, update to 0.1.1 |
| 2 | `tailscale serve --bg --https=8443 http://localhost:8484` reaches the app | pending | |
| 3 | Calendar subscription to the Tailscale address, alerts kept | pending | pasted https address first, webcal link second |
| 4 | One-off .ics from the home screen app | pending | server file and local file |
| 5 | Browser data carries over to the home screen app | pending | |

## How to run the checks (paused 2026-12-04)

1. Umbrel App Store, community app stores: add `https://github.com/dimamadalin11-cmyk/car-logbook`, install Car Logbook.
2. Tailscale admin console, DNS: turn on MagicDNS and HTTPS Certificates.
3. In the terminal of Umbrel's Tailscale app: `tailscale serve --bg --https=8443 http://localhost:8484`
4. iPhone, Safari, `https://<machine>.<tailnet>.ts.net:8443`: type test text, Save, Share, Add to Home Screen, open the icon. Is the text there?
5. In the home screen app, tap both calendar file options. Does each offer to add the event?
6. Copy the calendar address, Settings, Calendar accounts, Add Subscribed Calendar, alerts on. Does a test event appear 2 days from now?

Check 1 (reboot and update) comes after these and needs a small release (v0.1.1) from `main`.

## Resuming

Work is on branch `build` (not pushed since v0.1.0). Tasks 1 and 3-9 of the plan are done. Next: record the results above, then Task 10.
