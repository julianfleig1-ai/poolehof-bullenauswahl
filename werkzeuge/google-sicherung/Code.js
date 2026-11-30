// Poolehof – nächtliche Sicherung der App-Daten nach Google Drive (läuft bei Google, ohne Mac)
// Holt jede Nacht mit einem NUR-LESE-Schlüssel bei GitHub je Fach eine ZIP-Datei:
//   poolehof-daten (Feldbuch, Rechnungen, Kuhliste – bleiben mit dem Hof-Passwort verschlüsselt),
//   poolehof-anleitungen, poolehof-bullenauswahl (Code der App).
// Fasst in Google Drive nur den eigenen Ordner „Poolehof Sicherung (automatisch)“ an (siehe unten).
// Aufbewahrung: jeder Tag 60 Tage, der 1. jedes Monats 2 Jahre. Bei Fehlern kommt eine E-Mail.

const FAECHER = ["julianfleig1-ai/poolehof-daten", "julianfleig1-ai/poolehof-anleitungen", "julianfleig1-ai/poolehof-bullenauswahl"];
const ORDNER_NAME = "Poolehof Sicherung (automatisch)";
const TAGE_BEHALTEN = 60, MONATSANFANG_TAGE = 730;

function onOpen() {
  SpreadsheetApp.getUi().createMenu("🐄 Poolehof")
    .addItem("Sicherung einrichten", "einrichten")
    .addItem("Jetzt sichern", "jetztSichern")
    .addItem("GitHub-Schlüssel ändern", "schluesselAendern")
    .addToUi();
}

function einrichten() {
  const ui = SpreadsheetApp.getUi();
  if (!PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN") && !schluesselAbfragen_()) return;
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "sichern").forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("sichern").timeBased().everyDays(1).atHour(3).inTimezone("Europe/Berlin").create();
  const erg = sichern();
  ui.alert("Poolehof-Sicherung", (/FEHLER/.test(erg) ? "⚠ Eingerichtet, aber die erste Sicherung hatte Fehler:\n\n" : "✓ Fertig! Die Sicherung läuft ab jetzt jede Nacht um ca. 3 Uhr.\n\n") + erg +
    "\n\nDie Dateien liegen in Google Drive im Ordner „" + ORDNER_NAME + "“.", ui.ButtonSet.OK);
}
function jetztSichern() { SpreadsheetApp.getUi().alert("Poolehof-Sicherung", sichern(), SpreadsheetApp.getUi().ButtonSet.OK); }
function schluesselAendern() { if (schluesselAbfragen_()) jetztSichern(); }
function schluesselAbfragen_() {
  const ui = SpreadsheetApp.getUi();
  const a = ui.prompt("GitHub-Schlüssel", "Den Nur-Lese-Schlüssel „Poolehof Sicherung“ von GitHub einfügen (beginnt mit github_pat_):", ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return false;
  const t = a.getResponseText().trim();
  if (!/^github_pat_\w{20,}$/.test(t)) { ui.alert("Das sieht nicht wie ein GitHub-Schlüssel aus (er beginnt mit github_pat_)."); return false; }
  PropertiesService.getScriptProperties().setProperty("GITHUB_TOKEN", t);
  return true;
}

function sichern() {
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty("GITHUB_TOKEN");
  const heute = Utilities.formatDate(new Date(), "Europe/Berlin", "yyyy-MM-dd");
  const fehler = [], ok = [];
  let ordner = null;
  try { ordner = ordnerId_(); } catch (e) { fehler.push("Google Drive: " + e.message); }
  if (!token) fehler.push("GitHub-Schlüssel fehlt (Menü 🐄 Poolehof → GitHub-Schlüssel ändern)");
  if (ordner && token) {
    const vorhanden = liste_(ordner);
    FAECHER.forEach(fach => {
      const kurz = fach.split("/")[1], name = heute + " " + kurz + ".zip";
      for (let versuch = 1; versuch <= 3; versuch++) {
        try {
          const r = UrlFetchApp.fetch("https://api.github.com/repos/" + fach + "/zipball/main", {
            headers: {Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"},
            muteHttpExceptions: true, followRedirects: true});
          const code = r.getResponseCode();
          if (code !== 200) throw new Error("GitHub antwortet " + code + (code === 404 || code === 401 ? " – Schlüssel ungültig oder ohne Zugriff auf " + kurz : ""));
          const bytes = r.getContent();
          if (bytes.length < 500) throw new Error("ZIP zu klein");
          vorhanden.filter(f => f.name === name).forEach(f => papierkorb_(f.id));   // gleicher Tag nochmal → ersetzen
          hochladen_(ordner, name, "application/zip", bytes);
          ok.push(kurz + " " + Math.round(bytes.length / 1024) + " KB");
          break;
        } catch (e) {
          if (versuch === 3) fehler.push(kurz + ": " + e.message); else Utilities.sleep(5000 * versuch);
        }
      }
    });
    try { aufraeumen_(ordner); } catch (e) { fehler.push("Aufräumen: " + e.message); }
  }
  const ergebnis = heute + " – " + (fehler.length ? "FEHLER: " + fehler.join("; ") + (ok.length ? " | gesichert: " + ok.join(", ") : "") : "ok: " + ok.join(", "));
  protokoll_(ergebnis, !fehler.length);
  if (fehler.length) {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), "⚠ Poolehof-Sicherung fehlgeschlagen (" + heute + ")",
      "Die nächtliche Sicherung der Poolehof-App hat nicht vollständig geklappt:\n\n" + fehler.join("\n") +
      "\n\nGesichert wurde: " + (ok.join(", ") || "nichts") + "\n\nBitte Claude Bescheid geben.");
  }
  return ergebnis;
}

// --- Google Drive (eingebauter Zugang; das Skript fasst nur seinen eigenen Ordner an) ---
function ordnerId_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("ORDNER_ID");
  if (id) {
    try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return id; } catch (e) {}
  }
  const ordner = DriveApp.createFolder(ORDNER_NAME);
  props.setProperty("ORDNER_ID", ordner.getId());
  ordner.createFile("LIESMICH – Wiederherstellen.txt",
    "Poolehof-App – automatische Sicherung\n\n" +
    "Jede Nacht um ca. 3 Uhr legt Google hier je Fach eine ZIP-Datei ab (Datum im Namen):\n" +
    "- poolehof-daten: Feldbuch, Rechnungen, Kuhliste – verschlüsselt, nur mit dem Hof-Passwort lesbar\n" +
    "- poolehof-anleitungen: Anleitungen und Fotos\n" +
    "- poolehof-bullenauswahl: Code der App\n\n" +
    "Wiederherstellen: Claude Bescheid geben und sagen, welcher Tag.\n" +
    "Nichts hier von Hand ändern – alte Tage räumt das Skript selbst auf (60 Tage, Monatsanfang 2 Jahre).\n");
  return ordner.getId();
}
function hochladen_(ordner, name, typ, bytes) {
  return DriveApp.getFolderById(ordner).createFile(Utilities.newBlob(bytes, typ, name)).getId();
}
function liste_(ordner) {
  const out = [], it = DriveApp.getFolderById(ordner).getFiles();
  while (it.hasNext()) { const f = it.next(); out.push({id: f.getId(), name: f.getName()}); }
  return out;
}
function papierkorb_(id) { DriveApp.getFileById(id).setTrashed(true); }
function aufraeumen_(ordner) {
  const jetzt = new Date().getTime();
  liste_(ordner).forEach(f => {
    const m = /^(\d{4})-(\d{2})-(\d{2}) .+\.zip$/.exec(f.name);
    if (!m) return;
    const alter = (jetzt - new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime()) / 86400000;
    if (alter > TAGE_BEHALTEN && !(m[3] === "01" && alter <= MONATSANFANG_TAGE)) papierkorb_(f.id);
  });
}

// --- Protokoll in dieser Tabelle ---
function protokoll_(text, ok) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) return;
  const blatt = ss.getSheets()[0];
  if (blatt.getLastRow() === 0) {
    blatt.appendRow(["Poolehof-Sicherung – hier steht jede Nacht das Ergebnis. Bedienung: Menü „🐄 Poolehof“ oben.", ""]);
    blatt.appendRow(["Zeitpunkt", "Ergebnis"]);
    blatt.getRange(2, 1, 1, 2).setFontWeight("bold");
    blatt.setColumnWidth(1, 170); blatt.setColumnWidth(2, 700);
  }
  blatt.appendRow([Utilities.formatDate(new Date(), "Europe/Berlin", "dd.MM.yyyy HH:mm"), (ok ? "✓ " : "⚠ ") + text]);
  const n = blatt.getLastRow();
  if (n > 400) blatt.deleteRows(3, n - 400);
}
