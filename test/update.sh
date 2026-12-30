#!/bin/zsh
# Test für das Auto-Update beim Öffnen: spielt eine Veröffentlichung nach (alte Version offen, neue kommt).
# Nur eine Kopie der App, keine Anmeldung, keine Daten. Aufruf: zsh test/update.sh
T="${0:A:h}"; P="$(mktemp -d)"
"${BROWSER:-/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge}" --headless=new --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=IntensiveWakeUpThrottling,CalculateNativeWinOcclusion --remote-debugging-port=9334 --user-data-dir="$P" --no-first-run about:blank >/dev/null 2>&1 & E=$!
for i in $(seq 1 90); do curl -s -o /dev/null http://127.0.0.1:9334/json/version && break; sleep 1; done
python3 "$T/update.py"; ERG=$?
kill $E 2>/dev/null; sleep 1; rm -rf "$P" 2>/dev/null
exit $ERG
