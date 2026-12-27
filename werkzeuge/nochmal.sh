#!/bin/bash
# Hat GitHub für einen Lauf keinen freien Rechner gefunden, diesen Ablauf später nochmal starten.
# Aufruf: nochmal.sh <Lauf-Nummer>   (von .github/workflows/nochmal.yml)
# Echte Fehler (Test rot, Bullen-Quelle kaputt) werden NICHT wiederholt.
# Gestartet wird immer der neueste Stand von main – nie eine alte Version.
set -u
R=$GITHUB_REPOSITORY; LAUF=$1
PAUSE=${PAUSE:-3000}; TAKT=${TAKT:-30}; VERSUCHE=${VERSUCHE:-5}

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

if ! kein_rechner "$LAUF"; then echo "Rechner war da – nichts zu wiederholen."; exit 0; fi
WF=$(gh api "repos/$R/actions/runs/$LAUF" -q '.path'); WF=${WF%%@*}; WF=${WF##*/}
echo "Kein Rechner frei für $WF (Lauf $LAUF)"
LETZTER=$LAUF
versuche "$WF" "$LAUF" "$PAUSE"; ERG=$?
# Neue Bullendaten müssen danach noch geprüft und veröffentlicht werden
if [ "$WF" = refresh.yml ] && [ "$LETZTER" -gt "$LAUF" ]; then
  sleep $((TAKT * 4))
  if [ "$(neuester pruefen.yml)" -lt "$LETZTER" ]; then versuche pruefen.yml "$(neuester pruefen.yml)" 0 || ERG=1; fi
fi
exit $ERG
