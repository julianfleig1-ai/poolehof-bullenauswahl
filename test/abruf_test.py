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
import scrape_aitotal
import scrape_prismagen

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

# --- AI Total: Datenblatt (erfundener Bulle) -------------------------------
def zeile_at(titel, kurz, wert):
    return f'<div class="eb2-body_table_content_element"><div>{titel} <strong>{kurz}</strong></div><div>{wert}</div></div>'
def linear_at(titel, wert):
    return f'<tr><td class="eb2-exterieur--title">{titel}</td><td class="eb2-exterieur--value">{wert}</td></tr>'
def blatt_at(name="Testbulle Red", tpi="+3111", stand="12/2026"):
    return f'''<span class="eb2-head_name"> {name} </span><span class="eb2-head_name_long"><span>Xy {name}</span></span>
<div class="eb2-head_rowelement"><span>NAAB</span> 999HO00001 </div><div class="eb2-head_rowelement"><span>Kappa Casein:</span> BB </div>
<div class="eb2-head-pedigree_line"><div class="eb2-head-pedigree_text">Sire</div><span><strong>Testvater</strong></span></div>
<div class="eb2-head-pedigree_line"><div class="eb2-head-pedigree_text">MGS</div><span><strong>Testmv</strong></span></div>
<div class="eb2-body_cdcb"><span>CDCB Genetics Evaluation</span> <span>({stand})</span><strong>GTPI {tpi}</strong></div>
<div class="eb2-body_production"><div class="eb2-body_table_header">Production Rel. 80% <strong>Net Merit $</strong> -25</div>''' + "".join([
        zeile_at("", "PTAM", "-139").replace("</strong>", "</strong> (Milk)"), zeile_at("", "Fat", "+0.1% / +20"), zeile_at("", "Protein", "-0.05% / -9"),
        zeile_at("Dairy Wellness Profit", "DWP$", ""), zeile_at("Sire Calving Ease", "SCE", "+1.2%"), 
        zeile_at("Fertility Index", "FI", "+2.7"), zeile_at("Daughter Pregnancy Rate", "DPR", "+1.0"), zeile_at("Somatic Cell Score", "SCS", "2.78"),
        '<div class="eb2-body_table_content_element_full_row"><div>Milking Speed</div><div>104</div></div>']) + '</div><div class="eb2-body_type"><div class="eb2-body_table_header">Type Rel. 79% <strong>PTAT</strong> +0.86</div></div>' + "<table>" + linear_at("Strength", "-0.17") + linear_at("Teat Length", "+0.11") + "</table>"
b = scrape_aitotal.parse(blatt_at())
soll = {"name": "Testbulle Red", "farbe": "Rotbunt", "naab": "999HO00001", "kappa_casein": "BB", "vater": "Testvater", "mv": "Testmv", "tpi": 3111.0, "nm_usd": -25.0,
        "milch_lbs": -139.0, "fett_pct": 0.1, "fett_lbs": 20.0, "eiweiss_pct": -0.05, "eiweiss_lbs": -9.0, "sce": 1.2, "ptat": 0.86, "dpr": 1.0,
        "scs": 2.78, "rzd": 104.0, "staerke_us": -0.17, "strichlaenge_us": 0.11, "zws_datum": "2026-12-01"}
pruef("AI Total: Datenblatt richtig gelesen (DPR ist nicht der Fruchtbarkeits-Index)", b and all(b.get(k) == v for k, v in soll.items()), json.dumps(b, ensure_ascii=False))
pruef("AI Total: Seite ohne Bulle oder ohne TPI → nichts", scrape_aitotal.parse("<h1>Holstein</h1>") is None and scrape_aitotal.parse(blatt_at(tpi="")) is None)
pruef("AI Total: veraltete Zuchtwerte fliegen raus", [x["name"] for x in scrape_aitotal.nur_neueste([scrape_aitotal.parse(blatt_at("Neu")), scrape_aitotal.parse(blatt_at("Alt", stand="8/2026"))])] == ["Neu"])
pruef("AI Total: fehlt ein Pflichtwert (z. B. PTAT) → Abruf wird abgelehnt", scrape_aitotal.fehlende_felder([b]) == [] and scrape_aitotal.fehlende_felder([{k: v for k, v in b.items() if k != "ptat"}]) == ["ptat"])
pruef("AI Total: findet nur Holstein-Links", scrape_aitotal.bullen_links('<a href="en/bulls/holstein/test-red-77.html?id=12&amp;type=easybull"><a href="nl/stieren/holstein-nvi/dr.-x-360.html?id=34&x"><a href="en/bulls/jersey/j-84.html?id=56&x">') == {"12": "test-red", "34": "dr.-x"})

# --- AI Total: von Hand übernommene Liste ---------------------------------
LISTE = {"stand": "2026-12-29", "zws_datum": "2026-12-01", "bullen": [
    {"name": "Testbulle Red", "naab": "999HO00001", "tpi": 1.0, "milch_lbs": 1.0},
    {"name": "Listentest Red", "naab": "999HO00002", "tpi": 3300.0, "nm_usd": 900.0, "milch_lbs": 1600.0, "ptat": 1.0},
    {"name": "Fern - Non EU", "naab": "999HO00003", "tpi": 3200.0, "milch_lbs": -5.0}]}
nl = scrape_aitotal.aus_liste([b], LISTE)
pruef("AI-Total-Liste: Bulle mit Datenblatt wird nicht doppelt aufgenommen", [x["naab"] for x in nl] == ["999HO00002", "999HO00003"], nl)
pruef("AI-Total-Liste: nur Leistungswerte, nichts dazuerfunden", nl[0]["tpi"] == 3300 and nl[0]["nur_liste"] and not any(k in nl[0] for k in ("scs", "dpr", "rzd", "staerke_us", "strichlaenge_us")) and "Nur Leistungswerte" in nl[0]["hinweis"])
pruef("AI-Total-Liste: Non EU wird erklärt", "nicht für die EU" in nl[1]["hinweis"] and "nicht für die EU" not in nl[0]["hinweis"])
hand = scrape_aitotal.aus_liste([b], {**LISTE, "bullen": [{"name": "Hand", "naab": "999HO00004", "tpi": 3000.0, "blatt": {"scs": 2.9, "rzd": 99.0, "staerke_us": .1, "strichlaenge_us": -.6}}]})[0]
pruef("AI-Total-Liste: von Hand abgelesenes Datenblatt, fehlender Wert wird genannt", hand["scs"] == 2.9 and "dpr" not in hand and not hand["vollstaendig"] and hand["hinweis"] == "Fruchtbarkeit bitte im Datenblatt nachsehen", hand)
pruef("AI-Total-Liste: gibt es neuere Zuchtwerte, fällt die alte Liste weg", scrape_aitotal.aus_liste([{**b, "zws_datum": "2027-04-01"}], LISTE) == [])
pruef("Wegfallende Liste: kein Fehlalarm und nicht als „nicht mehr gelistet“ behalten", refresh.zaehle([b] + nl) == 1 and refresh.behalte_verschwundene([{"name": "Neu", "kategorie": "AI Total"}], nl, "2027-01-05") == 0)
echte = json.loads((R / "scraper" / "aitotal_liste.json").read_text(encoding="utf-8"))["bullen"]
def rechenprobe(e):   # Fett- und Eiweißmenge müssen zu Milch und Prozent passen → findet falsch gelesene Ziffern
    return all(abs(e["milch_lbs"] * f + e[p] * (272 + .01 * e["milch_lbs"]) - e[m]) <= 4 for p, m, f in (("fett_pct", "fett_lbs", .0407), ("eiweiss_pct", "eiweiss_lbs", .0325)))
pruef("AI-Total-Liste: jede Zeile besteht die Rechenprobe, TPI absteigend, keine doppelt", len(echte) > 150 and all(map(rechenprobe, echte)) and [e["tpi"] for e in echte] == sorted((e["tpi"] for e in echte), reverse=True) and len({e["naab"] for e in echte}) == len(echte), [e["name"] for e in echte if not rechenprobe(e)])
nachname = {x["naab"].replace(" ", ""): x for x in json.loads((R / "docs" / "data" / "aitotal_bulls.json").read_text(encoding="utf-8")) if not x.get("nur_liste") and x.get("naab")}
anders = [(e["name"], k) for e in echte if e["naab"] in nachname and nachname[e["naab"]]["zws_datum"] == "2026-12-01" for k in scrape_aitotal.LISTEN_FELDER if k in nachname[e["naab"]] and abs(nachname[e["naab"]][k] - e[k]) > .006]
pruef("AI-Total-Liste stimmt mit den Datenblättern überein", not anders, anders)

# --- Prismagen: Detailseite (erfundene Werte) ------------------------------
def pr(**w):
    return "<table>" + "".join(f'<tr><th>{l}</th><td>X</td><td><span class="w-post-elm-value">{v}</span></td></tr>' for l, v in w.items()) + "</table>"
us = scrape_prismagen.lies_detail(pr(Zellzahl="2.84", Fruchtbarkeitsindex="1.2", Melkbarkeit="107", Stärke="0.51", Strichlänge="-0.50"), "us")
de = scrape_prismagen.lies_detail(pr(Zellzahl="104", Fruchtbarkeit="111", Melkbarkeit="112", Stärke="110", Strichlänge="80"), "de")
pruef("Prismagen: Fruchtbarkeitsindex ist FI, nie DPR", us == {"scs": 2.84, "fi": 1.2, "milking_speed": 107.0, "staerke_us": .51, "strichlaenge_us": -.5}, us)
pruef("Prismagen: deutsche Seite → RZR, RZD, RZS", de == {"rzs": 104.0, "rzr": 111.0, "rzd": 112.0, "staerke_de": 110.0, "strichlaenge_de": 80.0}, de)
x = {"tpi": 3089.0, "scs": 2.84}; scrape_prismagen.ergaenze(x, de, us, True)
pruef("Prismagen: US-Bulle bekommt RZR und RZD dazu, bleibt sonst auf der US-Skala", x["rzr"] == 111 and x["rzd"] == 112 and not any(k in x for k in ("dpr", "rzs", "staerke_de", "strichlaenge_de")) and x["staerke_us"] == .51, x)
x = {"tpi": 3400.0}; scrape_prismagen.ergaenze(x, scrape_prismagen.lies_detail(pr(Fruchtbarkeit="0", Melkbarkeit="0"), "de"), us, True)
pruef("Prismagen: ohne deutschen Wert keine Fruchtbarkeit, Melkbarkeit aus der US-Seite", "rzr" not in x and "dpr" not in x and x["rzd"] == 107, x)
pruef("Prismagen: Mbk (lbs/min) landet nicht im MBK-Kriterium", scrape_prismagen.US_MAP["Mbk"] == "mbk_st")

# --- Plausibilität ------------------------------------------------------
QUELLE = {"name": "Test", "min_bulls": 20, "min_scored": 0.8}
for datei in ["wws_bulls.json", "prismagen_bulls.json", "rbw_bulls.json", "cri_bulls.json", "semex_bulls.json", "aitotal_bulls.json"]:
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

# --- Zuverlässigkeit: Wiederholen, Lücken, umgebaute Seiten --------------------
import io, tempfile, urllib.error
import netz
class Antwort(io.BytesIO):
    def __enter__(self): return self
    def __exit__(self, *a): pass
def netz_spielt(*folge):
    """urlopen nachgebaut: Fehler werden geworfen, Texte geliefert. Gibt (Ergebnis oder Fehler, Zahl der Versuche) zurück."""
    folge, n, echt, stumm = list(folge), [0], netz.urllib.request.urlopen, sys.stderr
    def urlopen(req, timeout):
        n[0] += 1; x = folge.pop(0)
        if isinstance(x, Exception): raise x
        return Antwort(x.encode())
    netz.urllib.request.urlopen, sys.stderr = urlopen, io.StringIO()
    try: return netz.hole("http://test", pause=0), n[0]
    except Exception as e: return e, n[0]
    finally: netz.urllib.request.urlopen, sys.stderr = echt, stumm
pruef("Netz: kurzer Aussetzer → nochmal versucht", netz_spielt(TimeoutError(), OSError(), "Seite") == ("Seite", 3))
pruef("Netz: dreimal gescheitert → Fehler, nicht still leer", isinstance(netz_spielt(OSError(), OSError(), OSError())[0], OSError))
e404 = lambda: urllib.error.HTTPError("http://test", 404, "weg", {}, None)
pruef("Netz: gelöschte Seite wird nicht sinnlos wiederholt", netz_spielt(e404(), "x")[1] == 1)

vor = [{"id": str(i), "tpi": 3000 + i, "zws_datum": "2026-12-01", "scs": 2.8, "dpr": 1.0, "strichlaenge_us": .1} for i in range(10)]
jetzt = copy.deepcopy(vor); del jetzt[3]["scs"]; del jetzt[4]["dpr"]; jetzt[4]["tpi"] = 3100; jetzt[5]["zws_datum"] = "2027-04-01"; jetzt[5]["scs"] = None
pruef("Lücke: Wert vom letzten Abruf gilt weiter, aber nur bei gleicher Zuchtwertschätzung",
      refresh.ergaenze_luecken(jetzt, vor) == 1 and jetzt[3]["scs"] == 2.8 and "dpr" not in jetzt[4] and jetzt[5]["scs"] is None, jetzt[3:6])
pruef("Lücke: unbekannter Bulle bekommt nichts Fremdes", refresh.ergaenze_luecken([{"id": "neu", "tpi": 3003}], vor) == 0)
pruef("Umbau: fehlt ein Merkmal plötzlich vielen Bullen → abgelehnt", [x[:3] for x in refresh.werteverlust([{k: v for k, v in b.items() if k != "scs"} for b in vor], vor)] == ["scs"])
pruef("Umbau: einzelne Lücken, neue Quelle oder reine Listen-Bullen sind kein Alarm",
      not refresh.werteverlust(jetzt, vor) and not refresh.werteverlust(vor, []) and not refresh.werteverlust(vor + [{"nur_liste": True}] * 30, vor))

def spiele(*ergebnisse):
    folge, echt = list(ergebnisse), (refresh.hole_quelle, refresh.PAUSE_ZWEITER_VERSUCH, sys.stdout)
    refresh.hole_quelle, refresh.PAUSE_ZWEITER_VERSUCH, sys.stdout = (lambda q: folge.pop(0)), 0, io.StringIO()
    try: return refresh.hole_mit_wiederholung({"name": "Test"}), len(folge)
    finally: refresh.hole_quelle, refresh.PAUSE_ZWEITER_VERSUCH, sys.stdout = echt
gut_, rot_ = {"ok": True, "meldung": ""}, {"ok": False, "meldung": "Scraper-Fehler"}
pruef("Quelle gestört: genau ein zweiter Versuch, dann zählt das Ergebnis", spiele(rot_, gut_, gut_) == (gut_, 1) and spiele(rot_, rot_, gut_) == (rot_, 1) and spiele(gut_, rot_) == (gut_, 1))

echt_nummern = scrape_aitotal.NUMMERN
with tempfile.TemporaryDirectory() as d:
    sys.path.insert(0, str(R / "werkzeuge")); import aitotal_nummern
    scrape_aitotal.NUMMERN = Path(d) / "n.json"; scrape_aitotal.merke_nummern({"12": "alt"})
    (Path(d) / "s.html").write_text('<a href="https://www.ai-total.com/en/bulls/holstein/neu-red-77.html?id=9&amp;type=x">Neu</a>')
    sys.argv, stumm = ["x", d + "/s.html"], sys.stdout; sys.stdout = io.StringIO(); aitotal_nummern.main(); sys.stdout = stumm
    pruef("AI Total: kopierte Liste ergänzt die bekannten Bullen, keiner geht verloren", json.loads(scrape_aitotal.NUMMERN.read_text()) == {"9": "neu-red", "12": "alt"})
scrape_aitotal.NUMMERN = echt_nummern
bekannt = json.loads(echt_nummern.read_text(encoding="utf-8"))
pruef("AI Total: alle Bullen mit Datenblatt sind gemerkt", len(bekannt) >= 40 and all(x["spe_intnr"] in bekannt for x in json.loads((R / "docs" / "data" / "aitotal_bulls.json").read_text(encoding="utf-8")) if not x.get("nur_liste")))

print(f"Abruf: {ok} bestanden, {fehler} fehlgeschlagen")
sys.exit(1 if fehler else 0)
