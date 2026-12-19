# Schreibt beim Veröffentlichen den Stand in die App (für das Auto-Update beim Öffnen).
# Aufruf: python3 werkzeuge/stand_schreiben.py docs   (nur auf der Kopie bei GitHub, nicht im Projektordner)
import sys, json, hashlib, datetime, os
ordner = sys.argv[1]
zeit = sys.argv[2] if len(sys.argv) > 2 else datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
seite = os.path.join(ordner, "index.html")
text = open(seite, encoding="utf-8").read()
alt = 'const APP_STAND = {app: "entwicklung", zeit: ""};'
if text.count(alt) != 1: sys.exit("APP_STAND in index.html nicht (eindeutig) gefunden")
app = hashlib.sha256(text.encode()).hexdigest()[:12]          # ändert sich nur, wenn sich die App ändert
open(seite, "w", encoding="utf-8").write(text.replace(alt, f'const APP_STAND = {{app: "{app}", zeit: "{zeit}"}};'))
try: daten = json.load(open(os.path.join(ordner, "data", "status.json"), encoding="utf-8")).get("lauf", "")
except Exception: daten = ""
json.dump({"app": app, "zeit": zeit, "daten": daten}, open(os.path.join(ordner, "version.json"), "w"))
print(app, zeit, daten)
