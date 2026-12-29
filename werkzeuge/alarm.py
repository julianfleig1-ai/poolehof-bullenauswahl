#!/usr/bin/env python3
"""Entscheidet für .github/workflows/waechter.yml, was heute fällig ist und ob eine E-Mail nötig ist.

  alarm.py           → Exit 1 (Lauf rot = E-Mail), wenn etwas 2 Tage hintereinander nicht geklappt hat
  alarm.py faellig   → gibt refresh.yml oder pruefen.yml aus, wenn das heute dran ist (sonst nichts)
"""
import json, os, subprocess, sys
from datetime import datetime, timedelta, timezone

# Ablauf: (Name in der Mail, so lange darf der letzte Erfolg höchstens her sein)
ABLAEUFE = {
    "gesundheit.yml": ("Täglicher Gesundheitscheck", timedelta(days=3)),
    "refresh.yml": ("Bullendaten aktualisieren", timedelta(days=9)),
    "pruefen.yml": ("Prüfen und veröffentlichen", None),
}
# GitHub startet tägliche Läufe mit Stunden Verspätung: ab 20 Stunden ist sicher schon der zweite Tag dran,
# am ersten Tag (alle Wiederholungen zusammen höchstens 6 Stunden) kommt nie etwas.
ZWEITER_TAG = timedelta(hours=20)
WIEDER_MELDEN = timedelta(days=6, hours=12)


def zeit(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


def kaputt_seit(laeufe, hoechstens=None):
    """laeufe: fertige Läufe, neuester zuerst. Zeitpunkt des ersten Fehlschlags seit dem letzten Erfolg, sonst None."""
    seit = None
    for l in laeufe:
        if l["conclusion"] == "success":
            return seit or (zeit(l["created_at"]) + hoechstens if hoechstens else None)
        seit = zeit(l["created_at"])
    return seit


def melden(seit, jetzt, alarme):
    """Mail nötig? alarme: Zeitpunkte früherer Alarme."""
    if seit is None or jetzt - seit < ZWEITER_TAG:
        return False
    schon = [a for a in alarme if a >= seit + ZWEITER_TAG]
    return not schon or jetzt - max(schon) >= WIEDER_MELDEN


def faellig(refresh, pruefen, jetzt):
    seit = kaputt_seit(refresh, timedelta(days=7, hours=12))
    if jetzt.weekday() == 0 or not refresh or (seit and seit <= jetzt):
        return "refresh.yml"   # danach wird automatisch auch geprüft und veröffentlicht
    return "pruefen.yml" if kaputt_seit(pruefen) else ""


def hole(ablauf):
    aus = subprocess.run(["gh", "api", f"repos/{os.environ['GITHUB_REPOSITORY']}/actions/workflows/{ablauf}/runs?status=completed&branch=main&per_page=100"],
                         capture_output=True, text=True, check=True).stdout
    return sorted(json.loads(aus)["workflow_runs"], key=lambda l: l["created_at"], reverse=True)


def main():
    jetzt = datetime.now(timezone.utc)
    if sys.argv[1:] == ["faellig"]:
        print(faellig(hole("refresh.yml"), hole("pruefen.yml"), jetzt))
        return 0
    alarme = [zeit(l["updated_at"]) for l in hole("waechter.yml") if l["conclusion"] == "failure"]
    rot = False
    for ablauf, (name, hoechstens) in ABLAEUFE.items():
        seit = kaputt_seit(hole(ablauf), hoechstens)
        if seit is None or seit > jetzt:
            print(f"OK: {name}")
        elif melden(seit, jetzt, alarme):
            rot = True
            print(f"::error::{name}: klappt seit {seit:%d.%m.%Y} nicht mehr. Die App läuft mit dem letzten guten Stand weiter.")
        else:
            print(f"Noch keine Mail: {name} klappt seit {seit:%d.%m.%Y %H:%M} UTC nicht (Mail ab dem 2. Tag, danach wöchentlich)")
    return 1 if rot else 0


if __name__ == "__main__":
    sys.exit(main())
