#!/usr/bin/env python3
"""Prüft den Wächter: werkzeuge/nochmal.sh (nachgebautes GitHub, kein Netz) und werkzeuge/alarm.py."""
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
def spiele(laeufe, plan, wf):
    with tempfile.TemporaryDirectory() as d:
        gh, stand = os.path.join(d, "gh"), os.path.join(d, "stand.json")
        open(gh, "w").write(FAKE); os.chmod(gh, 0o755)
        json.dump({"laeufe": [dict(zip(("id", "wf", "erg"), x)) for x in laeufe], "plan": plan, "starts": []}, open(stand, "w"))
        e = subprocess.run(["bash", os.path.join(HIER, "..", "werkzeuge", "nochmal.sh"), wf], capture_output=True, text=True, timeout=60,
                           env={**os.environ, "PATH": d + ":" + os.environ["PATH"], "FAKE_STAND": stand, "GITHUB_REPOSITORY": "x/y", "PAUSE": "0", "TAKT": "0"})
        return e.returncode, json.load(open(stand))["starts"], e.stdout + e.stderr
P, B, G = "pruefen.yml", "refresh.yml", "gesundheit.yml"
rc, st, aus = spiele([(1, P, "gut")], {P: ["gut"]}, P); pruef("Startet den Ablauf einmal, immer mit neuestem Stand", rc == 0 and st == [[P, "main"]], aus)
rc, st, aus = spiele([(1, P, "gut")], {P: ["keiner", "keiner", "gut"]}, P); pruef("Kein Rechner → wiederholt, bis es klappt", rc == 0 and st == [[P, "main"]] * 3, aus)
rc, st, aus = spiele([(1, P, "gut")], {P: ["rot"]}, P); pruef("Test wirklich rot → nicht sofort wiederholen", rc == 1 and len(st) == 1, aus)
rc, st, aus = spiele([(1, G, "gut")], {}, G); pruef("Nie ein Rechner → nach 4 Versuchen Schluss für heute", rc == 1 and len(st) == 4, aus)
rc, st, aus = spiele([(1, P, "gut"), (2, B, "gut")], {B: ["keiner", "gut"], P: ["keiner", "gut"]}, B)
pruef("Bullendaten: danach auch prüfen und veröffentlichen", rc == 0 and [x[0] for x in st] == [B, B, P, P], aus)
rc, st, aus = spiele([(1, P, "gut"), (2, B, "gut")], {B: ["rot"], P: ["gut"]}, B)
pruef("Eine Quelle kaputt: die heilen Quellen gehen trotzdem live", rc == 1 and [x[0] for x in st] == [B, P], aus)

# --- Wann kommt eine E-Mail? ---
sys.path.insert(0, os.path.join(HIER, "..", "werkzeuge"))
import alarm
from datetime import datetime, timedelta, timezone
MO = datetime(2026, 12, 28, 14, 0, tzinfo=timezone.utc)   # ein Montag
def L(*x): return [{"created_at": (MO + timedelta(hours=h)).strftime("%Y-%m-%dT%H:%M:%SZ"), "conclusion": c} for h, c in sorted(x, reverse=True)]
def mail(laeufe, stunde, alarme=(), hoechstens=None):
    jetzt = MO + timedelta(hours=stunde); seit = alarm.kaputt_seit(laeufe, hoechstens)
    return alarm.melden(seit, jetzt, [MO + timedelta(hours=a) for a in alarme])
pruef("Alles gut → keine Mail", not mail(L((-24, "success"), (0, "success")), 1))
pruef("1. Tag kaputt (auch nach allen Wiederholungen) → keine Mail", not mail(L((-24, "success"), (0, "failure"), (1, "failure"), (3, "cancelled")), 6))
pruef("1. Tag kaputt, Wiederholung klappt → keine Mail, zählt nicht für morgen", not mail(L((0, "failure"), (1, "success"), (24, "failure")), 25))
pruef("2 Tage hintereinander kaputt → Mail", mail(L((-24, "success"), (0, "failure"), (24, "cancelled")), 25))
pruef("Tag dazwischen gut → keine Mail", not mail(L((0, "failure"), (24, "success"), (48, "failure")), 49))
pruef("Schon gemeldet → nicht jeden Tag wieder", not mail(L((-24, "success"), (0, "failure"), (48, "failure")), 49, [25]))
pruef("Nach einer Woche immer noch kaputt → erinnern", mail(L((-24, "success"), (0, "failure"), (192, "failure")), 193, [25]))
pruef("Neues Problem kurz nach einer anderen Mail wird trotzdem gemeldet", mail(L((0, "success"), (24, "failure"), (48, "failure")), 49, [25]))
pruef("Läuft gar nicht mehr (kein Lauf seit Tagen) → Mail", mail(L((-24 * 5, "success")), 0, (), timedelta(days=3)) and not mail(L((-24, "success")), 0, (), timedelta(days=3)))
gut_, rot_ = L((-1, "success")), L((-30, "success"), (-1, "failure"))
DI = MO + timedelta(days=1)
pruef("Bullendaten: montags fällig, dienstags nicht", alarm.faellig(gut_, gut_, MO) == B and alarm.faellig(gut_, gut_, DI) == "")
pruef("Bullendaten: nach Fehlschlag täglich, nach verpasstem Montag nachholen", alarm.faellig(rot_, gut_, DI) == B and alarm.faellig(L((-24 * 7, "success")), gut_, DI) == B)
pruef("Veröffentlichen hat nicht geklappt → am nächsten Tag nochmal", alarm.faellig(gut_, rot_, DI) == P)
print(f"Wächter: {gut} bestanden, {schlecht} fehlgeschlagen")
sys.exit(1 if schlecht else 0)
