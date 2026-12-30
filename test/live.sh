#!/bin/zsh
# Live-Kurztest nach jedem Hochladen (veröffentlichte Seite, ohne Anmeldung). Aufruf: zsh test/live.sh
T="${0:A:h}"; P="$(mktemp -d)"
"${BROWSER:-/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge}" --headless=new --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=IntensiveWakeUpThrottling,CalculateNativeWinOcclusion --remote-debugging-port=9333 --user-data-dir="$P" --no-first-run about:blank >/dev/null 2>&1 & E=$!
# warten, bis Browser (und Testserver) wirklich antworten – auf langsamen Rechnern dauert der Start länger
for i in $(seq 1 90); do curl -s -o /dev/null http://127.0.0.1:9333/json/version && break; sleep 1; done
python3 "$T/live.py" "$@"; ERG=$?
kill $E 2>/dev/null; sleep 1; rm -rf "$P" 2>/dev/null
exit $ERG
