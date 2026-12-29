#!/usr/bin/env python3
"""
Prismagen / STG Germany Bullenkatalog-Scraper (Holstein).

STG Germany (frueher "Prismagen") zeigt seine Holstein-Bullenliste als
öffentliche, serverseitig gerenderte HTML-Tabelle (WordPress) — kein
Login, kein Anti-Bot. Die Seite hat zwei Ansichten über den Query-
Parameter ?zuchtwerte=de|us, die dieselben Bullen mit unterschiedlichen
Merkmalen zeigen (deutsche RZ-Skala bzw. US-Skala/TPI). Wir holen beide
und führen sie über die HB-Nr. zusammen.

Aufruf:
    python3 scrape_prismagen.py > ../data/prismagen_bulls.json

Quelle: https://stggermany.de/bullen/holstein/
"""
import json
import re
import sys
import time
import urllib.request
from datetime import date

BASE = "https://stggermany.de/bullen/holstein/"
URL_DE = BASE + "?zuchtwerte=de"
URL_US = BASE + "?zuchtwerte=us"

try:
    from bs4 import BeautifulSoup
except ImportError:
    sys.exit("Bitte installieren: pip3 install beautifulsoup4")

# DE-Tabelle: Spaltenname -> Feldname
DE_MAP = {
    "Kurzname": "name", "HB-Nr.": "hb_nr", "Vater": "vater", "MV": "mv",
    "RZG": "rzg", "RZ€": "rzeuro", "Milch kg": "milch_kg",
    "Fett%": "fett_pct", "Fett": "fett_kg", "Eiw%": "eiweiss_pct", "Eiw": "eiweiss_kg",
    "RZM": "rzm", "RZE": "rze", "Fun": "fundament", "Eut": "euter",
    "RZS": "rzs", "RZN": "rzn", "RZR": "rzr", "KVd": "kvd", "RZD": "rzd",
    "EFit": "rzeuterfit", "RZGesund": "rzgesund", "aAa": "aaa", "B-Kn": "bkn",
    "€*": "preis_eur", "€* ♀": "preis_eur_gesext",
}
# US-Tabelle: Spaltenname -> Feldname
US_MAP = {
    "Kurzname": "name", "HB-Nr.": "hb_nr", "Vater": "vater", "MV": "mv",
    "TPI": "tpi", "NM$": "nm_usd", "ECO$": "eco_usd", "Milch": "milch_lbs",
    "Fett%": "fett_pct", "Fett": "fett_lbs", "Eiw%": "eiweiss_pct", "Eiw.": "eiweiss_lbs",
    "CFP": "cfp", "PTAT": "ptat", "Fun": "fundament_us", "Eut": "euter_us",
    "SCS": "scs", "PL": "pl", "LIV": "liv", "CCR": "ccr", "SCE": "sce",
    # Melkgeschwindigkeit von STgenetics (lbs/min, 4,9–10,9) – NICHT die MBK von WWS/Semex
    # (6,3–7,8). Eigener Name, damit die Schwelle 7,2 nie darauf angewendet wird.
    "Mbk": "mbk_st",
    "RCI": "rci", "aAa": "aaa", "B-Kn": "bkn",
    "€*": "preis_eur", "€* ♀": "preis_eur_gesext",
}
TEXT_FIELDS = {"name", "hb_nr", "vater", "mv", "aaa", "bkn", "preis_eur", "preis_eur_gesext"}


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read().decode("utf-8", errors="replace")


def parse_table(html: str, colmap: dict, scale: str) -> list[dict]:
    soup = BeautifulSoup(html, "html.parser")
    table = soup.find("table")
    if not table:
        return []
    rows = table.find_all("tr")
    if not rows:
        return []
    header = [c.get_text(strip=True) for c in rows[0].find_all(["th", "td"])]
    out = []
    for row in rows[1:]:
        cells = row.find_all(["td", "th"])
        if len(cells) != len(header):
            continue
        raw = {}
        detail_url = None
        for col_name, cell in zip(header, cells):
            if col_name == "PDF":
                continue
            if col_name == "Kurzname":
                link = cell.find("a")
                if link and link.get("href"):
                    detail_url = link["href"]
            raw[col_name] = cell.get_text(strip=True)
        record = {}
        if detail_url:
            record[f"detail_url_{scale}"] = detail_url
        for col_name, value in raw.items():
            field = colmap.get(col_name)
            if not field:
                continue
            if field in TEXT_FIELDS:
                record[field] = value
                continue
            try:
                record[field] = float(value.replace("+", "")) if value not in ("", "-") else None
            except ValueError:
                record[field] = value
        if record.get("name"):
            out.append(record)
    return out


# Labels auf der Detailseite sind auch bei ?zuchtwerte=us deutsch, die WERTE wechseln aber
# die Skala: "Strichlänge" steht dort als Linearwert (0,4) statt als Zahl um 100. Deshalb
# entscheidet bei diesen Merkmalen der BETRAG über das Zielfeld.
DETAIL_LABELS = {
    "Strichlänge": "strichlaenge", "Stärke": "staerke", "Zellzahl": "zellzahl",
    "Melkbarkeit": "melkbarkeit", "Fruchtbarkeit": "fruchtbarkeit",
    "Fruchtbarkeitsindex": "fi",
}
SKALEN_FELD = {
    ("strichlaenge", "de"): "strichlaenge_de", ("strichlaenge", "us"): "strichlaenge_us",
    ("staerke", "de"): "staerke_de",           ("staerke", "us"): "staerke_us",
    ("zellzahl", "de"): "rzs",                 ("zellzahl", "us"): "scs",
}


def lies_detail(html: str, ansicht: str) -> dict:
    """Merkmale einer Bull-Detailseite, ansicht = "de" oder "us":
    <tr><th>Label</th><td>Code</td><td><span class="w-post-elm-value">Wert</span></td></tr>

    Fruchtbarkeit: Die DPR nennt STG nirgends (auch nicht im PDF-Katalog). Auf der US-Seite
    steht nur der "Fruchtbarkeitsindex" (Fertility Index, FI) – ein anderer Wert, der bis
    Dez. 2026 fälschlich als DPR gespeichert wurde. Echte Töchterfruchtbarkeit ist der RZR
    der deutschen Seite.
    Melkbarkeit: deutsche Seite = RZD, US-Seite = kanadische "Milking Speed" (auch um 100)."""
    soup = BeautifulSoup(html, "html.parser")
    out = {}
    for th in soup.find_all("th"):
        basis = DETAIL_LABELS.get(th.get_text(strip=True))
        if not basis:
            continue
        row = th.find_parent("tr")
        span = row.select_one(".w-post-elm-value") if row else None
        if not span:
            continue
        try:
            wert = float(span.get_text(strip=True).replace(",", "."))
        except ValueError:
            continue
        if basis == "fi":
            feld = "fi"
        elif basis in ("melkbarkeit", "fruchtbarkeit"):
            if wert < 20:      # 0 = nicht veröffentlicht
                continue
            feld = {("melkbarkeit", "de"): "rzd", ("melkbarkeit", "us"): "milking_speed",
                    ("fruchtbarkeit", "de"): "rzr"}.get((basis, ansicht))
        else:
            feld = SKALEN_FELD[(basis, "de" if abs(wert) >= 20 else "us")]
        if feld:
            out[feld] = wert
    return out


def fetch_detail_traits(detail_url: str, ansicht: str, versuche: int = 3) -> dict:
    for versuch in range(1, versuche + 1):
        try:
            return lies_detail(fetch(detail_url), ansicht)
        except Exception as e:
            if versuch == versuche:
                print(f"# Detailseite nicht lesbar: {detail_url} ({e})", file=sys.stderr)
                return {}
            time.sleep(2 * versuch)


def ergaenze(bull: dict, de: dict, us: dict, nur_us: bool) -> None:
    """Detailwerte eintragen, ohne vorhandene zu überschreiben. Steht ein Bulle nur in der
    US-Liste, kommen von der deutschen Seite nur RZR und RZD dazu (dafür gibt es bei STG
    keinen US-Wert). Alles andere bleibt auf der US-Skala, sonst würde TPI mit RZ gemischt."""
    if nur_us:
        de = {k: v for k, v in de.items() if k in ("rzr", "rzd")}
    us = dict(us)
    speed = us.pop("milking_speed", None)
    for quelle in (de, us):
        for feld, wert in quelle.items():
            if bull.get(feld) is None:
                bull[feld] = wert
    if speed is not None:
        bull["milking_speed"] = speed
        if not bull.get("rzd"):          # kein deutscher RZD → Milking Speed (wie bei CRI und AI Total)
            bull["rzd"] = speed


def enrich_with_details(bulls: list[dict], delay: float = 0.3) -> None:
    for b in bulls:
        url_de, url_us = b.pop("detail_url_de", None), b.pop("detail_url_us", None)
        if not (url_de or url_us):
            continue
        b["detail_url"] = url_de or url_us    # zum Verlinken auf der Bull-Übersicht
        nur_us = not url_de
        basis = (url_de or url_us).split("?")[0]
        de = fetch_detail_traits(basis + "?zuchtwerte=de", "de")
        time.sleep(delay)
        us = fetch_detail_traits(url_us, "us") if url_us else {}
        ergaenze(b, de, us, nur_us)
        time.sleep(delay)


def main():
    today = date.today().isoformat()
    de_rows = parse_table(fetch(URL_DE), DE_MAP, "de")
    us_rows = parse_table(fetch(URL_US), US_MAP, "us")

    by_hbnr: dict[str, dict] = {}
    for r in de_rows:
        by_hbnr[r.get("hb_nr") or r["name"]] = {**r}
    for r in us_rows:
        key = r.get("hb_nr") or r["name"]
        if key in by_hbnr:
            merged = by_hbnr[key]
            for k, v in r.items():
                if k not in merged or merged[k] in (None, ""):
                    merged[k] = v
        else:
            by_hbnr[key] = {**r}

    bulls = []
    for key, rec in by_hbnr.items():
        rec["firma"] = "Prismagen"
        rec["rasse"] = "Holstein"
        rec["quelle_url"] = BASE
        rec["stand"] = today
        rec["vollstaendig"] = "rzg" in rec and "tpi" in rec
        slug = re.sub(r"[^a-z0-9]+", "-", str(rec.get("name", key)).lower()).strip("-")
        rec["id"] = f"prismagen-{slug}"
        bulls.append(rec)

    if "--no-details" not in sys.argv:
        print(f"# Hole Strichlänge/Stärke von Detailseiten …", file=sys.stderr)
        enrich_with_details(bulls)

    json.dump(bulls, sys.stdout, ensure_ascii=False, indent=2)
    print(f"\n# {len(bulls)} Prismagen-Bullen ({len(de_rows)} DE-Zeilen, {len(us_rows)} US-Zeilen)", file=sys.stderr)


if __name__ == "__main__":
    main()
