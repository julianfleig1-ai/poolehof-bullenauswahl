#!/bin/zsh
# Automatischer Komplett-Test des Feldbuchs (nur Testdaten, nachgebautes GitHub als Speicher,
# Test-Passwort "test-4711" gilt NUR für die Attrappe). Aufruf: test/start.sh
T="${0:A:h}"; R="${T:h}"; P="$(mktemp -d)"
python3 "$T/cors_srv.py" "$R/docs" 8777 >/dev/null 2>&1 & W=$!
NODE="$(zsh "$T/node_holen.sh")"; "$NODE" "$T/github_attrappe.js" >/dev/null 2>&1 & H=$!   # nachgebautes GitHub (Speicher)
python3 "$T/cors_srv.py" "$T/testdaten" 8778 >/dev/null 2>&1 & D=$!
"${BROWSER:-/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge}" --headless=new --remote-debugging-port=9333 --user-data-dir="$P" --no-first-run about:blank >/dev/null 2>&1 & E=$!
sleep 4
LOG="$(mktemp)"
python3 "$T/cdp.py" 9333 test "http://127.0.0.1:8777/index.html?github=http://127.0.0.1:8781&githubzugang=http://127.0.0.1:8781/zugang.json&anlrepo=test/anleitungen#feld" "$T/feldbuch_e2e.js" 2>&1 | tee "$LOG" || true
kill $W $H $D $E 2>/dev/null; rm -rf "$P"
"$NODE" "$T/hofspeicher_einheit.js" | tail -1 | tee -a "$LOG"
# Ergebnis auswerten: nur „alles grün“ zählt als bestanden (wichtig für die automatische Prüfung bei GitHub)
FEHLER=0
grep -q "Desktop: [0-9]* bestanden, 0 fehlgeschlagen" "$LOG" || FEHLER=1
grep -q "✗" "$LOG" && FEHLER=1
grep -q "Versteckte Fehlermeldungen: \[\]" "$LOG" || FEHLER=1
grep -q "TESTLAUF FEHLER" "$LOG" && FEHLER=1
grep "Server-Prüfungen" "$LOG" | python3 -c "import sys,re; m=re.search(r'(\d+)/(\d+)', sys.stdin.read()); sys.exit(0 if m and m[1]==m[2] else 1)" || FEHLER=1
rm -f "$LOG"
[ $FEHLER = 0 ] && echo "GESAMT: alles grün" || echo "GESAMT: FEHLER – nicht veröffentlichen"
exit $FEHLER
