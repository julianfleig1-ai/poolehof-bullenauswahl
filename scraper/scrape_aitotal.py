#!/usr/bin/env python3
"""
AI Total (Niederlande) – Holstein-Bullen mit amerikanischen Zuchtwerten.

Die komplette Bullenliste der Website ist gegen automatischen Abruf geschützt
(AltCha). Dieser Schutz wird hier bewusst NICHT angefasst. Offen lesbar sind
dagegen die Datenblätter der einzelnen Bullen und die Neuigkeiten-Seiten, auf
denen AI Total seine Bullen verlinkt. Daraus entsteht eine AUSWAHL, nicht das
ganze Angebot:

  1. Startseiten + Neuigkeiten (.com und .nl) nach verlinkten Holstein-Bullen durchsuchen
  2. dazu alle Bullen vom letzten Abruf (rutscht eine Meldung raus, bleibt der Bulle)
  3. von jedem das Datenblatt lesen – nur Bullen mit der neuesten Zuchtwertschätzung zählen

Aufruf:
    python3 scrape_aitotal.py > ../data/aitotal_bulls.json
"""
from __future__ import annotations

import json
import re
import sys
import time
from datetime import date
from pathlib import Path

from bs4 import BeautifulSoup

from easybull_common import _fetch

FIRMA = "AI Total"
QUELLE_URL = "https://www.ai-total.com/en/bulls/holstein-77.html"
START = [
    ("https://www.ai-total.com/", ["", "en/news-6.html"], r"en/news/"),
    ("https://www.ai-total.nl/", ["", "nl/nieuws-352.html"], r"nl/nieuws/"),
]
ALT = Path(__file__).resolve().parent.parent / "data" / "aitotal_bulls.json"

# Kürzel auf dem Datenblatt -> unser Feld (Kürzel stehen dort fett)
FELDER = {"PTAM": "milch_lbs", "SCE": "sce", "UDC": "udc", "FLC": "flc",
          "DPR": "dpr", "SCS": "scs", "PL": "pl"}
PFLICHT = ("nm_usd", "milch_lbs", "ptat", "scs", "dpr", "strichlaenge_us", "staerke_us")
LINEAR = {"Strength": "staerke_us", "Teat Length": "strichlaenge_us", "Stature": "groesse_us"}


def zahl(text):
    m = re.search(r"[-+]?\d+(?:[.,]\d+)?", (text or "").replace("−", "-"))
    return float(m.group().replace(",", ".")) if m else None


def bullen_links(html: str) -> dict[str, str]:
    """{Nummer: Kurzname} aller verlinkten Holstein-Bullen einer Seite."""
    treffer = re.findall(r'href="[^"]*?/holstein(?:-nvi|-tpi)?/([^"/?]+)-\d+\.html\?id=(\d+)', html)
    return {nr: name for name, nr in treffer}


def datenblatt_url(nr: str, kurz: str) -> str:
    return f"https://www.ai-total.com/en/bulls/holstein/{kurz}-77.html?id={nr}&contentId=1830&lng=eng&type=easybull"


def parse(html: str) -> dict | None:
    """Ein Datenblatt lesen. None, wenn es den Bullen nicht (mehr) gibt oder er kein TPI hat."""
    s = BeautifulSoup(html, "html.parser")
    text = lambda el: re.sub(r"\s+", " ", el.get_text(" ", strip=True)) if el else ""
    name = text(s.select_one(".eb2-head_name"))
    cdcb = text(s.select_one(".eb2-body_cdcb"))
    tpi = re.search(r"TPI\s*([-+]?\d{3,4})\b", cdcb)
    stand = re.search(r"\((\d{1,2})/(\d{4})\)", cdcb)
    if not name or not tpi or not stand:
        return None
    b = {"name": name, "tpi": float(tpi.group(1)), "zws_datum": f"{stand.group(2)}-{int(stand.group(1)):02d}-01"}

    for el in s.select(".eb2-head_rowelement"):
        t = text(el)
        for vorne, feld in (("NAAB", "naab"), ("Beta Casein:", "beta_casein"), ("Kappa Casein:", "kappa_casein")):
            if t.startswith(vorne) and t[len(vorne):].strip():
                b[feld] = t[len(vorne):].strip()
    for zeile in s.select(".eb2-head-pedigree_line"):
        art = text(zeile.select_one(".eb2-head-pedigree_text"))
        wert = text(zeile.find("span"))
        if art in ("Sire", "MGS") and wert:
            b["vater" if art == "Sire" else "mv"] = wert

    prod = text(s.select_one(".eb2-body_production .eb2-body_table_header"))
    if m := re.search(r"Net Merit \$\s*([-+]?\d+)", prod):
        b["nm_usd"] = float(m.group(1))
    if m := re.search(r"PTAT\s*([-+]?\d+(?:\.\d+)?)", text(s.select_one(".eb2-body_type .eb2-body_table_header"))):
        b["ptat"] = float(m.group(1))
    for el in s.select(".eb2-body_table_content_element, .eb2-body_table_content_element_full_row"):
        teile = el.find_all("div", recursive=False)
        if len(teile) != 2:
            continue
        titel, wert = text(teile[0]), text(teile[1])
        kurz = text(teile[0].find("strong"))
        if kurz in ("Fat", "Protein"):   # "+0.1% / +20"
            m = re.match(r"([-+]?[\d.]+)\s*%\s*/\s*([-+]?[\d.]+)", wert)
            if m:
                feld = "fett" if kurz == "Fat" else "eiweiss"
                b[f"{feld}_pct"], b[f"{feld}_lbs"] = float(m.group(1)), float(m.group(2))
        elif kurz in FELDER and zahl(wert) is not None:
            b[FELDER[kurz]] = zahl(wert)
        elif titel.startswith("Milking Speed") and (zahl(wert) or 0) >= 20:
            b["rzd"] = zahl(wert)   # gleiche 100er-Skala wie „Melkbarkeit (MS)“ bei CRI und Prismagen
    for titel in s.select(".eb2-exterieur--title"):
        feld = LINEAR.get(text(titel))
        wert = zahl(text(titel.find_next_sibling(class_="eb2-exterieur--value"))) if feld else None
        if wert is not None:
            b[feld] = wert

    lang = text(s.select_one(".eb2-head_name_long"))
    b["farbe"] = "Rotbunt" if re.search(r"\bred\b|\bHRR\b", f"{name} {lang}", re.I) else "Schwarzbunt"
    return b


def nur_neueste(bullen: list[dict]) -> list[dict]:
    """Bullen mit veralteter Zuchtwertschätzung weglassen (werden nicht mehr gepflegt)."""
    neueste = max((b["zws_datum"] for b in bullen), default="")
    return [b for b in bullen if b["zws_datum"] == neueste]


def fehlende_felder(bullen: list[dict]) -> list[str]:
    """Pflichtwerte, die bei mehr als 20 % der Bullen fehlen (Datenblatt umgebaut?)."""
    return [f for f in PFLICHT if sum(f in b for b in bullen) < 0.8 * len(bullen)]


def sammle_nummern() -> dict[str, str]:
    nummern: dict[str, str] = {}
    try:
        for b in json.loads(ALT.read_text(encoding="utf-8")):
            nummern[b["spe_intnr"]] = b["kurzname"]
    except (OSError, ValueError, KeyError):
        pass
    for basis, seiten, meldung in START:
        weitere: list[str] = []
        for pfad in seiten:
            try:
                html = _fetch(basis + pfad)
            except Exception as e:
                print(f"# Warnung: {basis}{pfad}: {e}", file=sys.stderr)
                continue
            nummern.update(bullen_links(html))
            weitere += re.findall(rf'href="/?({meldung}[^"]+)"', html)
        for pfad in sorted(set(weitere)):
            try:
                nummern.update(bullen_links(_fetch(basis + pfad)))
            except Exception as e:
                print(f"# Warnung: {basis}{pfad}: {e}", file=sys.stderr)
            time.sleep(0.5)
    return nummern


def main():
    heute = date.today().isoformat()
    nummern = sammle_nummern()
    bullen, ohne = [], []
    for nr, kurz in sorted(nummern.items()):
        url = datenblatt_url(nr, kurz)
        try:
            b = parse(_fetch(url))
        except Exception as e:
            print(f"# Warnung: {kurz}: {e}", file=sys.stderr)
            b = None
        time.sleep(0.5)
        if not b:
            ohne.append(kurz)
            continue
        b.update(spe_intnr=nr, kurzname=kurz, firma=FIRMA, rasse="Holstein", kategorie="AI Total (Auswahl)",
                 quelle_url=QUELLE_URL, detail_url=url, stand=heute, id=f"aitotal-{nr}")
        b["vollstaendig"] = all(k in b for k in ("scs", "dpr", "rzd"))
        bullen.append(b)
    aktuell = nur_neueste(bullen)
    if fehlt := fehlende_felder(aktuell):
        sys.exit(f"Datenblatt vermutlich umgebaut, es fehlt: {', '.join(fehlt)}")
    json.dump(aktuell, sys.stdout, ensure_ascii=False, indent=2)
    print(f"\n# {len(nummern)} verlinkte Bullen, {len(aktuell)} mit aktuellen US-Zuchtwerten; "
          f"{len(bullen) - len(aktuell)} veraltet, {len(ohne)} ohne US-Werte: {', '.join(ohne)}", file=sys.stderr)


if __name__ == "__main__":
    main()
