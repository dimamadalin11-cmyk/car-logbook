# Car Logbook

A car service logbook for the iPhone home screen. Data is stored on the phone and backed up to your own Umbrel, which also serves a calendar feed of due dates.

**There is no login.** Reach it only over your private network, and leave Tailscale Funnel off.

## Install on Umbrel

1. Umbrel App Store, community app stores: add `https://github.com/dimamadalin11-cmyk/car-logbook` and install Car Logbook.
2. Tailscale admin console, DNS: turn on MagicDNS and HTTPS Certificates.
3. In the terminal of Umbrel's Tailscale app: `tailscale serve --bg --https=8443 http://localhost:8484`
4. On the iPhone, open `https://<machine>.<tailnet>.ts.net:8443` in Safari, then Share, Add to Home Screen.

Always use that same address. The phone stores data per address; after a change of address, restore from a backup.

## Calendar

In the app: Settings, Calendar, Subscribe. The calendar shows the last backup and updates when the phone can reach the Umbrel.

## Development

    npm ci
    npm test          # unit tests
    npm run typecheck
    npm run e2e       # browser tests, needs Docker
    npm run build && DATA_DIR=./data npm start
