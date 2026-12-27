#!/usr/bin/env python3
"""Prüft werkzeuge/nochmal.sh mit einem nachgebauten GitHub (kein Netz)."""
import json, os, subprocess, sys, tempfile
HIER = os.path.dirname(os.path.abspath(__file__))
FAKE = '''#!%s
import json, os, re, sys
p = os.environ["FAKE_STAND"]; s = json.load(open(p)); a = sys.argv[1:]
def lauf(i): return next(r for r in s["laeufe"] if r["id"] == int(i))
if a[:2] == ["workflow", "run"]:
    wf = a[2]; plan = s["plan"].get(wf, []); erg = plan.pop(0) if plan else "keiner"
    s["starts"].append([wf, a[a.index("--ref") + 1]]); s["laeufe"].append({"id": max(r["id"] for r in s["laeufe"]) + 1, "wf": wf, "erg": erg})
    json.dump(s, open(p, "w")); sys.exit()
u = a[1]
if (m := re.search(r"runs/(\\d+)/jobs", u)):
    if lauf(m[1])["erg"] in ("keiner", "abgebrochen"): print(m[1])
elif (m := re.search(r"check-runs/(\\d+)/annotations", u)):
    print("The job was not acquired by Runner of type hosted" if lauf(m[1])["erg"] == "keiner" else "The run was canceled")
elif (m := re.search(r"workflows/([^/]+)/runs", u)):
    print(max([r["id"] for r in s["laeufe"] if r["wf"] == m[1]] or [0]))
elif (m := re.search(r"actions/runs/(\\d+)$", u)):
    r = lauf(m[1]); q = a[a.index("-q") + 1]
    print({".status": "completed", ".path": ".github/workflows/" + r["wf"], ".conclusion": "success" if r["erg"] == "gut" else "failure" if r["erg"] == "rot" else "cancelled"}[q])
''' % sys.executable
gut = schlecht = 0
def pruef(name, ok, info=""):
    global gut, schlecht
    if ok: gut += 1
    else: schlecht += 1; print("✗", name, info)
def spiele(laeufe, plan, lauf):
    with tempfile.TemporaryDirectory() as d:
        gh, stand = os.path.join(d, "gh"), os.path.join(d, "stand.json")
        open(gh, "w").write(FAKE); os.chmod(gh, 0o755)
        json.dump({"laeufe": [dict(zip(("id", "wf", "erg"), x)) for x in laeufe], "plan": plan, "starts": []}, open(stand, "w"))
        e = subprocess.run(["bash", os.path.join(HIER, "..", "werkzeuge", "nochmal.sh"), str(lauf)], capture_output=True, text=True, timeout=60,
                           env={**os.environ, "PATH": d + ":" + os.environ["PATH"], "FAKE_STAND": stand, "GITHUB_REPOSITORY": "x/y", "PAUSE": "0", "TAKT": "0"})
        return e.returncode, json.load(open(stand))["starts"], e.stdout + e.stderr
P, B, G = "pruefen.yml", "refresh.yml", "gesundheit.yml"
rc, st, aus = spiele([(1, P, "keiner")], {P: ["keiner", "gut"]}, 1)
pruef("Kein Rechner → wiederholt, bis es klappt, immer mit neuestem Stand", rc == 0 and st == [[P, "main"]] * 2, aus)
rc, st, aus = spiele([(1, P, "rot")], {}, 1); pruef("Test wirklich rot → nicht wiederholen", rc == 0 and not st, aus)
rc, st, aus = spiele([(1, P, "abgebrochen")], {}, 1); pruef("Von Hand abgebrochen → nicht wiederholen", rc == 0 and not st, aus)
rc, st, aus = spiele([(1, G, "keiner")], {}, 1); pruef("Nie ein Rechner → nach 5 Versuchen Schluss und Alarm", rc == 1 and len(st) == 5, aus)
rc, st, aus = spiele([(1, P, "keiner"), (2, P, "gut")], {}, 1); pruef("Neuerer Lauf war schon erfolgreich → nichts starten", rc == 0 and not st, aus)
rc, st, aus = spiele([(1, P, "keiner")], {P: ["rot"]}, 1); pruef("Wiederholung findet echten Fehler → Alarm, kein weiterer Versuch", rc == 1 and len(st) == 1, aus)
rc, st, aus = spiele([(1, P, "gut"), (2, B, "keiner")], {B: ["gut"], P: ["keiner", "gut"]}, 2)
pruef("Bullendaten: danach auch prüfen und veröffentlichen", rc == 0 and [x[0] for x in st] == [B, P, P], aus)
print(f"Nochmal versuchen: {gut} bestanden, {schlecht} fehlgeschlagen")
sys.exit(1 if schlecht else 0)
