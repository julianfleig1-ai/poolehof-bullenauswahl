#!/usr/bin/env python3
# Test für den Abruf der Bullenkataloge (nur erfundene Bullen bzw. die öffentlichen Katalogdaten
# aus docs/data). Aufruf: python3 test/abruf_test.py   (braucht beautifulsoup4)
# Prüft: Semex-Spalten werden an der Überschrift erkannt (auch in anderer Reihenfolge),
# verrutschte/unplausible Werte werden abgelehnt, Platzhalter-Nullen werden zu „kein Wert“.
import copy, json, random, sys
from pathlib import Path

R = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(R / "scraper"))
import refresh
import scrape_semex

ok = fehler = 0
def pruef(name, bedingung, info=""):
    global ok, fehler
    if bedingung:
        ok += 1
    else:
        fehler += 1
        print(f"  ✗ {name}" + (f" → {info}" if info else ""))

# --- Semex: Spalten nach Überschrift -------------------------------------
def semex_html(labels, zeilen):
    kopf = "".join(f'<td><span class="tooltiptext">{l}</span>{l}</td>' for l in labels)
    daten = "".join("<tr>" + "".join(f"<td>{z}</td>" for z in zeile) + "</tr>" for zeile in zeilen)
    return f'<table><tr><td>PROVEN - CATALOGUE</td></tr><tr>{kopf}</tr>{daten}</table>'

LABELS = ["Semen Code", "Semen Code", "TPI", "NM$", "DWP$", "", "Immunity", "Calf Immunity", "Robot Index", "",
          "Milk", "Combined Fat & Protein", "Fat", "%Fat", "Protein", "%Prot", "", "PTAT", "Udder Composite",
          "Feet & Legs Composite", "", "Productive Life", "Daughter Pregnancy Rate", "Sire Calving Ease",
          "Somatic Cell Score", "", "Beta Casein", "Kappa Casein", "Sire", "Maternal Grand Sire"]
WERTE = {"Semen Code": None, "TPI": "3343M", "NM$": "905", "DWP$": "1001", "Immunity": "106", "Calf Immunity": "102",
         "Robot Index": "98", "Milk": "1007", "Combined Fat & Protein": "140", "Fat": "85", "%Fat": "0.16", "Protein": "55",
         "%Prot": "0.08", "PTAT": "0.72", "Udder Composite": "0.19", "Feet & Legs Composite": "0.12", "Productive Life": "4.4",
         "Daughter Pregnancy Rate": "0.6", "Sire Calving Ease": "1.5", "Somatic Cell Score": "2.72", "Beta Casein": "A1A2",
         "Kappa Casein": "AB", "Sire": "TESTVATER", "Maternal Grand Sire": "TESTMV", "": ""}
def zeile(labels):
    return ["0200HO99999", "TESTBULLETESTBULLE"] + [WERTE[l] for l in labels[2:]] + [""]

erwartet = {"name": "TESTBULLE", "tpi": 3343.0, "milch_lbs": 1007.0, "fett_lbs": 85.0, "eiweiss_lbs": 55.0, "fett_pct": 0.16,
            "eiweiss_pct": 0.08, "ptat": 0.72, "pl": 4.4, "dpr": 0.6, "sce": 1.5, "scs": 2.72, "vater": "TESTVATER", "mv": "TESTMV",
            "immunity": 106.0}
b = scrape_semex.parse(semex_html(LABELS, [zeile(LABELS)]), "Test")
pruef("Semex: Seite wie Dez. 2026 richtig gelesen", len(b) == 1 and all(b[0].get(k) == v for k, v in erwartet.items()),
      json.dumps(b[0] if b else None, ensure_ascii=False))
# andere Reihenfolge (z. B. neue Spalten vorne) → trotzdem richtig
umgestellt = LABELS[:2] + list(reversed(LABELS[2:]))
b = scrape_semex.parse(semex_html(umgestellt, [zeile(umgestellt)]), "Test")
pruef("Semex: Spalten in anderer Reihenfolge trotzdem richtig", len(b) == 1 and all(b[0].get(k) == v for k, v in erwartet.items()),
      json.dumps(b[0] if b else None, ensure_ascii=False))
# Pflichtspalte fehlt → nichts liefern (alte Daten bleiben)
ohne = [l for l in LABELS if l != "Somatic Cell Score"]
pruef("Semex: fehlt SCS-Spalte → keine Daten statt falscher", scrape_semex.parse(semex_html(ohne, [zeile(ohne)]), "Test") == [])

# --- Plausibilität ------------------------------------------------------
QUELLE = {"name": "Test", "min_bulls": 20, "min_scored": 0.8}
for datei in ["wws_bulls.json", "prismagen_bulls.json", "rbw_bulls.json", "cri_bulls.json", "semex_bulls.json"]:
    pfad = R / "docs" / "data" / datei
    if not pfad.exists():
        continue
    daten = json.loads(pfad.read_text(encoding="utf-8"))
    refresh.bereinige(daten)
    gut, meldung = refresh.pruefe(daten, QUELLE)
    pruef(f"Aktueller Katalog {datei} ist plausibel", gut, meldung)
wws = json.loads((R / "docs" / "data" / "wws_bulls.json").read_text(encoding="utf-8"))
kaputt = copy.deepcopy(wws)
random.seed(1)
for x in kaputt:   # wie die verrutschte Semex-Liste: SCS bekommt Werte einer anderen Spalte
    x["scs"] = round(random.uniform(-2.5, 2.0), 2)
gut, meldung = refresh.pruefe(kaputt, QUELLE)
pruef("Verrutschte Spalten (SCS −2,5…2) werden abgelehnt", not gut and "scs" in meldung, meldung)
einzeln = copy.deepcopy(wws); einzeln[0]["scs"] = 9.9
pruef("Ein einzelner Ausreißer stoppt den Abruf nicht", refresh.pruefe(einzeln, QUELLE)[0])

# --- Platzhalter-Nullen ---------------------------------------------------
probe = [{"name": "X", "rzgesund": 0.0, "rzeuterfit": 0, "mbk": 0.0, "sce": 0.0, "rzeuro": 0.0, "ptat": 0.0, "dpr": 0.0, "rzg": 120.0}]
n = refresh.bereinige(probe)
pruef("0 bei RZ/Melkbarkeit/SCE = kein Wert; echte Nullen (RZ€, PTAT, DPR) bleiben",
      n == 4 and probe[0]["rzgesund"] is None and probe[0]["mbk"] is None and probe[0]["sce"] is None and
      probe[0]["rzeuro"] == 0 and probe[0]["ptat"] == 0 and probe[0]["dpr"] == 0 and probe[0]["rzg"] == 120, json.dumps(probe))

# --- Ganze Kategorie verschwindet (WWS NxGen, Dez. 2026) ------------------
alt = [{"name": "A", "kategorie": "Holstein Genomisch", "stand": "2026-12-07", "tpi": 3000},
       {"name": "NX1", "kategorie": "NxGen", "stand": "2026-12-07", "tpi": 3500},
       {"name": "NX2", "kategorie": "NxGen", "stand": "2026-12-07", "tpi": 3400},
       {"name": "UMZUG", "kategorie": "NxGen", "stand": "2026-12-07", "tpi": 3300}]
neu = [{"name": "A", "kategorie": "Holstein Genomisch", "stand": "2026-12-13", "tpi": 3010},
       {"name": "Umzug", "kategorie": "Holstein Genomisch", "stand": "2026-12-13", "tpi": 3310}]
n = refresh.behalte_verschwundene(neu, copy.deepcopy(alt), heute="2026-12-13")
nx = [b for b in neu if b.get("kategorie_orig") == "NxGen"]
pruef("Verschwundene Kategorie: Bullen bleiben mit Hinweis + Stand, schon neu gelistete nicht doppelt",
      n == 2 and len(neu) == 4 and {b["name"] for b in nx} == {"NX1", "NX2"} and all("07.12.2026" in b["kategorie"] and "nicht mehr" in b["hinweis"] for b in nx), json.dumps(neu))
neu2 = [{"name": "A", "kategorie": "Holstein Genomisch", "stand": "2026-12-20"}]
pruef("Beim nächsten Abruf weiter behalten (Kategorie wird am Original erkannt)", refresh.behalte_verschwundene(neu2, copy.deepcopy(neu), heute="2026-12-20") == 2)
neu3 = [{"name": "A", "kategorie": "Holstein Genomisch", "stand": "2027-05-01"}]
pruef("Nach 120 Tagen nicht mehr behalten (Werte zu alt)", refresh.behalte_verschwundene(neu3, copy.deepcopy(neu), heute="2027-05-01") == 0)
neu4 = [{"name": "A", "kategorie": "Holstein Genomisch", "stand": "2026-12-20"}, {"name": "NX9", "kategorie": "NxGen", "stand": "2026-12-20"}]
pruef("Kategorie wieder da: nur neue Daten", refresh.behalte_verschwundene(neu4, copy.deepcopy(neu), heute="2026-12-20") == 0 and len(neu4) == 2)

print(f"Abruf: {ok} bestanden, {fehler} fehlgeschlagen")
sys.exit(1 if fehler else 0)
