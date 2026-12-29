#!/bin/zsh
# iPhone-/Safari-Test (WebKit über Playwright). Nur erfundene Daten. Aufruf: zsh test/safari.sh
T="${0:A:h}"; R="${T:h}"; W="$T/.werkzeuge"
NODE="$(zsh "$T/node_holen.sh")"; export PATH="${NODE:h}:$PATH"
if [ ! -d "$W/pw/node_modules/playwright" ]; then npm install --prefix "$W/pw" playwright@1.56.1 --silent >/dev/null 2>&1; fi
export PLAYWRIGHT_BROWSERS_PATH="$W/pw-browser"
[ -d "$W/pw-browser" ] && ls "$W/pw-browser" | grep -q webkit || "$W/pw/node_modules/.bin/playwright" install $([ "$(uname -s)" = Linux ] && echo --with-deps) webkit >/dev/null 2>&1
python3 "$T/cors_srv.py" "$R/docs" 8777 >/dev/null 2>&1 & S=$!
"$NODE" "$T/github_attrappe.js" >/dev/null 2>&1 & H=$!
"$NODE" "$T/konten_server.mjs" >/dev/null 2>&1 & K=$!
for p in 8777 8781 8782; do for i in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:$p/ && break; sleep 1; done; done
"$NODE" "$T/safari.js"; ERG=$?
kill $S $H $K 2>/dev/null
exit $ERG
