#!/usr/bin/env python3
"""
Zentraler Abruf aller Bullenkataloge - mit Plausibilitätsprüfung.

Das ist der einzige Befehl, der für eine Aktualisierung nötig ist:

    python3 scraper/refresh.py

Was passiert:
  1. Jeder Firmen-Scraper wird einzeln gestartet.
  2. Das Ergebnis wird geprüft (gültiges JSON? genug Bullen? haben die
     Bullen überhaupt Zuchtwerte? nicht plötzlich die Hälfte weniger als
     beim letzten Mal?).
  3. Nur geprüfte Daten ersetzen die alten Dateien. Ist eine Quelle
     kaputt (Website umgebaut, Server weg), bleiben die alten Daten
     stehen - lieber leicht veraltet als leer oder falsch.
  4. docs/data/status.json bekommt für jede Quelle den Status. Die
     Web-App zeigt das oben an, damit ein stiller Ausfall auffällt.
  5. Ist mindestens eine Quelle kaputt, endet das Skript mit Exit-Code 1.
     In der GitHub Action färbt sich der Lauf dadurch rot; der Wächter
     (waechter.yml) versucht es täglich und mailt nach 2 Tagen.

Damit fällt auch der Fall auf, den man sonst übersieht: Die Website
antwortet noch, liefert aber plötzlich Bullen ohne Zuchtwerte.
"""
from __future__ import annotations

import json
import subprocess
import sys
import time
from datetime import date, datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRAPER_DIR = ROOT / "scraper"
DATA_DIR = ROOT / "data"
WEB_DATA_DIR = ROOT / "docs" / "data"

# Pro Quelle: Skript, Zieldatei, Mindestanzahl Bullen, Mindestanteil Bullen
# mit Gesamtzuchtwert. Die Mindestwerte liegen deutlich unter dem heutigen
# Stand - sie sollen "Website kaputt" erkennen, nicht normale Schwankung.
# Zeitlimits grosszuegig: seit die Einzelmerkmale (Strichlänge, Stärke,
# Melkbarkeit, Fruchtbarkeit) von den Bull-Detailseiten geholt werden, macht
# jeder Scraper ein bis zwei HTTP-Abrufe PRO BULLE - Prismagen z.B. rund 240.
# Lieber langsam durchlaufen als wegen Zeitüberschreitung fälschlich "kaputt".
SOURCES = [
    {"name": "WWS",       "script": "scrape_wws.py",       "file": "wws_bulls.json",       "min_bulls": 50, "min_scored": 0.8, "timeout": 1800},
    {"name": "Prismagen", "script": "scrape_prismagen.py", "file": "prismagen_bulls.json", "min_bulls": 50, "min_scored": 0.8, "timeout": 2400},
    {"name": "Semex",     "script": "scrape_semex.py",     "file": "semex_bulls.json",     "min_bulls": 20, "min_scored": 0.8, "timeout": 1800},
    {"name": "RBW",       "script": "scrape_rbw.py",       "file": "rbw_bulls.json",       "min_bulls": 50, "min_scored": 0.8, "timeout": 2400},
    {"name": "CRI",       "script": "scrape_cri.py",       "file": "cri_bulls.json",       "min_bulls": 40, "min_scored": 0.8, "timeout": 2400},
    # nur eine Auswahl (offen verlinkte Bullen), siehe scrape_aitotal.py
    {"name": "AI Total",  "script": "scrape_aitotal.py",   "file": "aitotal_bulls.json",   "min_bulls": 20, "min_scored": 0.8, "timeout": 1200},
]

# Ein Bulle "hat Zuchtwerte", wenn eines dieser Gesamtzuchtwert-Felder da ist.
# Jersey rechnet mit JPI, Braunvieh mit PPR statt TPI - sonst würde eine
# gesunde WWS-Liste fälschlich als kaputt gelten.
SCORE_FIELDS = ("rzg", "tpi", "JPI", "PPR", "nm_usd")


# Übliche Wertebereiche der Zuchtwerte. Liegen bei einer Quelle mehr als 5 % der
# Bullen in einem Merkmal außerhalb, ist die Website vermutlich umgebaut und die
# Spalten sind verrutscht (so geschehen bei Semex im Dez. 2026: SCS −2,5, Eiweiß-% 212 …).
# Dann bleiben die alten Daten stehen und der Lauf wird rot (Mail).
PLAUSIBEL = {
    "tpi": (1500, 4500), "nm_usd": (-800, 2000), "milch_lbs": (-2500, 4500), "fett_lbs": (-150, 250),
    "eiweiss_lbs": (-100, 150), "fett_pct": (-1.5, 1.5), "eiweiss_pct": (-0.8, 0.8), "scs": (2.2, 3.6),
    "dpr": (-6, 6), "ptat": (-4, 5), "pl": (-8, 12), "sce": (0.3, 8), "mbk": (4, 12),
    "milch_kg": (-2000, 3500), "rzg": (60, 170), "rzm": (60, 170), "rzs": (60, 170), "rzr": (60, 170),
    "rze": (60, 170), "rzn": (60, 170), "rzd": (60, 170), "rzkd": (60, 170),
    "kvd": (60, 170), "milking_speed": (60, 170), "mbk_st": (3, 14), "fi": (-6, 6), "ccr": (-9, 9),
}
MAX_UNPLAUSIBEL = 0.05


def bereinige(bulls) -> int:
    """Platzhalter-Nullen entfernen: Manche Kataloge zeigen 0, wenn ein Wert nicht
    veröffentlicht ist (z. B. „RZGesund 0“). Einen RZ, eine Melkbarkeit oder einen
    Kalbeverlauf von 0 gibt es nicht → als „kein Wert“ speichern. Gibt die Anzahl zurück."""
    n = 0
    for b in bulls if isinstance(bulls, list) else []:
        for k, v in list(b.items()):
            if v == 0 and not isinstance(v, bool) and ((k.startswith("rz") and k != "rzeuro") or k in ("mbk", "sce")):
                b[k] = None
                n += 1
    return n


def unplausibel(bulls) -> list[str]:
    """Merkmale, bei denen zu viele Werte außerhalb des üblichen Bereichs liegen."""
    probleme = []
    for feld, (lo, hi) in PLAUSIBEL.items():
        werte = [b[feld] for b in bulls if isinstance(b.get(feld), (int, float)) and not isinstance(b.get(feld), bool)]
        if not werte:
            continue
        aus = [v for v in werte if not lo <= v <= hi]
        if len(aus) > MAX_UNPLAUSIBEL * len(werte):
            probleme.append(f"{feld}: {len(aus)} von {len(werte)} außerhalb {lo}…{hi} (z. B. {aus[0]:g})")
    return probleme


def pruefe(bulls, quelle) -> tuple[bool, str]:
    """Plausibilitätsprüfung. Gibt (ok, Meldung) zurück."""
    if not isinstance(bulls, list):
        return False, "Antwort ist keine Liste"
    if len(bulls) < quelle["min_bulls"]:
        return False, f"nur {len(bulls)} Bullen (erwartet mindestens {quelle['min_bulls']}) - Website vermutlich umgebaut"

    ohne_namen = [b for b in bulls if not b.get("name")]
    if ohne_namen:
        return False, f"{len(ohne_namen)} Bullen ohne Namen"

    mit_zw = [b for b in bulls if any(b.get(f) is not None for f in SCORE_FIELDS)]
    anteil = len(mit_zw) / len(bulls)
    if anteil < quelle["min_scored"]:
        return False, (f"nur {len(mit_zw)} von {len(bulls)} Bullen haben einen Gesamtzuchtwert "
                       f"({anteil:.0%}) - Felder der Website haben sich vermutlich geändert")

    probleme = unplausibel(bulls)
    if probleme:
        return False, "unplausible Werte – Spalten vermutlich verrutscht: " + "; ".join(probleme)

    return True, f"{len(bulls)} Bullen, {anteil:.0%} mit Gesamtzuchtwert"


# Merkmale, nach denen die App Bullen bewertet
WERTE = ("milch_kg", "milch_lbs", "rzr", "dpr", "ccr", "rzs", "scs", "rzd", "mbk", "milking_speed",
         "staerke_de", "staerke_us", "strichlaenge_de", "strichlaenge_us")


def werteverlust(neu: list, alt: list) -> list[str]:
    """Merkmale, die vorher die meisten Bullen hatten und jetzt vielen fehlen. Dann ist die Website
    umgebaut oder war gestört → alte Daten bleiben stehen, statt Lücken zu veröffentlichen."""
    def anteil(bulls, feld):
        echte = [b for b in bulls if not b.get("nur_liste")]
        return sum(b.get(feld) is not None for b in echte) / len(echte) if echte else 0
    return [f"{f}: vorher {anteil(alt, f):.0%}, jetzt {anteil(neu, f):.0%}" for f in WERTE
            if anteil(alt, f) >= 0.5 and anteil(neu, f) < 0.7 * anteil(alt, f)]


def ergaenze_luecken(neu: list, alt: list) -> int:
    """War die Seite eines einzelnen Bullen gerade nicht lesbar, fehlen ihm Werte. Sind seine Gesamtzuchtwerte
    unverändert (= dieselbe Zuchtwertschätzung), gelten die Werte vom letzten Abruf weiter. Gibt die Zahl der Bullen zurück."""
    vorher = {b.get("id"): b for b in alt if b.get("id")}
    n = 0
    for b in neu:
        a = vorher.get(b.get("id"))
        gleich = a and any(b.get(f) is not None for f in SCORE_FIELDS) and all(a.get(f) == b.get(f) for f in SCORE_FIELDS + ("zws_datum",))
        fehlt = [f for f in WERTE if gleich and b.get(f) is None and a.get(f) is not None]
        for f in fehlt:
            b[f] = a[f]
        n += bool(fehlt)
    return n


def zaehle(bulls) -> int:
    """Bullen, die wirklich abgerufen wurden. Die von Hand gelieferte AI-Total-Liste zählt nicht:
    Wenn sie mit neuen Zuchtwerten wegfällt, ist das kein Einbruch."""
    return sum(1 for b in bulls if not b.get("nur_liste"))


def alte_anzahl(dateiname: str) -> int:
    pfad = DATA_DIR / dateiname
    if not pfad.exists():
        return 0
    try:
        return zaehle(json.loads(pfad.read_text(encoding="utf-8")))
    except Exception:
        return 0


MAX_BEHALTEN_TAGE = 120   # bis zur nächsten Zuchtwertschätzung, danach wären die Werte zu alt


def _deutsch(datum: str) -> str:
    j, m, t = (datum or "")[:10].split("-") if datum and len(datum) >= 10 else ("", "", "")
    return f"{t}.{m}.{j}" if j else "?"


def behalte_verschwundene(neu: list, alt: list, heute: str | None = None) -> int:
    """Verschwindet eine ganze Kategorie von der Website (z. B. WWS hat im Dez. 2026 die
    NxGen-Liste geleert), bleiben deren Bullen vom letzten Abruf stehen – mit Hinweis und
    höchstens MAX_BEHALTEN_TAGE lang. Kommt die Kategorie zurück, gelten wieder die neuen Daten.
    Gibt die Zahl der behaltenen Bullen zurück (hängt sie an `neu` an)."""
    import datetime as dt
    heute = dt.date.fromisoformat(heute) if heute else dt.date.today()
    kat = lambda b: b.get("kategorie_orig") or b.get("kategorie") or ""
    neue_kat = {kat(b) for b in neu}
    namen = {(b.get("name") or "").upper() for b in neu}
    behalten = 0
    for b in alt:
        k = kat(b)
        if not k or b.get("nur_liste") or k in neue_kat or (b.get("name") or "").upper() in namen:
            continue
        try:
            alter = (heute - dt.date.fromisoformat((b.get("stand") or "")[:10])).days
        except ValueError:
            continue
        if alter > MAX_BEHALTEN_TAGE:
            continue
        b = dict(b)
        b["kategorie_orig"] = k
        b["kategorie"] = f"{k} (Liste vom {_deutsch(b.get('stand'))})"
        b["hinweis"] = f"Bei der Firma gerade nicht mehr öffentlich gelistet – Werte vom {_deutsch(b.get('stand'))}"
        neu.append(b)
        behalten += 1
    return behalten


def alte_daten(dateiname: str) -> list:
    pfad = DATA_DIR / dateiname
    try:
        return json.loads(pfad.read_text(encoding="utf-8")) if pfad.exists() else []
    except Exception:
        return []


def hole_quelle(quelle) -> dict:
    """Startet einen Scraper und prüft das Ergebnis."""
    print(f"\n=== {quelle['name']} ===", flush=True)
    try:
        proc = subprocess.run(
            [sys.executable, str(SCRAPER_DIR / quelle["script"])],
            capture_output=True, text=True, timeout=quelle["timeout"],
        )
    except subprocess.TimeoutExpired:
        return {"ok": False, "meldung": f"Zeitüberschreitung nach {quelle['timeout']}s"}

    if proc.stderr.strip():
        print(proc.stderr.strip(), flush=True)
    if proc.returncode != 0:
        return {"ok": False, "meldung": f"Scraper-Fehler (Exit {proc.returncode}): {proc.stderr.strip()[-300:]}"}

    try:
        bulls = json.loads(proc.stdout)
    except json.JSONDecodeError as e:
        return {"ok": False, "meldung": f"Ergebnis ist kein gültiges JSON: {e}"}

    bereinige(bulls)
    ok, meldung = pruefe(bulls, quelle)
    if not ok:
        return {"ok": False, "meldung": meldung, "anzahl": len(bulls) if isinstance(bulls, list) else 0}

    # Starker Einbruch gegenüber dem letzten Stand = verdächtig
    vorher = alte_anzahl(quelle["file"])
    if vorher and zaehle(bulls) < vorher * 0.5:
        return {"ok": False, "anzahl": len(bulls),
                "meldung": f"Einbruch von {vorher} auf {len(bulls)} Bullen - alte Daten bleiben stehen"}

    alt = alte_daten(quelle["file"])
    if weg := werteverlust(bulls, alt):
        return {"ok": False, "anzahl": len(bulls),
                "meldung": "vielen Bullen fehlen Werte - alte Daten bleiben stehen: " + "; ".join(weg)}
    if n := ergaenze_luecken(bulls, alt):
        print(f"Hinweis: bei {n} Bullen fehlende Werte vom letzten Abruf übernommen", flush=True)

    # ganze Kategorie verschwunden (z. B. WWS NxGen)? -> letzte Werte behalten, mit Hinweis
    behalten = behalte_verschwundene(bulls, alt)
    if behalten:
        print(f"Hinweis: {behalten} Bullen aus verschwundenen Kategorien vom letzten Abruf behalten", flush=True)
        meldung += f" (+{behalten} vom letzten Abruf, Kategorie gerade nicht gelistet)"

    # geprüft -> übernehmen
    text = json.dumps(bulls, ensure_ascii=False, indent=2)
    (DATA_DIR / quelle["file"]).write_text(text, encoding="utf-8")
    WEB_DATA_DIR.mkdir(parents=True, exist_ok=True)
    (WEB_DATA_DIR / quelle["file"]).write_text(text, encoding="utf-8")

    staende = sorted({b.get("stand") for b in bulls if b.get("stand")})
    mit_strich = sum(1 for b in bulls if b.get("strichlaenge_de") is not None or b.get("strichlaenge_us") is not None)
    print(f"OK: {meldung}, {mit_strich} mit Strichlänge", flush=True)
    return {"ok": True, "meldung": meldung, "anzahl": len(bulls),
            "vorher": vorher, "stand": staende[-1] if staende else None,
            "mit_strichlaenge": mit_strich}


PAUSE_ZWEITER_VERSUCH = 120   # Sekunden


def hole_mit_wiederholung(quelle) -> dict:
    """Klappt eine Quelle nicht, nach einer Pause genau einmal wiederholen (kurze Störung der Website)."""
    ergebnis = hole_quelle(quelle)
    if not ergebnis["ok"] and "Zeitüberschreitung" not in ergebnis["meldung"]:
        print(f"{quelle['name']} fehlgeschlagen ({ergebnis['meldung']}) – zweiter Versuch …", flush=True)
        time.sleep(PAUSE_ZWEITER_VERSUCH)
        ergebnis = hole_quelle(quelle)
    return ergebnis


def main() -> int:
    nur = sys.argv[1:] or None  # z.B. "python3 refresh.py WWS RBW"
    status = {"lauf": datetime.now(timezone.utc).isoformat(timespec="seconds"),
              "datum": date.today().isoformat(), "quellen": {}}

    if nur:   # nur einzelne Quellen: Status der übrigen vom letzten Lauf behalten
        try:
            alt = json.loads((WEB_DATA_DIR / "status.json").read_text(encoding="utf-8"))
            status["quellen"] = {k: v for k, v in alt.get("quellen", {}).items() if k not in nur}
        except Exception:
            pass

    kaputt = [n for n, e in status["quellen"].items() if not e.get("ok")]
    for quelle in SOURCES:
        if nur and quelle["name"] not in nur:
            continue
        ergebnis = hole_mit_wiederholung(quelle)
        status["quellen"][quelle["name"]] = ergebnis
        if not ergebnis["ok"]:
            kaputt.append(quelle["name"])
            print(f"FEHLER {quelle['name']}: {ergebnis['meldung']}", file=sys.stderr, flush=True)

    status["alles_ok"] = not kaputt
    status["kaputte_quellen"] = kaputt
    WEB_DATA_DIR.mkdir(parents=True, exist_ok=True)
    (WEB_DATA_DIR / "status.json").write_text(
        json.dumps(status, ensure_ascii=False, indent=2), encoding="utf-8")

    print("\n" + "=" * 50)
    for name, e in status["quellen"].items():
        print(f"{'OK  ' if e['ok'] else 'FEHL'} {name:<10} {e['meldung']}")

    if kaputt:
        print(f"\n{len(kaputt)} Quelle(n) kaputt: {', '.join(kaputt)}", file=sys.stderr)
        print("Alte Daten dieser Quellen bleiben unverändert stehen.", file=sys.stderr)
        return 1
    print("\nAlle Quellen erfolgreich aktualisiert.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
