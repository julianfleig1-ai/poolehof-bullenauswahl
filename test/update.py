# Auto-Update beim Öffnen: siehe update.sh
import sys, json, time, urllib.request, os, shutil, subprocess, tempfile
T = os.path.dirname(os.path.abspath(__file__)); W = os.path.dirname(T)
exec(open(T + "/cdp.py").read().split("seiten = json.load")[0])
PORT = 8791; URL = f"http://127.0.0.1:{PORT}/"
ziel = tempfile.mkdtemp(); erg = []; server = None
def pruef(name, ok, info=""): erg.append((name, bool(ok), "" if ok else str(info)[:300]))
def veroeffentlichen(marke, zeit, lauf="2026-01-01T00:00:00+00:00", nur_version=False):
    neu = tempfile.mkdtemp(); shutil.copytree(W + "/docs", neu + "/d")
    d = neu + "/d"; s = open(d + "/index.html", encoding="utf-8").read()
    open(d + "/index.html", "w", encoding="utf-8").write(s.replace("</body>", f'<i id="marke" hidden>{marke}</i></body>'))
    st = json.load(open(d + "/data/status.json", encoding="utf-8")); st["lauf"] = lauf; json.dump(st, open(d + "/data/status.json", "w"))
    subprocess.run([sys.executable, W + "/werkzeuge/stand_schreiben.py", d, zeit], check=True, stdout=subprocess.DEVNULL)
    if nur_version: shutil.copy(d + "/version.json", ziel + "/version.json")
    else: shutil.copytree(d, ziel, dirs_exist_ok=True)
    shutil.rmtree(neu)
def start():
    global server
    server = subprocess.Popen([sys.executable, T + "/cors_srv.py", ziel, str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(60):
        try: urllib.request.urlopen(URL + "version.json").read(); return
        except Exception: time.sleep(.5)
def warte(ausdruck, sek=20):
    for _ in range(int(sek * 4)):
        if c.js(ausdruck) is True: return True
        time.sleep(.25)
    return False
MARKE = "(document.getElementById('marke') || {}).textContent"
def laden(marke):
    c.rufe("Page.navigate", url="about:blank"); time.sleep(.3); c.rufe("Page.navigate", url=URL)
    ok = warte(f"{MARKE} === '{marke}' && document.readyState === 'complete' && typeof updatePruefen === 'function' && !updateLaeuft && !!state.status"); time.sleep(.5); return ok
def pause(minuten): c.js(f"updateVerstecktSeit = Date.now() - {minuten} * 60000; document.dispatchEvent(new Event('visibilitychange')); 1")
c = CDP([p for p in json.load(urllib.request.urlopen("http://127.0.0.1:9334/json")) if p["type"] == "page"][0]["webSocketDebuggerUrl"])
c.rufe("Page.enable")
c.rufe("Page.addScriptToEvaluateOnNewDocument", source="window.__fehler=[];addEventListener('error',e=>__fehler.push(String(e.message)));addEventListener('unhandledrejection',e=>__fehler.push('Promise: '+String(e.reason&&e.reason.message||e.reason)))")
c.rufe("Emulation.setDeviceMetricsOverride", width=375, height=812, deviceScaleFactor=2, mobile=True)
try:
    veroeffentlichen("A", "2026-01-01T10:00:00Z"); start()
    pruef("Version A startet", laden("A"))
    pruef("Offline-Helfer aktiv", warte("!!navigator.serviceWorker.controller"))
    pruef("Keine neue Version: nichts passiert", c.js("updatePruefen()") == "aktuell" and not c.js("!!document.getElementById('updateLeiste')"))
    pruef("Einstellungen zeigen den Stand", "Version vom 01.01.2026" in str(c.js("document.getElementById('einstVersion').textContent")))
    # neue Version, niemand macht etwas
    veroeffentlichen("B", "2026-01-02T10:00:00Z")
    c.js("location.hash = '#bullen'; 1"); time.sleep(.5)
    pause(1); time.sleep(2)
    pruef("Kurz weg (1 Minute): bleibt ungestört", c.js(MARKE) == "A")
    pause(6)
    pruef("Länger weg: lädt die neue Version von selbst", warte(f"{MARKE} === 'B'"))
    pruef("Meldung „App aktualisiert“", warte("[...document.querySelectorAll('.hl-meldung')].some(e => /App aktualisiert/.test(e.textContent))", 4))
    pruef("Gleiche Ansicht wie vorher", c.js("location.hash") == "#bullen")
    time.sleep(3); pruef("Lädt danach nicht nochmal", c.js(MARKE) == "B" and c.js("updatePruefen()") == "aktuell")
    # gerade etwas eingetippt
    veroeffentlichen("C", "2026-01-03T10:00:00Z")
    c.js("$fb('fbText').value = 'Heute 5 ha gemäht'; 1"); pause(6)
    pruef("Angefangener Text: nur Leiste, kein Neuladen", warte("!!document.getElementById('updateLeiste')") and c.js(MARKE) == "B" and c.js("$fb('fbText').value") == "Heute 5 ha gemäht")
    b = c.js("(() => { const r = document.getElementById('updateLeiste').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; })()")
    pruef("Leiste passt aufs Handy", b is True)
    c.js("window.confirm = () => { window.__gefragt = true; return false; }; document.querySelector('[data-update-jetzt]').click(); 1"); time.sleep(1)
    pruef("Jetzt laden fragt bei Angefangenem nach", c.js("window.__gefragt") is True and c.js(MARKE) == "B")
    c.js("document.querySelector('[data-update-spaeter]').click(); 1")
    pruef("Später: Leiste weg, Text noch da", c.js("!document.getElementById('updateLeiste') && $fb('fbText').value.length > 0") is True)
    c.js("$fb('fbText').value = ''; updateLeiste(); document.querySelector('[data-update-jetzt]').click(); 1")
    pruef("Jetzt laden holt die neue Version", warte(f"{MARKE} === 'C'"))
    # offene Dinge, die nicht verloren gehen dürfen
    for name, an, aus in [("offenes Fenster", "$fb('fbDialog').showModal()", "$fb('fbDialog').close()"), ("Rechnungsansicht", "$fb('rechnungDruck').hidden = false", "$fb('rechnungDruck').hidden = true"),
                          ("Menge im Feld-Formular", "$fb('fbForm').elements['Menge'].value = '5'", "$fb('fbForm').elements['Menge'].value = ''"), ("freie Rechnung", "fbFrei.positionen.push({text: 'x'})", "fbFrei.positionen.length = 0")]:
        pruef("Erkannt als angefangen: " + name, c.js(f"(() => {{ const a = updateStoert(); {an}; const b = updateStoert(); {aus}; return !a && b && !updateStoert(); }})()") is True)
    pruef("Leere freie Rechnung stört nicht", c.js("(() => { fbFrei.positionen.push(fbFreiLeer()); const a = updateStoert(); fbFrei.positionen.length = 0; return !a; })()") is True)
    # halb veröffentlicht: version.json neu, Seite noch alt
    veroeffentlichen("D", "2026-01-04T10:00:00Z", nur_version=True)
    pruef("Seite noch nicht überall da: wartet", c.js("updatePruefen()") == "noch nicht da" and c.js(MARKE) == "C")
    veroeffentlichen("D", "2026-01-04T10:00:00Z")
    c.js("fetch('version.json').then(r => r.json()).then(v => sessionStorage.setItem('poolehof-update-versucht', v.app))")
    pruef("Nie im Kreis laden: zweiter Versuch fragt nur", c.js("updatePruefen()") == "gefragt" and c.js(MARKE) == "C")
    pruef("App neu öffnen bringt die neue Version", laden("D"))
    # nur neue Bullendaten
    veroeffentlichen("D", "2026-01-05T10:00:00Z", lauf="2026-01-05T00:00:00+00:00")
    pruef("Neue Bullendaten: still nachgeladen, ohne Neuladen", c.js("window.__gleich = 1; updatePruefen()") == "daten" and c.js("window.__gleich === 1 && state.status.lauf.startsWith('2026-01-05') && state.bulls.length > 50") is True)
    pruef("Keine versteckten Fehler", c.js("window.__fehler") == [], c.js("window.__fehler"))
    # ohne Netz
    server.kill(); server.wait()
    pruef("Ohne Netz: Prüfung bleibt still", c.js("updatePruefen()") == "kein Netz" and not c.js("!!document.getElementById('updateLeiste')"))
    pruef("Ohne Netz startet die neueste Version", laden("D"))
    pruef("Speicher: jede Seite nur einmal", c.js("caches.keys().then(k => k.length === 1 ? caches.open(k[0]) : null).then(x => x.keys()).then(l => l.every(r => !r.url.startsWith(location.origin) || !new URL(r.url).search) && !l.some(r => /version\\.json/.test(r.url)))") is True)
finally:
    if server: server.kill()
    shutil.rmtree(ziel, ignore_errors=True)
fehl = [e for e in erg if not e[1]]
for n, ok, info in fehl: print("  ✗", n, "→", info)
print(f"Auto-Update: {len(erg) - len(fehl)} bestanden, {len(fehl)} fehlgeschlagen")
sys.exit(1 if fehl else 0)
