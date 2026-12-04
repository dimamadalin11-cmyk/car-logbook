#!/bin/sh
# Runs the built image and checks that an uploaded backup shows up in the calendar feed.
set -eu
IMAGE=${1:?usage: smoke.sh IMAGE}
LINEAGE=11111111-1111-4111-8111-111111111111
TOKEN=abababababababababababababababababababababababababababababababab
BASE=http://localhost:18484

docker run --rm -d --name clb-smoke -p 18484:8484 --user 1000:1000 "$IMAGE" >/dev/null
trap 'docker logs clb-smoke; docker stop clb-smoke >/dev/null' EXIT
curl -sf --retry 10 --retry-delay 1 --retry-all-errors "$BASE/health" >/dev/null

BODY='{"formatVersion":1,"createdAt":"2026-12-04T10:00:00.000Z","lineageId":"'$LINEAGE'","data":{"cars":[{"id":"c1","name":"Test car","plate":"","make":"","model":"","year":null}],"entries":[],"readings":[],"reminders":[{"id":"r1","carId":"c1","title":"Insurance","matches":null,"rule":{"kind":"fixed","dueDate":"2027-01-15"},"exportedDue":null}],"prefs":{"currency":"EUR","calendarMode":"feed","feedToken":"'$TOKEN'"}}}'
STATUS=$(curl -s -o /dev/null -w '%{http_code}' -X PUT -H 'content-type: application/json' --data "$BODY" "$BASE/api/backups/$LINEAGE")
[ "$STATUS" = 201 ] || { echo "upload failed: $STATUS"; exit 1; }
curl -sf "$BASE/feed/$TOKEN.ics" | grep -q 'SUMMARY:Test car: Insurance' || { echo "event missing from feed"; exit 1; }
echo "smoke test passed"
