#!/bin/zsh
# Alle Test-Suiten gleichzeitig, je in einer eigenen Kopie mit eigenen Ports (~2,5 min). Aufruf: zsh test/alle.sh
Q="${0:A:h:h}"; Z="$(mktemp -d)"; i=0
for t in start safari erechnung update; do
  i=$((i+1)); K="$Z/k$i"; mkdir -p "$K"; rsync -a --exclude .git "$Q/" "$K/"
  if [ $i -gt 1 ]; then grep -rlE '87(77|78|81|82|91)|9333' "$K/test" --include='*.js' --include='*.mjs' --include='*.py' --include='*.sh' --include='*.json' | while read f; do sed -i '' -E "s/87(77|78|81|82|91)/${i}7\1/g; s/9333/95${i}3/g" "$f"; done; fi
  ( zsh "$K/test/$t.sh" > "$Z/$t.log" 2>&1; echo "Exit $?" >> "$Z/$t.log" ) &
done
( cd "$Q"; python3 test/abruf_test.py; python3 test/nochmal_test.py ) > "$Z/py.log" 2>&1 &
wait
for t in start safari erechnung update py; do echo "=== $t"; grep -E "✗|bestanden|Prüfungen|GESAMT|Exit|FEHLER|gültig" "$Z/$t.log" | tail -25; done
rm -rf "$Z"
