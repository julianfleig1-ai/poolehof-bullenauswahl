// Poolehof – tägliche Sicherung der App-Daten nach Google Drive
// Läuft jede Nacht bei Google (Apps Script), auch wenn kein Mac an ist.
//
// Sichert als ZIP (aktueller Stand jedes Fachs):
//   poolehof-daten        Feldbuch, Rechnungen, Kuhliste, Lely-Screenshot – bleiben mit dem Hof-Passwort VERSCHLÜSSELT
//   poolehof-anleitungen  Anleitungen + Fotos
//   poolehof-bullenauswahl  Code der App
// Aufbewahrung: jeder Tag 60 Tage lang, dazu der Stand vom 1. jedes Monats 2 Jahre lang.
// Geht etwas schief, kommt eine E-Mail.
//
// Einrichten (einmalig): Projekteinstellungen → Skripteigenschaften → GITHUB_TOKEN = lesender GitHub-Schlüssel,
// dann oben die Funktion „einrichten“ auswählen und auf „Ausführen“ klicken.

const FAECHER = ["julianfleig1-ai/poolehof-daten", "julianfleig1-ai/poolehof-anleitungen", "julianfleig1-ai/poolehof-bullenauswahl"];
const ORDNER_NAME = "Poolehof Sicherung (automatisch)";
const TAGE_BEHALTEN = 60, MONATE_BEHALTEN_TAGE = 730;

function einrichten() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "sichern").forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("sichern").timeBased().everyDays(1).atHour(3).inTimezone("Europe/Berlin").create();
  const ordner = ordnerHolen_();
  if (!ordner.getFilesByName("LIESMICH – Wiederherstellen.txt").hasNext()) {
    ordner.createFile("LIESMICH – Wiederherstellen.txt",
      "Poolehof-App – automatische Sicherung\n\n" +
      "Jede Nacht um ca. 3 Uhr legt Google hier je Fach eine ZIP-Datei ab (Datum im Namen).\n" +
      "- poolehof-daten: Feldbuch, Rechnungen, Kuhliste – verschlüsselt, nur mit dem Hof-Passwort lesbar\n" +
      "- poolehof-anleitungen: Anleitungen und Fotos\n" +
      "- poolehof-bullenauswahl: Code der App\n\n" +
      "Wiederherstellen: Claude Bescheid geben und sagen, welcher Tag. Die ZIP-Datei enthält die Dateien so, wie sie an diesem Tag bei GitHub lagen.\n" +
      "Nichts hier von Hand ändern. Alte Tage räumt das Skript selbst auf (60 Tage, Monatsanfang 2 Jahre).\n");
  }
  sichern();
  return "Eingerichtet – Sicherung läuft ab jetzt jede Nacht. Ordner: " + ORDNER_NAME;
}

function sichern() {
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty("GITHUB_TOKEN");
  if (!token) throw new Error("GITHUB_TOKEN fehlt (Projekteinstellungen → Skripteigenschaften)");
  const ordner = ordnerHolen_();
  const heute = Utilities.formatDate(new Date(), "Europe/Berlin", "yyyy-MM-dd");
  const fehler = [], ok = [];
  FAECHER.forEach(fach => {
    const kurz = fach.split("/")[1];
    for (let versuch = 1; versuch <= 3; versuch++) {
      try {
        const r = UrlFetchApp.fetch("https://api.github.com/repos/" + fach + "/zipball/main", {
          headers: {Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"},
          muteHttpExceptions: true, followRedirects: true});
        const code = r.getResponseCode();
        if (code !== 200) throw new Error("GitHub antwortet " + code + (code === 404 ? " (Schlüssel hat keinen Zugriff?)" : ""));
        const blob = r.getBlob();
        if (blob.getBytes().length < 500) throw new Error("ZIP zu klein");
        blob.setName(heute + " " + kurz + ".zip").setContentType("application/zip");
        const alt = ordner.getFilesByName(blob.getName());
        while (alt.hasNext()) alt.next().setTrashed(true);   // gleicher Tag nochmal → ersetzen
        ordner.createFile(blob);
        ok.push(kurz + " (" + Math.round(blob.getBytes().length / 1024) + " KB)");
        break;
      } catch (e) {
        if (versuch === 3) fehler.push(kurz + ": " + e.message); else Utilities.sleep(5000 * versuch);
      }
    }
  });
  aufraeumen_(ordner);
  props.setProperty("LETZTE_SICHERUNG", heute + " " + (fehler.length ? "FEHLER: " + fehler.join("; ") : "ok: " + ok.join(", ")));
  if (fehler.length) {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), "⚠ Poolehof-Sicherung fehlgeschlagen (" + heute + ")",
      "Die nächtliche Sicherung der Poolehof-App hat nicht vollständig geklappt:\n\n" + fehler.join("\n") +
      "\n\nGesichert wurde: " + (ok.join(", ") || "nichts") + "\n\nBitte Claude Bescheid geben.");
  }
  return props.getProperty("LETZTE_SICHERUNG");
}

function ordnerHolen_() {
  const it = DriveApp.getRootFolder().getFoldersByName(ORDNER_NAME);
  return it.hasNext() ? it.next() : DriveApp.getRootFolder().createFolder(ORDNER_NAME);
}

// Alte Sicherungen in den Papierkorb (Google hebt sie dort noch 30 Tage auf)
function aufraeumen_(ordner) {
  const jetzt = new Date().getTime(), tag = 24 * 3600 * 1000;
  const it = ordner.getFiles();
  while (it.hasNext()) {
    const f = it.next(), m = /^(\d{4})-(\d{2})-(\d{2}) .+\.zip$/.exec(f.getName());
    if (!m) continue;
    const alter = (jetzt - new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime()) / tag;
    const monatsanfang = m[3] === "01";
    if (alter > TAGE_BEHALTEN && !(monatsanfang && alter <= MONATE_BEHALTEN_TAGE)) f.setTrashed(true);
  }
}
