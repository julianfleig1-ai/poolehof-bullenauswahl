#!/bin/bash
# Einen Ablauf starten und warten, bis er fertig ist. Hat GitHub keinen freien Rechner: später nochmal starten.
# Aufruf: nochmal.sh <Ablauf.yml>   (von .github/workflows/waechter.yml)
# Echte Fehler (Test rot, Bullen-Quelle kaputt) werden hier NICHT wiederholt.
# Gestartet wird immer der neueste Stand von main – nie eine alte Version.
set -u
R=$GITHUB_REPOSITORY; WF=$1
PAUSE=${PAUSE:-3000}; TAKT=${TAKT:-30}; VERSUCHE=${VERSUCHE:-4}

kein_rechner(){   # Lauf → ja, wenn ein Auftrag nie einen Rechner bekommen hat
  local j
  for j in $(gh api "repos/$R/actions/runs/$1/jobs" -q '.jobs[] | select(.conclusion=="cancelled" and (.steps|length)==0) | .id'); do
    gh api "repos/$R/check-runs/$j/annotations" -q '.[].message' | grep -qi "not acquired by runner" && return 0
  done
  return 1
}
neuester(){ gh api "repos/$R/actions/workflows/$1/runs?per_page=1" -q '.workflow_runs[0].id // 0'; }
warte_fertig(){
  local i s
  for ((i = 0; i < 400; i++)); do
    s=$(gh api "repos/$R/actions/runs/$1" -q '.status') && [ "$s" = completed ] && return 0
    sleep "$TAKT"
  done
  return 1
}
# Ablauf <Datei> starten, bis ein Rechner da war. $2 = letzter bekannter Lauf, $3 = Pause vor dem ersten Versuch
versuche(){
  local wf=$1 zuletzt=$2 pause=$3 n neu i
  for ((n = 1; n <= VERSUCHE; n++)); do
    sleep "$pause"; pause=$PAUSE
    neu=$(neuester "$wf")
    if [ "$neu" -le "$zuletzt" ]; then
      echo "Versuch $n: starte $wf"
      gh workflow run "$wf" --repo "$R" --ref main || continue
      for ((i = 0; i < 20; i++)); do sleep "$TAKT"; neu=$(neuester "$wf"); [ "$neu" -gt "$zuletzt" ] && break; done
      [ "$neu" -gt "$zuletzt" ] || { echo "Lauf ist nicht erschienen"; continue; }
    else
      echo "Versuch $n: inzwischen läuft schon ein neuerer Lauf"
    fi
    zuletzt=$neu
    warte_fertig "$neu" || return 1
    if kein_rechner "$neu"; then echo "  wieder kein Rechner frei"; continue; fi
    LETZTER=$neu
    i=$(gh api "repos/$R/actions/runs/$neu" -q '.conclusion'); echo "  Ergebnis: $i"
    [ "$i" = success ]; return
  done
  echo "::error::$wf: auch nach $VERSUCHE Versuchen kein Rechner bei GitHub frei"
  return 1
}

LAUF=$(neuester "$WF"); LETZTER=$LAUF
versuche "$WF" "$LAUF" 0; ERG=$?
# Neue Bullendaten müssen danach noch geprüft und veröffentlicht werden
if [ "$WF" = refresh.yml ] && [ "$LETZTER" -gt "$LAUF" ]; then
  sleep $((TAKT * 4)); VERSUCHE=2
  if [ "$(neuester pruefen.yml)" -lt "$LETZTER" ]; then versuche pruefen.yml "$(neuester pruefen.yml)" 0 || ERG=1; fi
fi
exit $ERG
