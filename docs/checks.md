# Platform checks (Task 2)

Status: image v0.1.0 published and pullable without login (amd64, arm64). Checks 2-5 pass; check 1 half done (reboot).

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Install survives reboot and update, data included | partial | owner, 2026-12-07: marker file and ts.net address survived a reboot; update to 1.0.0 still to check |
| 2 | `tailscale serve --bg --https=8443 http://localhost:8484` reaches the app | pass | owner, 2026-12-07 |
| 3 | Calendar subscription to the Tailscale address, alerts kept | pass | owner, 2026-12-07: event shows with alerts; both the pasted https address and the webcal link work |
| 4 | One-off .ics from the home screen app | pass | owner, 2026-12-07: server file and local file both work, so Task 10 builds the file on the phone |
| 5 | Browser data carries over to the home screen app | pass | owner, 2026-12-07: test text was there |

## How to run the checks (paused 2026-12-04)

1. Umbrel App Store, community app stores: add `https://github.com/dimamadalin11-cmyk/car-logbook`, install Car Logbook.
2. Tailscale admin console, DNS: turn on MagicDNS and HTTPS Certificates.
3. In the terminal of Umbrel's Tailscale app: `tailscale serve --bg --https=8443 http://localhost:8484`
4. iPhone, Safari, `https://<machine>.<tailnet>.ts.net:8443`: type test text, Save, Share, Add to Home Screen, open the icon. Is the text there?
5. In the home screen app, tap both calendar file options. Does each offer to add the event?
6. Copy the calendar address, Settings, Calendar accounts, Add Subscribed Calendar, alerts on. Does a test event appear 2 days from now?

Check 1 (reboot and update) comes after these and needs a small release (v0.1.1) from `main`.

## Resuming

Work is on branch `build` (not pushed since v0.1.0). Tasks 1-11 and Task 12 steps 1-4 are done. Next: update the app on Umbrel, check the marker again, then `docs/iphone-checklist.md`.
