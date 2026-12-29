"""Eine Seite holen – mit Wiederholung, wenn die Verbindung kurz hakt.
Ohne Wiederholung fehlten einzelnen Bullen still Werte (Prismagen, Semex, Dez. 2026)."""
from __future__ import annotations

import sys
import time
import urllib.error
import urllib.request


def hole(url: str, headers: dict | None = None, versuche: int = 3, pause: float = 3, timeout: int = 30) -> str:
    req = urllib.request.Request(url, headers=headers or {"User-Agent": "Mozilla/5.0"})
    for versuch in range(1, versuche + 1):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read().decode("utf-8", errors="replace")
        except Exception as e:
            weg = isinstance(e, urllib.error.HTTPError) and e.code in (401, 403, 404, 410)   # Seite gibt es nicht (mehr) / nicht erlaubt
            if weg or versuch == versuche:
                raise
            print(f"# {url}: Versuch {versuch} fehlgeschlagen ({e}), neuer Versuch …", file=sys.stderr)
            time.sleep(pause * versuch)
