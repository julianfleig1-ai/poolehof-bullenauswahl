#!/bin/zsh
# Automatischer Komplett-Test des Feldbuchs (nur Testdaten, nachgebautes GitHub als Speicher,
# Test-Passwort "test-4711" gilt NUR für die Attrappe). Aufruf: test/start.sh
T="${0:A:h}"; R="${T:h}"; P="$(mktemp -d)"
python3 "$T/cors_srv.py" "$R/docs" 8777 >/dev/null 2>&1 & W=$!
NODE="$(zsh "$T/node_holen.sh")"; "$NODE" "$T/github_attrappe.js" >/dev/null 2>&1 & H=$!   # nachgebautes GitHub (Speicher)
python3 "$T/cors_srv.py" "$T/testdaten" 8778 >/dev/null 2>&1 & D=$!
"$NODE" "$T/konten_server.mjs" >"${TMPDIR:-/tmp}/konten_server.log" 2>&1 & K=$!   # nachgebauter Konten-Dienst (echter Worker-Code, D1 im Speicher)
"${BROWSER:-/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge}" --headless=new --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=IntensiveWakeUpThrottling,CalculateNativeWinOcclusion --remote-debugging-port=9333 --user-data-dir="$P" --no-first-run about:blank >/dev/null 2>&1 & E=$!
# warten, bis Browser (und Testserver) wirklich antworten – auf langsamen Rechnern dauert der Start länger
for i in $(seq 1 90); do curl -s -o /dev/null http://127.0.0.1:9333/json/version && break; sleep 1; done
for p in 8777 8781 8778 8782; do for i in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:$p/ && break; sleep 1; done; done
LOG="$(mktemp)"
python3 "$T/cdp.py" 9333 test "http://127.0.0.1:8777/index.html?github=http://127.0.0.1:8781&githubzugang=http://127.0.0.1:8781/zugang.json&anlrepo=test/anleitungen&konten=http://127.0.0.1:8782#feld" "$T/feldbuch_e2e.js" 2>&1 | tee "$LOG" || true
"$NODE" "$T/konten_test.mjs" 2>&1 | grep -E "✗|Konten-Prüfungen" | tee -a "$LOG"   # Konten-Dienst direkt (braucht das nachgebaute GitHub)
kill $W $H $D $E $K 2>/dev/null; rm -rf "$P"
"$NODE" "$T/hofspeicher_einheit.js" | tail -1 | tee -a "$LOG"
# Ergebnis auswerten: nur „alles grün“ zählt als bestanden (wichtig für die automatische Prüfung bei GitHub)
FEHLER=0
grep -q "Desktop: [0-9]* bestanden, 0 fehlgeschlagen" "$LOG" || FEHLER=1
grep -q "✗" "$LOG" && FEHLER=1
grep -q "Versteckte Fehlermeldungen: \[\]" "$LOG" || FEHLER=1
grep -q "TESTLAUF FEHLER" "$LOG" && FEHLER=1
grep "Konten-Prüfungen" "$LOG" | python3 -c "import sys,re; m=re.search(r'(\d+)/(\d+)', sys.stdin.read()); sys.exit(0 if m and m[1]==m[2] else 1)" || FEHLER=1
grep "Server-Prüfungen" "$LOG" | python3 -c "import sys,re; m=re.search(r'(\d+)/(\d+)', sys.stdin.read()); sys.exit(0 if m and m[1]==m[2] else 1)" || FEHLER=1
rm -f "$LOG"
[ $FEHLER = 0 ] && echo "GESAMT: alles grün" || echo "GESAMT: FEHLER – nicht veröffentlichen"
exit $FEHLER
