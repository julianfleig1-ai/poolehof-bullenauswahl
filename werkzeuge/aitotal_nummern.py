#!/usr/bin/env python3
"""Übernimmt die Bullen-Nummern aus der AI-Total-Liste, die Julian selbst im Browser geöffnet und kopiert hat
(Holstein-Liste öffnen, Cmd+A, Cmd+C). Danach liest der wöchentliche Abruf die offenen Datenblätter dieser Bullen.

    python3 werkzeuge/aitotal_nummern.py              liest die Zwischenablage (Mac)
    python3 werkzeuge/aitotal_nummern.py seite.html   liest eine gespeicherte Seite
"""
import json, re, subprocess, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scraper"))
import scrape_aitotal as at


def zwischenablage():
    aus = subprocess.run(["osascript", "-e", "the clipboard as «class HTML»"], capture_output=True, text=True).stdout
    m = re.search(r"HTML([0-9A-F]+)", aus)
    return bytes.fromhex(m[1]).decode("utf-8", "replace") if m else ""


def main():
    html = Path(sys.argv[1]).read_text(encoding="utf-8", errors="replace") if sys.argv[1:] else zwischenablage()
    neu = at.bullen_links(html)
    if not neu:
        sys.exit("Keine Holstein-Bullen gefunden – ist die Liste kopiert?")
    alt = json.loads(at.NUMMERN.read_text(encoding="utf-8")) if at.NUMMERN.exists() else {}
    at.merke_nummern({**alt, **neu})
    print(f"{len(neu)} Bullen in der Liste, {len(neu.keys() - alt.keys())} davon neu, jetzt {len(alt.keys() | neu.keys())} bekannt")


if __name__ == "__main__":
    main()
