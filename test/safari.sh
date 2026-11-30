#!/bin/zsh
# iPhone-/Safari-Test (WebKit über Playwright). Nur erfundene Daten. Aufruf: zsh test/safari.sh
T="${0:A:h}"; R="${T:h}"; W="$T/.werkzeuge"
NODE="$(zsh "$T/node_holen.sh")"; export PATH="${NODE:h}:$PATH"
if [ ! -d "$W/pw/node_modules/playwright" ]; then npm install --prefix "$W/pw" playwright@1.56.1 --silent >/dev/null 2>&1; fi
export PLAYWRIGHT_BROWSERS_PATH="$W/pw-browser"
[ -d "$W/pw-browser" ] && ls "$W/pw-browser" | grep -q webkit || "$W/pw/node_modules/.bin/playwright" install webkit >/dev/null 2>&1
python3 "$T/cors_srv.py" "$R/docs" 8777 >/dev/null 2>&1 & S=$!
"$NODE" "$T/github_attrappe.js" >/dev/null 2>&1 & H=$!
sleep 3
"$NODE" "$T/safari.js"; ERG=$?
kill $S $H 2>/dev/null
exit $ERG
