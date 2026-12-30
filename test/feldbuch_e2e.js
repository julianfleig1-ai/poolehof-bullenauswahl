// Komplett-Test Feldbuch (läuft in der Seite, gegen die lokale Attrappe, nur Testdaten)
(async () => {
  const erg = window.__erg = [];   // Zwischenstand, falls der Lauf hängt
  const pruef = (name, ok, info = "") => erg.push({name, ok: !!ok, info: ok ? "" : String(info).slice(0, 300)});
  const warte = ms => new Promise(r => setTimeout(r, ms));
  window.confirm = () => true; window.__alerts = []; window.alert = m => window.__alerts.push(m);
  const schritt = async (name, fn) => { try { await fn(); } catch(e) { pruef(name + " (Absturz)", false, e.stack || e.message); } };
  localStorage.clear();

  await schritt("Anmelden", async () => {
    fbRenderVerbindung();
    $fb("fbPasswort").value = "test-4711";
    $fb("fbPwForm").requestSubmit();
    for (let i = 0; i < 40 && !(hsZugang && fbStatus.zustand === "ok"); i++) await warte(200);
    pruef("Anmelden mit Hof-Passwort", hsZugang && fbStatus.zustand === "ok", fbStatus.text);
    pruef("Leeres Feldbuch zeigt Startdaten-Hinweis", /noch leer/.test($fb("fbVerbindung").innerText));
  });
  await schritt("Startdaten", async () => {
    const t = await (await fetch("http://127.0.0.1:8778/test_start.json")).text();
    await fbStartdatenDatei(new File([t], "x.json"));
    pruef("Startdaten übernommen", fbArbeiten().length === 4 && fbOps.length === 0, fbArbeiten().length);
    await fbStartdatenDatei(new File([t], "x.json"));
    pruef("Zweiter Import wird abgelehnt", fbArbeiten().length === 4 && window.__alerts.some(a => /schon Einträge/.test(a)), JSON.stringify(window.__alerts));
    await fbAendern({typ: "mandant", mandant: {Kurzname: "Nagel", Name: "Klaus Nagel", "Andere Namen": "Ebersteinhof", "Straße": "Weg 1", "PLZ Ort": "11111 Ort", Notiz: ""}});
  });
  await schritt("Spracheingabe", async () => {
    const F = [
      ["heute bei Nagel acht komma sechs Hektar Getreide gespritzt mit null komma vier Liter Vulcanus", {Mandant: "Nagel", "Tätigkeit": "Pflanzenschutz", Menge: "8,6", Einheit: "ha", Kultur: "Getreide"}],
      ["beim Ebersteinhof 3 Stunden gemäht", {Mandant: "Nagel", "Tätigkeit": "Mähen", Stunden: "3"}],
      ["vorgestern 20 Kubik Gülle auf 8 Hektar", {"Tätigkeit": "Gülle fahren", Menge: "8", "Mittel / Dünger": "Gülle 20 m³/ha"}],
      ["acht Hektar Mais gesät nein neun", {"Tätigkeit": "Säen", Menge: "9", Kultur: "Mais"}],
      ["heute 12 ha Mais gesät", {Kultur: "Mais", "Tätigkeit": "Säen", Menge: "12"}],
      ["Montage am Pflug repariert", {}],
      ["letzten Samstag gekreiselt 2 Hektar", {"Tätigkeit": "Eggen"}],
      ["heute um 7 Uhr BBCH 32 Weizen gespritzt", {BBCH: "32", Uhrzeit: "07:00", Kultur: "Winterweizen"}],
    ];
    F.push(
      ["heute für Nagel zweieinhalb Stunden gemulcht", {Mandant: "Nagel", "Tätigkeit": "Mulchen", Stunden: "2,5"}],
      ["heute sechseinhalb Hektar gegrubbert", {"Tätigkeit": "Grubbern", Menge: "6,5", Einheit: "ha"}],
      ["anderthalb Stunden gewalzt", {"Tätigkeit": "Walzen", Stunden: "1,5"}],
      ["gestern fünfunddreißig Ballen Stroh gepresst", {"Tätigkeit": "Pressen", Menge: "35", Einheit: "Ballen"}],
      ["bei Nagel zwölf Hektar Wiese gemäht", {Mandant: "Nagel", "Tätigkeit": "Mähen", Menge: "12", Einheit: "ha"}],
      ["heute hundertachtzig Kubik Gülle gefahren", {"Tätigkeit": "Gülle fahren", Menge: "180", Einheit: "m³"}],
      ["15 Hektar Gerste gedroschen", {"Tätigkeit": "Dreschen", Menge: "15", Einheit: "ha"}],
      ["8,5 Hektar gegrubbert", {"Tätigkeit": "Grubbern", Menge: "8,5"}],
      ["acht Komma fünf Hektar gepflügt", {"Tätigkeit": "Pflügen", Menge: "8,5"}],
      ["heute 4 Hektar gesät äh nein gegrubbert", {"Tätigkeit": "Grubbern"}],
      ["bei Nagl 3 Stunden gemäht", {Mandant: "Nagel"}],
      ["für den Nagele 5 Hektar gemulcht", {Mandant: "Nagel"}],
      ["eine halbe Stunde gewalzt", {Stunden: "0,5"}],
      ["dreiviertel Stunde gemulcht", {Stunden: "0,75"}],
      ["eine Stunde gemulcht", {Stunden: "1"}],
      ["heute 8ha gegrubbert", {Menge: "8", Einheit: "ha"}],
      ["heute 2 Std. gemulcht", {Stunden: "2"}],
      ["90 Minuten gemulcht", {Stunden: "1,5"}],
      ["heute 3 Hecktar gegrubbert", {Menge: "3", Einheit: "ha"}],
      ["zwei Komma fünf Hektar gegrubbert", {Menge: "2,5"}],
      ["heute 6 Hektar Kleegras gemäht", {"Tätigkeit": "Mähen", Menge: "6"}],
      ["heute 3 Wagen Mist gefahren", {Menge: "3", Einheit: "Wagen"}],
    );
    F.forEach(([text, soll]) => {
      const f = fbVerstehen(text).felder;
      const falsch = Object.entries(soll).filter(([k, v]) => String(f[k] || "") !== v);
      pruef("Versteht: " + text, !falsch.length, JSON.stringify(falsch.map(([k, v]) => `${k}: ${f[k]} statt ${v}`)));
    });
    // Hörfehler: was das Handy statt der Fachwörter schreibt
    const H = [
      ["heute 8 Hektar Flügen", "Pflügen"], ["gestern 5 Hektar geflügt", "Pflügen"], ["heute 12 Hektar geflogen", "Pflügen"], ["heute fliegen 6 Hektar", "Pflügen"], ["3 Hektar gepflegt", "Pflügen"],
      ["heute 8 Hektar Gruppen", "Grubbern"], ["heute 8 Hektar gegrubbelt", "Grubbern"], ["9 Hektar Gruber", "Grubbern"], ["4 Hektar Krabbeln", "Grubbern"], ["7 Hektar gruppiert", "Grubbern"],
      ["2 Stunden geschadet", "Schwaden"], ["3 Stunden Schwaben", "Schwaden"], ["10 Hektar gehäkelt", "Häckseln"], ["20 Hektar Hexeln", "Häckseln"],
      ["5 Hektar Mais gesehen", "Säen"], ["4 Stunden gemeht", "Mähen"], ["2 Hektar getroschen", "Dreschen"], ["44 Ballen gebresst", "Pressen"],
      ["200 Kubik Hülle gefahren", "Gülle fahren"], ["200 Kubik Gylle", "Gülle fahren"], ["9 Hektar Weizen gespitzt", "Pflanzenschutz"],
      ["3 Hektar Kreisel Ecke", "Eggen"], ["6 Hektar gespiegelt", "Striegeln"], ["5 Hektar gewälzt", "Walzen"], ["2 Hektar Kass gestreut", "Düngen"], ["7 Hektar gegrubbertet", "Grubbern"],
      // richtige Wörter bleiben, wie sie sind
      ["heute 8 Hektar gepflügt", "Pflügen"], ["3 Stunden Geflügelmist gestreut", "Mist streuen"], ["heute 3 Hektar gemulcht, gesehen mit Klaus", "Mulchen"],
    ];
    H.forEach(([text, soll]) => { const f = fbVerstehen(text).felder; pruef("Hörfehler: " + text, f["Tätigkeit"] === soll, f["Tätigkeit"]); });
    pruef("Hörfehler: Hektor = Hektar, Meis = Mais, Triti Karle = Triticale", (() => { const a = fbVerstehen("8 Hektor Meis gesät").felder, b = fbVerstehen("5 Hektar Triti Karle gedroschen").felder; return a.Menge === "8" && a.Einheit === "ha" && a.Kultur === "Mais" && b.Kultur === "Triticale"; })());
    pruef("Hörfehler: Geratenes wird gefragt, Sicheres nicht", /geflogen.*gepflügt/.test(fbVerstehen("12 Hektar geflogen").hinweise.join()) && !fbVerstehen("8 Hektar Flügen").hinweise.length);
    [["4.6 Hektar gepflügt", "4,6", "ha"], ["heute 4,6 Hektar gepflügt", "4,6", "ha"], ["vier Komma sechs Hektar gepflügt", "4,6", "ha"], ["12.5 ha gegrubbert", "12,5", "ha"], ["1.200 Liter Wasser gefahren", "1200", "l"]].forEach(([t, m, e]) => {
      const f = fbVerstehen(t).felder; pruef(`Punkt statt Komma: „${t}“ → ${m} ${e}`, f.Menge === m && f.Einheit === e, `${f.Menge} ${f.Einheit}`); });
    pruef("Punkt im Datum bleibt Datum („am 4.6. 8 Hektar“)", (() => { const f = fbVerstehen("am 4.6. 8 Hektar gepflügt").felder; return /-06-04$/.test(f.Datum) && f.Menge === "8" && f.Einheit === "ha"; })(), JSON.stringify(fbVerstehen("am 4.6. 8 Hektar gepflügt").felder));
    pruef("Kein Hörfehler: Ölwechsel und Melken werden keine Feldarbeit", !fbVerstehen("3 Stunden Öl gewechselt").felder["Tätigkeit"] && !fbVerstehen("2 Stunden gemolken").felder["Tätigkeit"]);
    pruef("Zwei Arbeiten in einem Satz: Hinweis", /Zwei Arbeiten.*Pflügen und Grubbern/.test(fbVerstehen("8 Hektar gepflügt und 5 Hektar gegrubbert").hinweise.join()) && !/Zwei Arbeiten/.test(fbVerstehen("heute 8 Hektar Weizen gespritzt und gedüngt").hinweise.join()));
    {
      const k = fbKontext(), R = (...a) => a.map(x => (Array.isArray(x) ? x : [x]).map(t => ({transcript: t})));
      pruef("Aufnahme: passendste Lesart gewinnt", fbSprachText(R(["heute 8 Hektar Flüge Nagel", "heute 8 Hektar gepflügt Nagel"]), k) === "heute 8 Hektar gepflügt Nagel");
      pruef("Aufnahme: Android-Wiederholungen fallen weg", fbSprachText(R("heute", "heute bei", "heute bei Nagel", "3 Stunden gemäht"), k) === "heute bei Nagel 3 Stunden gemäht", fbSprachText(R("heute", "heute bei", "heute bei Nagel", "3 Stunden gemäht"), k));
      // ganze Aufnahme mit nachgebautem Mikrofon: Text wird verbessert, Original bleibt gespeichert
      $fb("fbText").value = "";
      fbGehoert = null;
      const roh = fbSprachText(R("gestern 5 Hektar Flügen"), k), h = fbHoerfehler(roh, k);
      $fb("fbText").value = h.text; fbGehoert = {roh, text: h.text, geraten: h.geraten}; fbTextAuswerten();
      pruef("Aufnahme: im Textfeld steht „Pflügen“", $fb("fbText").value === "gestern 5 Hektar Pflügen" && $fb("fbForm").elements["Tätigkeit"].value === "Pflügen", $fb("fbText").value);
      fbFormularLeeren();
      $fb("fbText").value = "heute 3 Hektar irgendwas"; fbTextAuswerten();
      const kn = [...document.querySelectorAll("#fbErkannt [data-arbeit]")].find(b => b.textContent === "Pflügen");
      pruef("Tätigkeit nicht verstanden: Knöpfe zum Antippen", !!kn); if (kn) kn.click();
      pruef("… ein Tipp füllt die Tätigkeit", $fb("fbForm").elements["Tätigkeit"].value === "Pflügen" && !document.querySelector("#fbErkannt [data-arbeit]"));
      fbFormularLeeren();
      const ft = $fb("fbForm").elements["Tätigkeit"]; ft.value = "Flügen"; ft.dispatchEvent(new Event("change", {bubbles: true}));
      pruef("Direkt ins Feld diktiert: „Flügen“ wird „Pflügen“", ft.value === "Pflügen", ft.value);
      ft.value = "Zaun bauen"; ft.dispatchEvent(new Event("change", {bubbles: true}));
      pruef("Eigene Tätigkeiten bleiben stehen", ft.value === "Zaun bauen");
      fbFormularLeeren();
    }
    await fbAendern({typ: "mandant", mandant: {Kurzname: "Klaus Muster", Name: "", "Andere Namen": "", "Straße": "", "PLZ Ort": "", Notiz: ""}});
    pruef("„Klaus Muster“ wird nicht mit „Muster“ oder Klaus Nagel verwechselt", fbVerstehen("heute bei Klaus Muster 3 Hektar gespritzt").felder.Mandant === "Klaus Muster" && fbVerstehen("heute bei Muster 3 Hektar gespritzt").felder.Mandant === "Muster", fbVerstehen("heute bei Klaus Muster 3 Hektar gespritzt").felder.Mandant);
    fbAnwenden(fbGeladen.daten, {typ: "mandantZusammen", von: "Klaus Muster", nach: "Muster"}); fbSichtBerechnen();
    const mais = fbVerstehen("heute 12 ha Mais gesät").felder.Datum;
    pruef("„Mais“ wird nicht als Monat Mai gelesen", mais === fbHeuteIso(), mais);
    pruef("„Montage“ ist kein Wochentag", !fbVerstehen("Montage am Pflug repariert").felder.Datum);
  });
  await schritt("Eintragen", async () => {
    fbZeigeTab("eintragen");
    $fb("fbText").value = "heute für Nagel 2 Stunden gemulcht"; fbTextAuswerten();
    pruef("Vorschau erscheint", !$fb("fbErkannt").hidden && /für Nagel/.test($fb("fbErkannt").innerText));
    const vorher = fbArbeiten().length;
    $fb("fbVorschauOk").click(); await warte(1200);
    pruef("Eintrag gespeichert und übertragen", fbArbeiten().length === vorher + 1 && !fbOps.length, `${fbArbeiten().length} / ops ${fbOps.length}`);
    const rueck = document.querySelector("#fbGespeichert .fb-meldung button");
    rueck.click(); await warte(1000);
    pruef("Rückgängig löscht den Eintrag", fbArbeiten().length === vorher);
    $fb("fbText").value = "heute 3 Stunden gemulcht"; fbTextAuswerten();
    pruef("Ohne Mandant: Hinweis + Schnellknöpfe", !!document.querySelector(".fb-vorschau-mandant"));
    fbFormularLeeren();
    $fb("fbForm").elements["Tätigkeit"].value = "Walzen"; $fb("fbForm").elements["Menge"].value = "5";
    fbHatErgebnis = false; fbMikroStopp();
    pruef("Mikrofon aus ohne Ergebnis leert keine Felder", $fb("fbForm").elements["Tätigkeit"].value === "Walzen");
    fbFormularLeeren();
  });
  await schritt("Bearbeiten/Löschen", async () => {
    const id = fbArbeiten().find(a => a.ID === "T-001").ID;
    fbBearbeiten(id);
    const form = $fb("fbDialogForm"); form.elements["Menge"].value = "30"; form.requestSubmit(); await warte(1000);
    pruef("Bearbeiten speichert", String(fbArbeiten().find(a => a.ID === id).Menge) === "30");
    await fbAendern({typ: "neu", eintrag: {ID: "WEG-1", Datum: fbHeuteIso(), Mandant: "Eigen", "Tätigkeit": "Walzen"}});
    fbBearbeiten("WEG-1"); $fb("fbEintragLoeschen").click(); await warte(1000);
    pruef("Löschen entfernt den Eintrag", !fbArbeiten().some(a => a.ID === "WEG-1"));
  });
  await schritt("Funkloch", async () => {
    const echt = window.fetch;
    window.fetch = (u, o) => String(u).includes("8781") ? Promise.reject(new TypeError("offline")) : echt(u, o);
    const ok = await fbAendern({typ: "neu", eintrag: {ID: "OFF-1", Datum: fbHeuteIso(), Mandant: "Eigen", "Tätigkeit": "Walzen", Menge: 4, Einheit: "ha"}});
    pruef("Ohne Netz: Eintrag bleibt auf dem Gerät", !ok && fbOps.length === 1 && fbArbeiten().some(a => a.ID === "OFF-1" && a.__wartet));
    pruef("Ohne Netz: verständlicher Hinweis", /nicht erreichbar/i.test($fb("fbVerbindung").innerText), $fb("fbVerbindung").innerText);
    window.fetch = echt;
    await fbSync();
    pruef("Mit Netz: wird nachgereicht", !fbOps.length && fbArbeiten().some(a => a.ID === "OFF-1" && !a.__wartet));
  });
  await schritt("Zwei Geräte", async () => {
    const j = await hsAnfrage({aktion: "laden", fach: "feldbuch", schluessel: hsZugang.auth});
    const d = await hsEntschluesseln(j.daten);
    d.feldarbeiten.push({ID: "B-1", Datum: fbHeuteIso(), Mandant: "Muster", "Tätigkeit": "Mähen", Stunden: 3});
    await hsAnfrage({aktion: "speichern", fach: "feldbuch", schluessel: hsZugang.auth, daten: await hsVerschluesseln({...d, hochgeladen: new Date().toISOString()}), erwarteteVersion: j.version});
    await fbAendern({typ: "neu", eintrag: {ID: "A-1", Datum: fbHeuteIso(), Mandant: "Beispiel", "Tätigkeit": "Mulchen", Stunden: 2}});
    pruef("Gleichzeitig gespeichert: beide Einträge erhalten", fbArbeiten().some(a => a.ID === "B-1") && fbArbeiten().some(a => a.ID === "A-1"));
  });
  await schritt("Sparsam", async () => {
    const z = async () => (await (await fetch("http://127.0.0.1:8781/?zaehler=1")).json());
    await fbSync();
    const vor = await z();
    for (let i = 0; i < 5; i++) await fbAendern({typ: "neu", eintrag: {ID: "SP-" + i, Datum: fbHeuteIso(), Mandant: "Eigen", "Tätigkeit": "Walzen"}});
    const nach = await z();
    pruef("5 Änderungen = 5 Speichervorgänge, ohne extra Laden", nach.schreiben - vor.schreiben === 5 && nach.lesen === vor.lesen, JSON.stringify({s: nach.schreiben - vor.schreiben, l: nach.lesen - vor.lesen}));
    const v2 = await z(); await fbSync(); const n2 = await z();
    pruef("Neu laden ohne Änderung: 1 Abfrage, nichts gespeichert", n2.lesen - v2.lesen === 1 && n2.schreiben === v2.schreiben, JSON.stringify([n2.lesen - v2.lesen, n2.schreiben - v2.schreiben]));
    pruef("Gespeichert wird komprimiert + verschlüsselt", (await hsAnfrage({aktion: "laden", fach: "feldbuch"})).daten.z === "gz");
    // GitHub bremst (zu viele Anfragen): Eintrag bleibt auf dem Gerät, klare Meldung, später übertragen
    await fetch("http://127.0.0.1:8781/?sperre=1");
    await fbAendern({typ: "neu", eintrag: {ID: "SP-G", Datum: fbHeuteIso(), Mandant: "Eigen", "Tätigkeit": "Walzen"}});
    pruef("Gebremst: Eintrag bleibt, Meldung, angemeldet", hsZugang && fbOps.length === 1 && fbArbeiten().some(a => a.ID === "SP-G") && /zu viele Anfragen/.test(fbStatus.text) && /nichts verloren/.test($fb("fbVerbindung").innerText), fbStatus.text);
    await fetch("http://127.0.0.1:8781/?sperre=0");
    await fbSync();
    pruef("Danach: Eintrag übertragen", !fbOps.length && fbStatus.zustand === "ok");
    // GitHub-Schlüssel abgelaufen: NICHT abmelden (Daten bleiben), klare Meldung
    await fetch("http://127.0.0.1:8781/?schluesselweg=1");
    await fbAendern({typ: "neu", eintrag: {ID: "SP-S", Datum: fbHeuteIso(), Mandant: "Eigen", "Tätigkeit": "Walzen"}});
    pruef("Schlüssel abgelaufen: angemeldet bleiben, Hinweis „Claude Bescheid“", hsZugang && fbGeladen && fbOps.length === 1 && /Schlüssel/.test(fbStatus.text) && /Claude/.test(fbStatus.text), fbStatus.text);
    await fetch("http://127.0.0.1:8781/?schluesselweg=0");
    await fbSync();
    pruef("Schlüssel wieder gültig: übertragen", !fbOps.length && fbStatus.zustand === "ok");
    pruef("Ablaufdatum des Schlüssels bekannt", ghSchluesselAblauf() && ghSchluesselAblauf().getFullYear() === 2027);
  });
  await schritt("Umzug", async () => {
    // Gerät aus der Vercel-Zeit: hat Feldbuch + Kuhliste, das neue Fach ist leer → wird mitgenommen
    const vorher = fbArbeiten().length;
    await fetch("http://127.0.0.1:8781/?leeren=1");
    fbGeladen = {daten: fbKopie(fbGeladen.daten), version: "v2:feldbuch:17"}; lsSchreiben(FB_DATEN_KEY, fbGeladen);
    await fbSync();
    const fern = await hsAnfrage({aktion: "laden", fach: "feldbuch"});
    pruef("Umzug: Feldbuch dieses Geräts ins neue Fach übernommen", fbStatus.zustand === "ok" && fern.daten && /^gh:/.test(fbGeladen.version) && fbArbeiten().length === vorher && (await hsEntschluesseln(fern.daten)).feldarbeiten.length === vorher, fbStatus.text);
    if (herde){ await hsAbgleichen(); pruef("Umzug: Kuhliste übernommen", !!(await hsAnfrage({aktion: "laden", fach: "herde"})).daten, hsStatus.text); }
  });
  await schritt("Sicherheitsbremse", async () => {
    const echt = hsAnfrage;
    hsAnfrage = async n => n.aktion === "laden" && n.fach === "feldbuch" ? {ok: true, daten: null, version: null} : echt(n);
    const vorher = fbArbeiten().length;
    fbGeladen.version = "gh:veraltet";   // Speichern scheitert (Konflikt) → Gerät lädt neu und bekommt "leer"
    await fbAendern({typ: "neu", eintrag: {ID: "BR-1", Datum: fbHeuteIso(), Mandant: "Eigen", "Tätigkeit": "Walzen"}});
    hsAnfrage = echt;
    const server = await hsEntschluesseln((await hsAnfrage({aktion: "laden", fach: "feldbuch", schluessel: hsZugang.auth})).daten);
    pruef("„Leer“-Meldung überschreibt nichts", server.feldarbeiten.length >= vorher && fbStatus.zustand === "fehler", `${server.feldarbeiten.length} / ${fbStatus.zustand}`);
    await fbSync();
    pruef("Danach normal weiter", !fbOps.length && fbArbeiten().some(a => a.ID === "BR-1"));
  });
  await schritt("Rechnung", async () => {
    fbZeigeTab("liste"); $fb("fbFilterJahr").value = ""; $fb("fbAuswahlKnopf").click();
    ["T-002", "T-003", "A-1"].forEach(fbAuswahlUmschalten);
    $fb("fbAuswahlUebernehmen").click(); await warte(200);
    const knopf = document.querySelector('#fbDialog button[data-m="Muster"]');
    pruef("Mehrere Namen: Empfänger-Auswahl", !!knopf);
    knopf.click(); await warte(200);
    Object.values(fbRe.positionen).forEach(p => { p.preis = "40"; if (!p.menge) p.menge = "1"; });
    fbRenderRePositionen();
    await fbRechnungErstellen(); await warte(300);
    const re = fbDaten.rechnungen[fbDaten.rechnungen.length - 1];
    pruef("Rechnung erstellt", re && re.Mandant === "Muster" && re.Positionen.length === 3, $fb("fbReInfo").innerText);
    pruef("„Beispiel“-Arbeit auf Muster umgeschrieben", fbArbeiten().find(a => a.ID === "A-1").Mandant === "Muster");
    pruef("Arbeiten als abgerechnet markiert", ["T-002", "T-003", "A-1"].every(id => fbArbeiten().find(a => a.ID === id).Rechnung === re["Rechnungs-Nr."]));
    pruef("Nummer fortlaufend (2026-005)", re["Rechnungs-Nr."] === new Date().getFullYear() + "-005", re["Rechnungs-Nr."]);
    const pdf = await fbRechnungPdf(document.querySelector("#rechnungDruck .re-blatt"), "t.pdf");
    pruef("Rechnungs-PDF entsteht", pdf.size > 20000, pdf.size);
    $fb("reZu").click();
    await fbAendern({typ: "bezahlt", nr: re["Rechnungs-Nr."], firma: re.Firma, datum: fbHeuteIso()});
    pruef("Als bezahlt markiert", fbZahlStatus(fbDaten.rechnungen.find(r => r["Rechnungs-Nr."] === re["Rechnungs-Nr."])).art === "bezahlt");
    const st = await fbSofort({typ: "storno", nr: re["Rechnungs-Nr."], firma: re.Firma, datum: fbHeuteIso()});
    pruef("Storno: Arbeiten wieder offen", ["T-002", "T-003"].every(id => !fbArbeiten().find(a => a.ID === id).Rechnung));
    const sr = fbDaten.rechnungen.find(x => x["Rechnungs-Nr."] === st.nr && x.Firma === re.Firma);
    pruef("Storno: Stornorechnung mit eigener Nummer", sr && sr.Art === "Storno" && sr["Storno zu"] === re["Rechnungs-Nr."] && st.nr === new Date().getFullYear() + "-006" && sr.Brutto === -re.Brutto, JSON.stringify(st));
    pruef("Storno: Original verweist auf Stornorechnung", fbDaten.rechnungen.find(x => x["Rechnungs-Nr."] === re["Rechnungs-Nr."])["Storniert durch"] === st.nr);
    const nochmal = await fbSofort({typ: "storno", nr: re["Rechnungs-Nr."], firma: re.Firma, datum: fbHeuteIso()});
    pruef("Storno doppelt (Wiederholung) → keine zweite Stornorechnung", nochmal.nr === st.nr && fbDaten.rechnungen.filter(x => x.Art === "Storno").length === 1);
    let fehler = "";
    try { await fbSofort({typ: "rechnung", firma: "Testhof", mandant: "Eigen", datum: fbHeuteIso(), positionen: [{id: "T-001", menge: 1, preis: 1}]}); } catch(e) { fehler = e.message; }
    pruef("Eigene Arbeiten nicht abrechenbar", /nicht abgerechnet/.test(fehler), fehler);
  });
  await schritt("Preise/Stammdaten", async () => {
    await fbAendern({typ: "standardpreise", liste: [{"Tätigkeit": "Mähen", Einheit: "h", "Preis (€)": 70}]});
    pruef("Standardpreis wird vorgeschlagen", fbPreisVorschlag("Mähen", "h", "Beispiel") === 70);
    await fbAendern({typ: "firma", alt: "Testhof", felder: {...fbDaten.firmen[0], "Letzte Rechnungs-Nr.": new Date().getFullYear() + "-041"}});
    pruef("Letzte Rechnungsnummer übernommen", fbNaechsteNr("Testhof", fbHeuteIso()) === new Date().getFullYear() + "-042");
    await fbAendern({typ: "mandant", mandant: {Kurzname: "Doppelt", Name: "", "Andere Namen": "", "Straße": "", "PLZ Ort": "", Notiz: ""}});
    await fbAendern({typ: "neu", eintrag: {ID: "DP-1", Datum: fbHeuteIso(), Mandant: "Doppelt", "Tätigkeit": "Mähen", Stunden: 1}});
    await fbAendern({typ: "mandantZusammen", von: "Doppelt", nach: "Nagel"});
    pruef("Zusammenführen", fbArbeiten().find(a => a.ID === "DP-1").Mandant === "Nagel" && !fbDaten.mandanten.some(m => m.Kurzname === "Doppelt"));
    fbZeigeTab("stamm");
    const inp = document.querySelector("#fbStPreise input[data-k='Preis (€)']");
    inp.value = "99"; inp.dispatchEvent(new Event("input", {bubbles: true}));
    fbRenderAlles();
    pruef("Ungespeicherte Eingabe überlebt Abgleich", document.querySelector("#fbStPreise input[data-k='Preis (€)']").value === "99");
    fbZeigeTab("eintragen");
  });
  await schritt("Doku", async () => {
    await fbAendern({typ: "neu", eintrag: {ID: "PS-1", Datum: fbHeuteIso(), Mandant: "Eigen", "Tätigkeit": "Pflanzenschutz", Kultur: "Mais", "Ort / Schlag": "Testacker", Menge: 10, Einheit: "ha", "Mittel / Dünger": "Laudis 1,4 + Spectrum 0,9", BBCH: "14"}});
    await fbAendern({typ: "neu", eintrag: {ID: "DU-1", Datum: fbHeuteIso(), Mandant: "Eigen", "Tätigkeit": "Düngen", Kultur: "Mais", "Ort / Schlag": "Testacker", Menge: 10, Einheit: "ha", "Mittel / Dünger": "KAS 2 dt/ha"}});
    await fbAendern({typ: "mittel", liste: [{Name: "KAS", Art: "Mineraldünger", "Zulassungs-Nr.": "", N: "27", "N verfügbar": "", P2O5: "", Bezug: "%"}]});
    fbZeigeTab("doku");
    const ps = fbPsZeilen(String(new Date().getFullYear()), "Eigen"), du = fbDuengeZeilen(String(new Date().getFullYear()), "Eigen");
    pruef("PS-Doku: eine Zeile je Mittel", ps.filter(z => z.a.ID === "PS-1").length === 2);
    pruef("Dünge-Doku: KAS 2 dt/ha = 54 kg N/ha", du.find(z => z.a.ID === "DU-1").n === "54");
    for (const [art, fmt] of [["ps", "pdf"], ["ps", "csv"], ["duenger", "pdf"], ["duenger", "csv"]]){
      const d = await fbDokuDatei(art, fmt);
      pruef(`Doku ${art} ${fmt} entsteht`, d.datei.size > 100, d.datei.size);
    }
    pruef("„Was fehlt noch?“ wird angezeigt", $fb("fbDokuCheck").innerText.length > 20);
    fbZeigeTab("eintragen");
  });
  await schritt("Sicherung", async () => {
    let gesichert = [];
    const echt = fbSichern; fbSichern = async (name, inhalt) => { gesichert.push([name, (inhalt.size || inhalt.length)]); return "gespeichert"; };
    fbExportCsv(); fbExportJson();
    fbSichern = echt;
    pruef("Excel-CSV und Sicherung entstehen", gesichert.length === 2 && gesichert.every(g => g[1] > 100), JSON.stringify(gesichert));
  });
  await schritt("Alle Reiter", async () => {
    for (const t of FB_TABS){ fbZeigeTab(t); await warte(150); }
    pruef("Alle Reiter zeichnen ohne Fehler", true);
    fbZeigeTab("eintragen");
  });
  await schritt("Liste", async () => {
    fbZeigeTab("liste"); $fb("fbFilterJahr").value = ""; fbListeFilter = "alle"; fbRenderListe();
    const L = () => $fb("fbListeBody");
    pruef("Liste: alte Häkchen weg, Filter-Knöpfe da", !$fb("fbNurOffen") && !$fb("fbNurPruefen") && $fb("fbChips").querySelectorAll(".fb-chip").length === 5);
    pruef("Liste: nach Monaten gruppiert", L().querySelectorAll(".fb-monat").length >= 2, L().querySelectorAll(".fb-monat").length);
    await fbAendern({typ: "neu", eintrag: {ID: "L-1", Datum: fbHeuteIso(), Mandant: "Muster", "Tätigkeit": "Mähen", Kultur: "Grünland", "Ort / Schlag": "Hinterwiese", Menge: "", Einheit: "", Stunden: "2,5", "Mittel / Dünger": "", Bemerkung: "Zaun am Bach kaputt", Rechnung: "", "Prüfen": ""}});
    const zeile = L().querySelector('[data-id="L-1"]');
    pruef("Liste zeigt alle Angaben inkl. Bemerkung", zeile && /Mähen Grünland/.test(zeile.innerText) && /2,5 Std/.test(zeile.innerText) && /Hinterwiese/.test(zeile.innerText) && /Zaun am Bach/.test(zeile.innerText), zeile && zeile.innerText);
    await fbAendern({typ: "neu", eintrag: {ID: "L-LANG", Datum: fbHeuteIso(), Mandant: "Beispiel", "Tätigkeit": "Pflanzenschutz", Kultur: "Winterweizen", "Ort / Schlag": "Oberfeld hinter dem Wald", Menge: "9,6", Einheit: "ha", Stunden: "", "Mittel / Dünger": "Herbizid: Vulcanus 0,4 + Trinity 2,0 + Netzmittel 0,1", Bemerkung: "2.10.–7.10.; WW Optimist 190 kg/ha, Bicross 180 kg/ha; Getreide gesamt 91,44 ha (Display 101,49), 2,8 ha/h, 10,1 l/ha, 1022 l, 36 Motorstunden, Arbeitszeit 20,2, 8,2 km/h, sehrlangeswortohneleerzeichenzumtestenderbreite", Rechnung: "", "Prüfen": ""}});
    const breite = () => { const t = L().querySelector(".fb-tab"); return [t.scrollWidth, $fb("fbListe").clientWidth]; };
    pruef("Lange Texte: Tabelle bleibt im Kasten (PC)", breite()[0] <= breite()[1] + 1, JSON.stringify(breite()));
    {
      // PC-Ansicht: Zeilen sind echte Tabellenzeilen über die ganze Breite (früher machte die E-Rechnung-Regel „.fb-e“ sie zu schmalen Kästchen)
      const z = L().querySelector('[data-id="L-LANG"]'), t = L().querySelector(".fb-tab"), arb = z.querySelector(".c-arbeit");
      const info = {display: getComputedStyle(z).display, zeile: Math.round(z.getBoundingClientRect().width), tabelle: Math.round(t.getBoundingClientRect().width), arbeit: Math.round(arb.getBoundingClientRect().width), rand: getComputedStyle(z).borderTopStyle};
      pruef("PC-Liste: Zeilen über ganze Breite, Spalte Arbeit breit genug", info.display === "table-row" && Math.abs(info.zeile - info.tabelle) <= 2 && info.arbeit >= 200 && info.rand === "none", JSON.stringify(info));
      const kopfX = L().querySelector("thead th:nth-child(3)").getBoundingClientRect().left;
      pruef("PC-Liste: Seite lässt sich nicht seitlich schieben", document.documentElement.scrollWidth <= innerWidth + 1, [document.documentElement.scrollWidth, innerWidth]);
      pruef("E-Rechnung-Schildchen hat eigenen Namen (kein „fb-e“ mehr)", !/<small class="fb-e">/.test(document.documentElement.innerHTML) && [...document.styleSheets].every(sh => { try { return ![...sh.cssRules].some(r => r.selectorText === ".fb-e"); } catch (e) { return true; } }));
      pruef("PC-Liste: Arbeit steht unter der Überschrift", Math.abs(arb.getBoundingClientRect().left - kopfX) <= 2, [arb.getBoundingClientRect().left, kopfX]);
    }
    pruef("Spalte Ort/Schlag entfernt, Schlag steht bei der Arbeit", !/Ort \/ Schlag/.test(L().querySelector("thead").innerText) && /Oberfeld hinter dem Wald/.test(L().querySelector('[data-id="L-LANG"] .c-arbeit').innerText));
    // neue Notiz
    $fb("fbAuswahlKnopf").click(); $fb("fbNotizNeu").click(); await warte(50);
    const f = $fb("fbNotizForm");
    f.elements.Bemerkung.value = "Drainage am Oberfeld prüfen"; f.elements.Mandant.value = "Muster"; f.requestSubmit(); await warte(400);
    const notiz = fbArbeiten().find(a => fbIstNotiz(a) && /Drainage/.test(a.Bemerkung));
    pruef("Notiz gespeichert", notiz && notiz.Datum === fbHeuteIso());
    if (fbAuswahl) $fb("fbAuswahlKnopf").click();
    pruef("Notiz nicht abzurechnen", notiz && !fbOffeneFuer("Muster").includes(notiz) && !fbAbzurechnen(notiz));
    $fb("fbChips").querySelector('[data-filter="notiz"]').click();
    pruef("Knopf „Notizen“ zeigt nur Notizen", [...L().querySelectorAll(".fb-e")].length >= 1 && [...L().querySelectorAll(".fb-e")].every(e => e.classList.contains("notiz")));
    // alte Notiz übernehmen
    pruef("Alte Notizen werden angeboten", /Testnotiz/.test($fb("fbAltNotizen").innerText));
    $fb("fbAltNotizen").querySelector("[data-alt-ueber]").click(); await warte(50);
    $fb("fbNotizForm").requestSubmit(); await warte(400);
    pruef("Alte Notiz übernommen", !(fbDaten.notizen || []).length && fbArbeiten().some(a => fbIstNotiz(a) && /Testnotiz/.test(a.Bemerkung)) && !$fb("fbAltNotizen").innerText.trim());
    // Rechnung aus der Liste öffnen
    await fbSofort({typ: "rechnung", firma: "Testhof", mandant: "Muster", datum: fbHeuteIso(), positionen: [{id: "L-1", menge: 2.5, preis: 50}]});
    $fb("fbChips").querySelector('[data-filter="abgerechnet"]').click();
    const link = L().querySelector('[data-id="L-1"] .fb-re-link');
    pruef("Abgerechnet zeigt Rechnungs-Knopf", !!link && [...L().querySelectorAll(".fb-e")].every(e => e.querySelector(".fb-re-link")));
    link.click(); await warte(300);
    pruef("Tipp auf Rechnung öffnet die Rechnung", new RegExp(link.dataset.re).test($fb("rechnungDruck").innerText) && !document.querySelector("#fbDialog[open]"));
    $fb("reZu").click();
    $fb("fbChips").querySelector('[data-filter="offen"]').click();
    pruef("„Noch abzurechnen“ ohne Eigene/Notizen/Abgerechnete", [...L().querySelectorAll(".fb-e")].every(e => { const a = fbArbeiten().find(x => x.ID === e.dataset.id); return fbAbzurechnen(a); }));
    $fb("fbAuswahlKnopf").click();
    pruef("Auswahl: Notizen nicht wählbar", (() => { const n = fbArbeiten().find(fbIstNotiz); fbAuswahlUmschalten(n.ID); return !fbAuswahl.has(n.ID); })());
    $fb("fbAuswahlKnopf").click();
    pruef("Auswahl beenden", !fbAuswahl && $fb("fbAuswahlLeiste").hidden && /Auswählen/.test($fb("fbAuswahlKnopf").textContent));
    // Auswählen → Notiz zu mehreren Arbeiten (auch zu einer abgerechneten)
    $fb("fbChips").querySelector('[data-filter="alle"]').click();
    $fb("fbAuswahlKnopf").click();
    ["T-001", "T-003"].forEach(fbAuswahlUmschalten);
    pruef("Auswahl: Leiste mit Notiz + Rechnung", $fb("fbAuswahlNotiz") && $fb("fbAuswahlUebernehmen") && !$fb("fbAuswahlUebernehmen").disabled && /2 Arbeiten ausgewählt/.test($fb("fbAuswahlLeiste").innerText), $fb("fbAuswahlLeiste").innerText);
    $fb("fbAuswahlNotiz").click(); await warte(50);
    $fb("fbNotizZuForm").elements.text.value = "Steine abgelesen"; $fb("fbNotizZuForm").requestSubmit(); await warte(500);
    const t3 = fbArbeiten().find(a => a.ID === "T-003"), t1 = fbArbeiten().find(a => a.ID === "T-001");
    pruef("Notiz an beide Arbeiten angehängt", t3.Bemerkung === "Steine abgelesen" && t1.Bemerkung === "Steine abgelesen", JSON.stringify([t3.Bemerkung, t1.Bemerkung]));
    pruef("Notiz ist in der Liste sichtbar", /Steine abgelesen/.test(L().querySelector('[data-id="T-001"]').innerText) && !fbAuswahl);
    // Auswählen → Rechnung: alles Ausgewählte kommt drauf, auch eine eigene Arbeit (wird umgeschrieben)
    $fb("fbAuswahlKnopf").click();
    ["T-003", "T-001"].forEach(fbAuswahlUmschalten);
    $fb("fbAuswahlUebernehmen").click(); await warte(200);
    const empf = document.querySelector('#fbDialog[open] button[data-m="Muster"]');
    pruef("Eigene + fremde Arbeit: fragt nach Empfänger", !!empf);
    if (empf) empf.click(); await warte(200);
    pruef("Rechnung erstellen nimmt alle ausgewählten", fbTab === "rechnung" && fbRe.mandant === "Muster" && [...fbRe.vorauswahl].sort().join() === "T-001,T-003" && fbRePosListe().length >= 2, JSON.stringify([fbTab, fbRe.mandant, [...(fbRe.vorauswahl || [])]]));
    pruef("Rechnungsseite zeigt „Zurück zur Liste“", !$fb("fbReZurueck").hidden);
    fbZeigeTab("liste");
    pruef("Zurück zur Liste: Auswahl bleibt erhalten", fbAuswahl && fbAuswahl.has("T-001") && fbAuswahl.has("T-003"));
    $fb("fbAuswahlKnopf").click();   // Auswahl beenden
    pruef("Auswahl beenden vergisst die gemerkte Auswahl", !fbAuswahl && !fbAuswahlMerken);
    $fb("fbAuswahlKnopf").click();
    $fb("fbAuswahlLeiste").querySelector("[data-auswahl-ende]").click();
    pruef("„✕ Beenden“ in der Auswahl-Leiste beendet die Auswahl", !fbAuswahl && $fb("fbAuswahlLeiste").hidden);
    // Schon abgerechnete Arbeit nochmal abrechnen: auswählbar, deutlich markiert, mit Rückfrage
    $fb("fbAuswahlKnopf").click();
    fbAuswahlUmschalten("L-1");
    const alteNr = fbArbeiten().find(a => a.ID === "L-1").Rechnung;
    pruef("Abgerechnete auswählbar + Warnung in der Leiste", fbAuswahl.has("L-1") && new RegExp("schon abgerechnet \\(" + alteNr).test($fb("fbAuswahlLeiste").innerText), $fb("fbAuswahlLeiste").innerText);
    $fb("fbAuswahlUebernehmen").click(); await warte(300);
    pruef("Rechnungsseite zeigt „schon in Rechnung“", fbTab === "rechnung" && /schon in Rechnung/.test($fb("fbRePositionen").innerText) && fbReAuswahl().some(p => p.id === "L-1"), $fb("fbRePositionen").innerText.slice(0, 200));
    let frage = "";
    const echtConfirm = window.confirm; window.confirm = m => { frage = m; return true; };
    fbRe.positionen["L-1"].preis = "";
    await fbRechnungErstellen();
    pruef("Fehlender Preis: große Meldung + rot markiert", !$fb("fbReMeldung").hidden && /fehlt noch Menge oder Preis/.test($fb("fbReMeldung").innerText) && $fb("fbRePositionen").querySelector('tr[data-id="L-1"] [data-k="preis"].fehlt'));
    fbRe.positionen["L-1"].preis = "50";
    await fbRechnungErstellen(); await warte(300);
    window.confirm = echtConfirm;
    const l1neu = fbArbeiten().find(a => a.ID === "L-1");
    pruef("Rückfrage warnt vor doppelter Abrechnung", /ACHTUNG/.test(frage) && frage.includes(alteNr), frage.slice(0, 200));
    pruef("Nochmal abgerechnet: neue Nummer, alte vermerkt", l1neu.Rechnung && l1neu.Rechnung !== alteNr && String(l1neu["Rechnung vorher"]).includes(alteNr) && /erstellt/.test($fb("fbReMeldung").innerText), JSON.stringify([l1neu.Rechnung, l1neu["Rechnung vorher"], $fb("fbReMeldung").innerText]));
    $fb("reZu").click();
    fbZeigeTab("liste"); fbListeFilter = "alle"; fbRenderListe();
    pruef("Liste zeigt 2× abgerechnet", /\(2×\)/.test(L().querySelector('[data-id="L-1"]').innerText));
    // Rechnung aus Auswahl: oben nur die ausgewählte, die übrigen offenen zugeklappt
    fbZeigeTab("liste"); $fb("fbAuswahlKnopf").click();
    const offeneMuster = fbOffeneFuer("Muster").map(a => a.ID);
    fbAuswahlUmschalten(offeneMuster[0]);
    $fb("fbAuswahlUebernehmen").click(); await warte(300);
    const obenIds = () => [...$fb("fbRePositionen").querySelectorAll(":scope > .table-scroll tr[data-id]")].map(t => t.dataset.id);
    const weitBox = $fb("fbReWeitere");
    pruef("Rechnung: oben nur die ausgewählte Arbeit", obenIds().join() === offeneMuster[0], JSON.stringify(obenIds()));
    pruef("Rechnung: übrige offene zugeklappt mit Anzahl", offeneMuster.length < 2 || (weitBox && !weitBox.open && weitBox.querySelector("summary").innerText.includes("(" + (offeneMuster.length - 1) + ")")), weitBox && weitBox.querySelector("summary").innerText);
    if (weitBox && offeneMuster.length > 1){
      const cb = weitBox.querySelector(`tr[data-id="${offeneMuster[1]}"] input[data-k="an"]`);
      cb.checked = true; cb.dispatchEvent(new Event("input", {bubbles: true})); await warte(100);
      pruef("Aufgeklappt anhaken holt die Arbeit nach oben", obenIds().includes(offeneMuster[1]) && fbReAuswahl().length === 2, JSON.stringify(obenIds()));
    }
    fbZeigeTab("liste");
    // zwei Änderungen direkt hintereinander: beide müssen ankommen
    const p1 = fbAendern({typ: "aendern", id: "T-001", felder: {"Ort / Schlag": "Testacker Nord"}});
    const p2 = fbAendern({typ: "aendern", id: "T-003", felder: {"Ort / Schlag": "Bachwiese"}});
    const [u1, u2] = await Promise.all([p1, p2]);
    pruef("Zwei schnelle Änderungen: beide sofort übertragen", u1 && u2 && !fbOps.length, JSON.stringify([u1, u2, fbOps.length]));
  });
  await schritt("Einstellungen", async () => {
    const M = "http://127.0.0.1:8781/";
    navigiere("einstellungen"); await warte(200);
    pruef("Einstellungen-Seite öffnet", !document.getElementById("viewEinstellungen").hidden && /Einstellungen/.test(document.title));
    pruef("Einstellungen zeigt angemeldet", /Angemeldet/.test(document.getElementById("einstZugang").innerText) && !$fb("fbPwAendernForm").closest(".einst-karte").hidden);
    pruef("Kuhliste hat kein „Gerät trennen“ mehr", !/trennen/i.test(document.getElementById("hofSpeicher").innerText));
    // Server hakt kurz: angemeldet bleiben, von selbst nochmal versuchen
    await fetch(M + "?stoerung=1");
    await fbSync();
    pruef("Server-Störung meldet nicht ab", hsZugang && fbStatus.zustand === "fehler" && /automatisch/.test($fb("fbVerbindung").innerText), fbStatus.text);
    for (let i = 0; i < 125 && fbStatus.zustand !== "ok"; i++) await warte(200);
    pruef("Nach Störung von selbst wieder verbunden", hsZugang && fbStatus.zustand === "ok", fbStatus.text);
    // Abmelden nur über Einstellungen
    document.getElementById("einstAbmelden").click(); await warte(100);
    pruef("Abmelden entfernt Zugang und Feldbuch-Kopie", !hsZugang && !fbGeladen && !localStorage.getItem("poolehof-hofspeicher-v1") && !document.getElementById("navPunktEinst").hidden);
    // Störung beim Anmelden darf nicht "Passwort falsch" sagen
    await fetch(M + "?stoerung=1");
    let fehler = ""; try { await hsAnmelden("test-4711"); } catch(e) { fehler = e.message; }
    pruef("Störung beim Anmelden ≠ „Passwort falsch“", !hsZugang && fehler && !/falsch/i.test(fehler), fehler);
    fehler = ""; try { await hsAnmelden("falsch-123"); } catch(e) { fehler = e.message; }
    pruef("Falsches Passwort wird erkannt", !hsZugang && /falsch/i.test(fehler), fehler);
    renderEinstellungen();
    document.getElementById("einstPasswort").value = "test-4711";
    document.getElementById("einstForm").requestSubmit();
    for (let i = 0; i < 60 && !(hsZugang && fbStatus.zustand === "ok" && fbArbeiten().length); i++) await warte(200);
    pruef("Anmelden in Einstellungen lädt Feldbuch wieder", hsZugang && fbStatus.zustand === "ok" && fbArbeiten().length >= 4, fbStatus.text);
    // "Als App installieren" (Chrome/Android bieten das per beforeinstallprompt an)
    navigiere("einstellungen");
    pruef("Installieren: Anleitung sichtbar", /App installieren|Startbildschirm|Home-Bildschirm/.test(document.getElementById("einstInstall").innerText));
    let gefragt = false;
    const ev = new Event("beforeinstallprompt"); ev.prompt = async () => { gefragt = true; }; ev.userChoice = Promise.resolve({outcome: "accepted"});
    window.dispatchEvent(ev); await warte(50);
    const ik = document.getElementById("einstInstallKnopf");
    pruef("Installieren: Knopf erscheint, wenn der Browser es anbietet", !!ik);
    if (ik){ ik.click(); await warte(100); }
    pruef("Installieren: Knopf fragt den Browser, danach „Installiert“", gefragt && /Installiert/.test(document.getElementById("einstInstall").innerText));
    renderEinstellungen();
    pruef("Installiert bleibt nach Neuzeichnen", /Installiert/.test(document.getElementById("einstInstall").innerText));
    navigiere("feld");
  });
  await schritt("Zuchtplanung", async () => {
    pruef("Lely-Teil entfernt (kein Screenshot-Feld, keine Ergebnisliste, kein Strg+V)", !document.getElementById("lelyFile") && !document.getElementById("bsResult") && !document.getElementById("lelyBildDialog") &&
      typeof lelyDatei === "undefined" && typeof ladeTesseract === "undefined" && !/Lely/.test(document.getElementById("viewZucht").innerText));
    // Zuchtwert-Liste mit amerikanischen Zuchtwerten (erfundene Tiere) → Holstein/Fleischrasse
    pruef("Netrind-Anleitung + ZWS-Erinnerung entfernt", !document.getElementById("herdeAnleitung") && !document.getElementById("zwsHinweis") && !document.getElementById("tabBadge"));
    pruef("Umbenannt: Holstein oder Fleischrasse", /Holstein oder Fleischrasse/.test(document.getElementById("tabBtnBesamung").innerText) && !/British/.test(document.body.innerHTML));
    // 10 melkende Kühe (i 0–9), 10 Jungvieh (i 10–19); PTAM steigt mit i; i=19 hat PTAT unter 0 (KO)
    const usKopf = "OHR;STALL;RAS;GEBURT;LAKT;VATERNAME;MVNAME;PI_RZE;RZG_ZW;PI_PTAM;PI_PTAF;PI_NM;PI_SCS;PI_DPR;PI_TPI;PI_PTAT;Grp";
    const usZeile = i => [`DE 08 123 456${String(70 + i).padStart(2, "0")}`, i < 10 ? 100 + i : "", 1, `0${1 + (i % 9)}.03.202${i < 10 ? 2 : 5}`, i < 10 ? 1 + (i % 3) : 0,
      `Vater${i}`, `MV${i}`, "1.500", 100, `${200 + i * 50}`, 40, `${300 + i}`, (3 - i * 0.01).toFixed(2).replace(".", ","), "0,1", "2.800", i === 19 ? "-0,20" : "0,50", 1 + (i % 4)].join(";");
    const usListe = [usKopf, ...Array.from({length: 20}, (_, i) => usZeile(i))].join("\r\n");
    await uebernehmeDatei(new File([usListe], "Zuchtwerte USA.csv", {type: "text/csv"}));
    pruef("Zuchtwert-Liste übernommen (20 Tiere)", herde && herdenTiere().length === 20, herde && herdenTiere().length);
    const hm = herde.mapping, hk = i => herde.header[i];
    pruef("Spalten erkannt: PTAM, SCS, DPR, PTAT, NM$, TPI, Stall, Laktation, Vater, MV", hk(hm.ptam) === "PI_PTAM" && hk(hm.scs) === "PI_SCS" && hk(hm.dpr) === "PI_DPR" && hk(hm.ptat) === "PI_PTAT" &&
      hk(hm.nm) === "PI_NM" && hk(hm.tpi) === "PI_TPI" && hk(hm.stall) === "STALL" && hk(hm.lakt) === "LAKT" && hk(hm.vater) === "VATERNAME" && hk(hm.mv) === "MVNAME" && hm.name < 0, JSON.stringify(hm));
    pruef("Deutsche Zuchtwerte (RZE/RZG) zählen nicht", !KUH_KRITERIEN.some(k => /rz/i.test(k.id)));
    pruef("Standard-Index: PTAM 65, SCS 15, DPR 10, PTAT 10, KO PTAT unter 0", bsSettings.gewichte.ptam === 65 && bsSettings.gewichte.scs === 15 && bsSettings.gewichte.dpr === 10 && bsSettings.gewichte.ptat === 10 && bsSettings.ko.ptat === 0 && bsSettings.quoteMelkend === 25 && bsSettings.quoteGesamt === 40 && bsSettings.melkendExtra === false, JSON.stringify(bsSettings));
    // Standard: KEIN eigener Anteil für melkende Kühe – die besten 40 % der ganzen Herde (hier das Jungvieh 81–88; 89 hat KO)
    let ein = einteilen();
    const hoAlle = () => ein.tiere.filter(t => t.rec === "ho").map(t => t.key.slice(-2)).sort().join();
    pruef("Ohne Häkchen „melkende extra“: beste 8 von 20, egal ob Jungvieh oder melkend", ein.st.ho === 8 && hoAlle() === "81,82,83,84,85,86,87,88" && ein.st.hoMelk === 0 && ein.st.hoJung === 8, JSON.stringify(ein.st) + " " + hoAlle());
    pruef("Ohne Häkchen: Feld „melkend %“ gesperrt, Kachel ohne Ziel", document.getElementById("quoteMelkend").disabled && !document.getElementById("melkendExtra").checked &&
      /Melkende Kühe\s*0 von 10\s*Holstein · 0 %(?!\s*\(Ziel)/.test(document.getElementById("hlZahlen").innerText) && !/melkend \d+ %/.test(document.getElementById("gewichtKurz").textContent), document.getElementById("hlZahlen").innerText);
    const mx = document.getElementById("melkendExtra"); mx.checked = true; mx.dispatchEvent(new Event("change"));
    bsAlsStandard();
    pruef("Häkchen setzen + als Standard speichern: Feld frei, Einstellung gespeichert", bsSettings.melkendExtra === true && ladeBsSettings().melkendExtra === true && !document.getElementById("quoteMelkend").disabled && /melkend 25 %/.test(document.getElementById("gewichtKurz").textContent));
    ein = einteilen();
    const hoKeys = g => ein.tiere.filter(t => t.rec === "ho" && t.gruppe === g).map(t => t.key.slice(-2)).sort().join();
    pruef("Melkend: beste 25 % → 3 von 10 Holstein (Kühe 77–79)", ein.st.hoMelk === 3 && hoKeys("melkend") === "77,78,79", JSON.stringify(ein.st) + " " + hoKeys("melkend"));
    pruef("Insgesamt 40 % → 8 von 20; Rest (5) an bestes Jungvieh ohne KO", ein.st.ho === 8 && ein.st.hoJung === 5 && hoKeys("jung") === "84,85,86,87,88", hoKeys("jung"));
    const koTier = ein.map.get("0812345689");
    pruef("KO: PTAT unter 0 → Fleischrasse, obwohl bester PTAM", koTier.rec === "bb" && koTier.ko.length === 1 && koTier.werte.ptam === 1150 && ein.st.ko === 1, JSON.stringify({rec: koTier.rec, ko: koTier.ko.map(k => k.id), platz: koTier.platzGruppe}));
    // SCS: kleiner ist besser
    const gw = {...bsSettings.gewichte}; bsSettings.gewichte = Object.fromEntries(Object.keys(gw).map(k => [k, k === "scs" ? 100 : 0]));
    const leerW = Object.fromEntries(KUH_KRITERIEN.map(k => [k.id, null]));
    const scsTest = bewerteHerde([{key: "a", werte: {...leerW, scs: 3.2}}, {key: "b", werte: {...leerW, scs: 2.6}}]);
    bsSettings.gewichte = gw;
    pruef("SCS: niedrigere Zellzahl = höherer Index", scsTest[0].key === "b" && scsTest[0].indexRZ > 100, JSON.stringify(scsTest.map(t => [t.key, t.indexRZ])));
    // Herdenliste: alle Tiere, sortier- und filterbar
    const zeilenHL = () => [...document.querySelectorAll("#hlBody tr")];
    pruef("Herdenliste zeigt alle 20 Tiere mit Index + Empfehlung", !document.getElementById("hlListe").hidden && zeilenHL().length === 20 && /Index/.test(document.getElementById("hlKopf").innerText) && zeilenHL().every(tr => /Holstein|Fleischrasse/.test(tr.innerText)));
    pruef("Kacheln: melkend 3 von 10, Jungvieh 5 von 10, Herde 8 von 20, KO 1", /3 von 10[\s\S]*5 von 10[\s\S]*8 von 20/.test(document.getElementById("hlZahlen").innerText) && /KO: PTAT unter 0/.test(document.getElementById("hlZahlen").innerText), document.getElementById("hlZahlen").innerText);
    document.querySelector('[data-hl-rec="ho"]').click();
    pruef("Filter Holstein: 8 Tiere", zeilenHL().length === 8 && zeilenHL().every(tr => tr.classList.contains("ho")));
    document.querySelector('[data-hl-gruppe="melkend"]').click();
    pruef("Filter Holstein + melkend: 3 Kühe", zeilenHL().length === 3);
    document.querySelector('[data-hl-rec="alle"]').click(); document.querySelector('[data-hl-gruppe="jung"]').click();
    pruef("Filter Jungvieh: 10 Tiere, KO markiert", zeilenHL().length === 10 && zeilenHL().some(tr => /KO: PTAT/.test(tr.innerText)));
    document.querySelector('[data-hl-gruppe="alle"]').click();
    const ptamSpalte = () => [...document.querySelectorAll("#hlKopf th")].findIndex(th => /PTAM/.test(th.innerText));
    const ptamWerte = () => zeilenHL().map(tr => zahl(tr.children[ptamSpalte()].innerText));
    document.querySelector('[data-sort="ptam"]').click();
    pruef("Sortieren nach PTAM: höchster zuerst", ptamWerte()[0] === 1150 && ptamWerte()[19] === 200, ptamWerte().join());
    document.querySelector('[data-sort="ptam"]').click();
    pruef("Nochmal klicken: umgedreht", ptamWerte()[0] === 200, ptamWerte().join());
    const suche = document.getElementById("hlSuche"); suche.value = "45675"; suche.dispatchEvent(new Event("input"));
    pruef("Suche nach Ohrmarke: 1 Tier", zeilenHL().length === 1 && /45675/.test(zeilenHL()[0].innerText));
    suche.value = "105"; suche.dispatchEvent(new Event("input"));
    pruef("Suche nach Stall-Nr.", zeilenHL().length === 1 && /45675/.test(zeilenHL()[0].innerText));
    suche.value = ""; suche.dispatchEvent(new Event("input"));
    document.querySelector('[data-sort="index"]').click();
    pruef("Startseite: Zahl der Tiere statt Netrind", /20 Tiere · Zuchtwerte vom/.test(document.getElementById("homeHerde").textContent), document.getElementById("homeHerde").textContent);
    // Empfehlung antippen = selbst umstellen, Quote bleibt (14.12.)
    {
      const zl = k => zeilenHL().find(z => z.innerText.includes(k.slice(-5))), kn = k => zl(k).querySelector("[data-hl-umstellen]");
      const alle = () => einteilen().tiere.filter(t => t.rec === "ho").map(t => t.key).sort().join(), vorher = alle();
      const K = "0812345679";
      kn(K).click();
      let e2 = einteilen(), hoch = e2.tiere.filter(t => t.nachgerueckt);
      pruef("Holstein antippen → Fleischrasse, Holstein durchgestrichen", kn(K).querySelector("s")?.innerText === "Holstein" && kn(K).querySelector(".rec.bb")?.innerText.startsWith("Fleischrasse") && /selbst gewählt/.test(kn(K).innerText) && zl(K).classList.contains("bb"), kn(K).innerText);
      pruef("Quote bleibt: 8 von 20, genau die nächstbeste Kuh (76) rückt nach", e2.st.ho === 8 && e2.st.hoMelk === 3 && hoch.length === 1 && hoch[0].key === "0812345676" && hoch[0].rec === "ho" && /nachgerückt/.test(kn("0812345676").innerText), JSON.stringify([e2.st, hoch.map(t => t.key)]));
      const ml = document.getElementById("hlMeldung");
      pruef("Meldung sagt, wer dafür Holstein bekommt", !ml.hidden && /Fleischrasse/.test(ml.innerText) && /Dafür jetzt .*Holstein/.test(ml.innerText) && /8 von 20 \(40\s%\)/.test(ml.innerText) && getComputedStyle(ml).position === "fixed", ml.innerText);
      pruef("Umgestellte Kuh: keine Bullenempfehlung mehr", !zl(K).querySelector("[data-paar-kuh]") && /selbst wählen/.test(zl(K).innerText));
      pruef("Umstellung ist gespeichert (übersteht Neustart)", ladeBsSettings().selbst[K] === "bb" && herde.einstellungen.selbst[K] === "bb");
      kn("0812345676").click();
      e2 = einteilen();
      pruef("Auch die nachgerückte Kuh umstellbar: Holstein durchgestrichen, wieder rückt eine nach", e2.st.ho === 8 && e2.st.hoMelk === 3 && kn("0812345676").querySelector("s")?.innerText === "Holstein" && e2.map.get("0812345675").rec === "ho", JSON.stringify(e2.st));
      document.querySelector('[data-hl-rec="selbst"]').click();
      pruef("Filter „Selbst“: 2 Tiere", zeilenHL().length === 2);
      kn("0812345676").click(); kn(K).click();
      pruef("Nochmal antippen: alles wie empfohlen, Filter springt auf Alle", alle() === vorher && !Object.keys(bsSettings.selbst).length && hl.rec === "alle" && zeilenHL().length === 20 && !document.querySelector('[data-hl-rec="selbst"]') && /wie empfohlen/.test(ml.innerText), ml.innerText);
      // andersrum: Fleischrasse → Holstein, dafür fällt die schwächste Holstein-Kuh der Gruppe raus
      kn("0812345670").click(); e2 = einteilen();
      pruef("Fleischrasse antippen → Holstein, dafür wird Kuh 77 Fleischrasse, Quote bleibt", e2.st.ho === 8 && e2.st.hoMelk === 3 && e2.map.get("0812345670").rec === "ho" && e2.map.get("0812345677").rec === "bb" && kn("0812345670").querySelector("s")?.innerText === "Fleischrasse" && /dafür getauscht/.test(kn("0812345677").innerText), JSON.stringify(e2.st));
      kn("0812345670").click();
      // ohne das Häkchen „melkend extra“ gilt dasselbe für die ganze Herde
      const mx = bsSettings.melkendExtra; bsSettings.melkendExtra = false;
      const best = einteilen().tiere.find(t => t.rec === "ho"); bsSettings.selbst = {[best.key]: "bb", "9999999999": "ho"}; e2 = einteilen();
      pruef("Ohne „melkend extra“: Quote bleibt auch; Tiere, die nicht mehr in der Liste sind, zählen nicht", e2.st.ho === 8 && e2.st.selbst === 1 && e2.map.get(best.key).empf === "ho" && bsSettings.selbst["9999999999"] === "ho");
      bsSettings.selbst = {}; bsSettings.melkendExtra = mx;
      pruef("Umstellungen werden beim Laden geprüft", JSON.stringify(selbstBereinigen({a: "ho", b: "quatsch", c: "bb"})) === '{"a":"ho","c":"bb"}' && JSON.stringify(selbstBereinigen(null)) === "{}");
      hlMeldungText = ""; speichereBsSettings(); werteAus(); ein = einteilen();
    }
    // Herdenliste: letzte Spalte „Bullenempfehlung“ statt „Gruppe“
    const kopf = () => [...document.querySelectorAll("#hlKopf th")].map(th => th.innerText.replace(/[▼▲↕]/g, "").trim());
    const spalte = name => kopf().findIndex(k => k.startsWith(name));
    pruef("Letzte Spalte „Bullenempfehlung“, keine Spalte „Gruppe“", /^Bullenempfehlung/.test(kopf().at(-1)) && !kopf().some(k => /^Gruppe/.test(k)), kopf().join(" | "));
    const gebSpalte = spalte("Geburt");
    pruef("Herdenliste: Geburt mit Punkten (TT.MM.JJJJ)", gebSpalte > 0 && zeilenHL().every(tr => /^\d{2}\.\d{2}\.\d{4}$/.test(tr.children[gebSpalte].innerText.trim())), zeilenHL().slice(0, 3).map(tr => tr.children[gebSpalte].innerText).join());
    pruef("Datum aus jeder Schreibweise deutsch", datumDeutsch("20240305") === "05.03.2024" && datumDeutsch("2024-3-5") === "05.03.2024" && datumDeutsch("5.3.2024") === "05.03.2024" && datumSortier("5.3.2024") === "20240305");
    const bulleVon = key => { const tr = zeilenHL().find(z => z.innerText.includes(key.slice(-5))); return tr ? tr.children[spalte("Bullenempfehlung")].innerText : null; };
    pruef("Tank leer: Holstein „kein Holstein-Bulle im Tank“, Fleischrasse „selbst wählen“", /kein Holstein-Bulle/.test(bulleVon("0812345679")) && /selbst wählen/.test(bulleVon("0812345670")), bulleVon("0812345679") + " / " + bulleVon("0812345670"));
    pruef("Tank: Hinweis wenn leer, nur Holstein (keine Rasse-Auswahl)", /Noch keine Bullen im Tank/.test(document.getElementById("tankListe").innerText) && !document.querySelector("#tankForm [name=rasse]"));
    // Bulle aus der Bullensuche übernehmen (Katalog der App, keine Hofdaten)
    for (let i = 0; i < 40 && !(state.bulls && state.bulls.length); i++) await warte(250);
    // --- Bullensuche (Katalog der App) ---
    navigiere("zucht"); zeigeTab("bullen"); await warte(100);
    const deDatum = /\d{2}\.\d{2}\.\d{4}/, isoDatum = /\d{4}-\d{2}-\d{2}/;
    pruef("Bullensuche: Stand mit deutschem Datum (oben + Datenquellen)", deDatum.test(document.getElementById("refreshLine").textContent) && !isoDatum.test(document.getElementById("refreshLine").textContent) &&
      deDatum.test(document.getElementById("srcGrid").innerText) && !isoDatum.test(document.getElementById("srcGrid").innerText), document.getElementById("refreshLine").textContent);
    pruef("Bullensuche: jeder Katalog ist geladen und hat Knopf + Quellen-Karte (auch AI Total)", Object.keys(DATA_FILES).every(f => state.bulls.some(x => x.firma === f) && [...document.querySelectorAll("#firmaFilter .firma-btn")].some(k => k.dataset.firma === f)) &&
      document.querySelectorAll("#srcGrid .src-card").length === Object.keys(DATA_FILES).length && document.getElementById("tabBtnBullen").innerText.includes(Object.keys(DATA_FILES).length + " Katalogen") && /mit Datenblatt, \d+ nur mit Leistungswerten/.test(document.getElementById("srcGrid").innerText));
    { const at = state.bulls.find(x => x.firma === "AI Total" && x.dpr != null); openBullDialog(at);
      const dlg = document.querySelector("dialog[open]"); pruef("AI-Total-Bulle: Detailfenster mit Datenblatt-Link", !!dlg && dlg.innerText.includes(at.name) && !!dlg.querySelector('a[href^="https://www.ai-total.com/en/bulls/holstein/"]')); dlg && dlg.close();
      pruef("AI-Total-Bulle lässt sich mit US-Werten in den Tank übernehmen", tankKomplett(bullAusKatalog(at)) && bullAusKatalog(at).werte.dpr === at.dpr); }
    { const nl = state.bulls.find(x => x.nur_liste && x.scs == null), e = bewerte(nl); openBullDialog(nl);
      const t = document.getElementById("bullDialog").innerText; document.getElementById("bullDialog").close();
      pruef("AI Total nur aus der Liste: 5 Kriterien ohne Daten + Hinweis, kein falscher Datenblatt-Link", e.unbekannt === 5 && /Nur Leistungswerte aus der AI-Total-Liste/.test(t) && !/Datenblatt des Bullen/.test(t), JSON.stringify(e));
      pruef("AI Total nur aus der Liste: Tank fragt nach den fehlenden Werten", !tankKomplett(bullAusKatalog(nl))); }
    { const s = state.bulls.find(x => x.nur_liste && x.scs != null && x.dpr != null);
      pruef("AI Total: von Hand abgelesenes Datenblatt zählt voll und passt in den Tank", !s || (bewerte(s).unbekannt === 0 && !s.hinweis && tankKomplett(bullAusKatalog(s))), s && s.name); }
    { const p = state.bulls.filter(x => x.firma === "Prismagen"), f = DEFAULT_CRITERIA.find(c => c.id === "fruchtbarkeit");
      pruef("Prismagen: Fruchtbarkeit = CCR über 1,4 bei US-Bullen, RZR nur ohne TPI, nie der Fruchtbarkeitsindex (FI)", p.length > 50 && p.every(x => x.dpr == null) &&
        p.every(x => { const e = evalCriterion(x, f); return e.na || (x.tpi != null ? e.field === "ccr" && e.value === x.ccr && e.ziel === 1.4 && e.pass === (x.ccr > 1.4) : e.field === "rzr"); }) && p.filter(x => x.tpi != null && x.ccr != null).length > 50); }
    { // Julian 29.12.: „Wenn beides vorliegt, nimm nur die amerikanischen Werte. Keine nach deutschem System.“
      const us = state.bulls.filter(x => x.tpi != null), de = state.bulls.filter(x => x.tpi == null), deFelder = DEFAULT_CRITERIA.map(c => c.de.field), usFelder = [...DEFAULT_CRITERIA.map(c => c.us.field), "ccr", "milking_speed"];
      const eU = us.flatMap(b => DEFAULT_CRITERIA.map(c => [b, evalCriterion(b, c)])).filter(([, e]) => !e.na), eD = de.flatMap(b => DEFAULT_CRITERIA.map(c => evalCriterion(b, c))).filter(e => !e.na);
      pruef("Alle Kataloge: Bulle mit TPI wird nur mit amerikanischen Werten bewertet, ohne TPI nur mit deutschen", us.length > 300 && de.length > 100 && eU.every(([, e]) => e.scale === "US" && usFelder.includes(e.field)) && eD.every(e => e.scale === "DE" && deFelder.includes(e.field)), `${us.length} US, ${de.length} DE`);
      const beide = us.filter(b => b.rzg != null);
      pruef("Prismagen-Bullen mit beiden Blättern: TPI statt RZG, Milking Speed statt RZD", beide.length > 0 && beide.every(b => evalCriterion(b, DEFAULT_CRITERIA[0]).value === b.tpi && (b.milking_speed == null || evalCriterion(b, DEFAULT_CRITERIA.find(c => c.id === "melkbarkeit")).value === b.milking_speed)), String(beide.length));
      const melk = DEFAULT_CRITERIA.find(c => c.id === "melkbarkeit"), frucht = DEFAULT_CRITERIA.find(c => c.id === "fruchtbarkeit"), bb = {firma: "Prismagen", tpi: 3300, rzg: 150, rzr: 130, rzd: 120};
      pruef("Fehlt der amerikanische Wert: keine Daten statt deutschem Wert; CRI/AI Total: Milking Speed; DPR vor CCR", evalCriterion(bb, melk).na && evalCriterion(bb, frucht).na && evalCriterion(bb, frucht).felder.join() === "DPR,CCR" &&
        evalCriterion({...bb, firma: "CRI", rzd: 103}, melk).field === "milking_speed" && evalCriterion({...bb, dpr: 0.6, ccr: 0.1}, frucht).pass && !evalCriterion({...bb, ccr: 1.4}, frucht).pass && istKnapp(evalCriterion({...bb, ccr: 1.4}, frucht)) && !istKnapp(evalCriterion({...bb, ccr: 0.8}, frucht)));
      openBullDialog({...bb, name: "Mustermann", ccr: 1.8, milking_speed: 102, quelle_url: "#"}); const t = document.getElementById("bullDialog").innerText; document.getElementById("bullDialog").close();
      pruef("Detail: „US-Skala (CCR)“, Milking Speed „US-Skala (100 = Durchschnitt)“, nichts Deutsches", /\+1[.,]80? · gefordert: über 1[.,]40? · US-Skala \(CCR\)/.test(t) && /Milking Speed\s+\+102 · gefordert: über 100 · US-Skala \(100 = Durchschnitt\)/.test(t) && !/Melkbarkeit/.test(t) && !/deutsche RZ/.test(t), t.slice(0, 500));
      const vorK = state.criteria; state.criteria = JSON.parse(JSON.stringify(DEFAULT_CRITERIA)); state.editingCriteria = JSON.parse(JSON.stringify(DEFAULT_CRITERIA)); renderCriteria();
      const i = DEFAULT_CRITERIA.indexOf(frucht), feld = document.querySelector(`#critList input[data-idx="${i}"][data-k="us2.value"]`), vorS = JSON.stringify(bsSettings), vorL = sessionStorage.getItem(BS_LOKAL_KEY), start = feld && feld.value;
      if (feld){ feld.value = "1"; feld.dispatchEvent(new Event("input", {bubbles: true})); }
      const neu = us2Von(state.editingCriteria[i]);
      pruef("Kriterien-Editor: CCR-Grenze 1,4 ist da und änderbar, Rest der Regel bleibt", start === "1.4" && neu.value === 1 && neu.field === "ccr" && neu.op === ">" && state.criteria[i].us2.value === 1 && document.querySelectorAll('#critList [data-k="us2.value"]').length === 2, JSON.stringify([start, neu]));
      state.editingCriteria = null; state.criteria = vorK; bsSettings = JSON.parse(vorS); vorL === null ? sessionStorage.removeItem(BS_LOKAL_KEY) : sessionStorage.setItem(BS_LOKAL_KEY, vorL); renderAll();
      pruef("Kriterien-Anzeige nennt die CCR", /DPR über 0[.,]50? · sonst CCR über 1[.,]40?/.test(document.getElementById("critList").innerText), document.getElementById("critList").innerText.slice(0, 600)); }
    { // Julian 29.12.: „Bei den US-Zuchtwerten gilt Milking Speed, nicht Melkbarkeit … 6,8“
      const m = DEFAULT_CRITERIA.find(c => c.id === "melkbarkeit"), alt = () => { const k = JSON.parse(JSON.stringify(DEFAULT_CRITERIA)), x = k.find(c => c.id === "melkbarkeit"); x.label = "Melkbarkeit"; x.us.value = 7.2; delete x.fassung; return k; };
      const mk = k => k.find(c => c.id === "melkbarkeit"), us = {name: "M", firma: "WWS", tpi: 3300, quelle_url: "#"};
      pruef("Milking Speed: über 6,8 lbs/min erfüllt, 6,8 nicht, 100er-Skala bleibt über 100", evalCriterion({...us, mbk: 6.81}, m).pass && !evalCriterion({...us, mbk: 6.8}, m).pass && !evalCriterion({...us, firma: "CRI", rzd: 100}, m).pass && evalCriterion({...us, firma: "CRI", rzd: 101}, m).pass);
      const text = b => { openBullDialog(b); const t = document.getElementById("bullDialog").innerText; document.getElementById("bullDialog").close(); return t; };
      const tU = text({...us, mbk: 7.1}), tD = text({name: "D", firma: "RBW", rzg: 150, rzd: 104, quelle_url: "#"}), tL = text(us);
      pruef("Detail: US-Bulle „Milking Speed … lbs/min“, deutscher Bulle „Melkbarkeit“", /Milking Speed\s+\+7[.,]10? · gefordert: über 6[.,]80? · US-Skala \(lbs\/min\)/.test(tU) && !/Melkbarkeit|MBK/.test(tU + tL) && /Melkbarkeit\s+\+104 · gefordert: über 100 · deutsche RZ-Skala/.test(tD) && !/Milking Speed/.test(tD), tU.slice(0, 300) + tD.slice(0, 300));
      const g = bullensucheBereinigen({kriterien: alt()}).kriterien, eigen = alt(); mk(eigen).us.value = 7; mk(eigen).label = "Melken"; const e2 = bullensucheBereinigen({kriterien: eigen}).kriterien;
      pruef("Gespeicherter alter Standard (Melkbarkeit 7,2) wird auf Milking Speed 6,8 umgestellt, alles andere bleibt", mk(g).us.value === 6.8 && mk(g).label === m.label && JSON.stringify(g.filter(c => c.id !== "melkbarkeit")) === JSON.stringify(alt().filter(c => c.id !== "melkbarkeit")), JSON.stringify(mk(g)));
      pruef("Eigene Grenze und eigener Name bleiben bei der Umstellung", mk(e2).us.value === 7 && mk(e2).label === "Melken" && kritName(mk(e2), us) === "Melken");
      mk(g).us.value = 7.2; pruef("Danach selbst auf 7,2 gestellt: bleibt 7,2", mk(bullensucheBereinigen({kriterien: g}).kriterien).us.value === 7.2);
      const vorL = localStorage.getItem(CRITERIA_STORAGE_KEY); localStorage.setItem(CRITERIA_STORAGE_KEY, JSON.stringify(alt())); const l = mk(loadStoredCriteria());
      vorL === null ? localStorage.removeItem(CRITERIA_STORAGE_KEY) : localStorage.setItem(CRITERIA_STORAGE_KEY, vorL);
      pruef("Auch die nur im Browser gespeicherten Kriterien werden umgestellt", l.us.value === 6.8 && l.label === m.label);
      pruef("Tabelle und Kriterien zeigen „Milking Speed“ über 6,80, nirgends mehr MBK 7,2", /Milking Speed/i.test(document.getElementById("tableHead").innerText) && /Milking Speed \(lbs\/min\) über 6[.,]80? · sonst Milking Speed \(100er-Skala\) über 100/.test(document.getElementById("critList").innerText) && !/MBK/.test(document.getElementById("critList").innerText), document.getElementById("critList").innerText.slice(0, 700)); }
    openBullDialog(state.bulls[0]);
    pruef("Bullen-Detail: Stand mit deutschem Datum", deDatum.test(document.getElementById("bullDialog").innerText) && !isoDatum.test(document.getElementById("bullDialog").innerText));
    document.getElementById("bullDialog").close();
    openBullDialog({...state.bulls[0], kategorie: "NxGen (Liste vom 07.12.2026)", hinweis: "Bei der Firma gerade nicht mehr öffentlich gelistet – Werte vom 07.12.2026"});
    pruef("Bulle aus nicht mehr gelisteter Kategorie: Hinweis im Detail", /nicht mehr öffentlich gelistet/.test(document.getElementById("bullDialog").innerText));
    document.getElementById("bullDialog").close();
    pruef("Zuchtplanung nutzt die ganze Bildschirmbreite", getComputedStyle(document.querySelector("#viewZucht > .wrap")).maxWidth === "none");
    // Knapp verfehlt (Julian 14.12.: Edward SCS 2,82 statt unter 2,80 → nicht zwischen den anderen 6 von 7 verstecken)
    const kBasis = {name: "K", firma: "WWS", rzg: 160, milch_kg: 1600, milch_lbs: 1600, strichlaenge_de: 105, strichlaenge_us: 0.5, staerke_de: 105, staerke_us: 0.5, rzd: 105, mbk: 7.5, rzr: 105, dpr: 1, rzs: 105, scs: 2.6};
    const kKnapp = {...kBasis, name: "Knapp", rzs: null, scs: 2.82}, kWeit = {...kBasis, name: "Weit", rzs: null, scs: 3.2};
    const rk = bewerte(kKnapp), rw = bewerte(kWeit);
    pruef("SCS 2,82 statt unter 2,80 = knapp verfehlt, 3,2 nicht", rk.verfehlt === 1 && rk.knapp === 1 && rw.verfehlt === 1 && rw.knapp === 0 && rk.rang < rw.rang && rk.rang > bewerte(kBasis).rang, JSON.stringify([rk, rw]));
    pruef("Knapp-Grenzen je Skala (RZ 2 Punkte, TPI 50, Milch 100)", knappGrenze("rzs", 100) === 2 && knappGrenze("tpi", 3300) === 50 && knappGrenze("milch_kg", 1500) === 100 && knappGrenze("strichlaenge_us", 0) === 0.15);
    // Genau auf der Grenze (Julian 29.12.: RZR 100 bei „über 100“ stand nicht als knapp da, Stärke −0,09 schon)
    { const g = bewerte({...kBasis, rzr: 100}), u = bewerte({...kBasis, rzd: null, mbk: 6.8}), w = bewerte({...kBasis, rzr: 97});
      pruef("Genau auf der Grenze = knapp verfehlt (RZR 100, Milking Speed 6,8), RZR 97 nicht", g.verfehlt === 1 && g.knapp === 1 && u.verfehlt === 1 && u.knapp === 1 && w.verfehlt === 1 && w.knapp === 0, JSON.stringify([g, u, w]));
      openBullDialog({...kBasis, rzr: 100, staerke_de: null, staerke_us: -0.09, quelle_url: "#"});
      const t = document.getElementById("bullDialog").innerText; document.getElementById("bullDialog").close();
      pruef("Detail: „genau auf der Grenze – knapp“, „0,09 zu wenig – knapp“ ohne doppeltes Minus", /genau auf der Grenze – knapp/.test(t) && /(^|[^−-])0[.,]09 zu wenig – knapp/m.test(t) && !/−0[.,]09 zu wenig/.test(t), t.slice(0, 400));
      const alleE = state.bulls.flatMap(b => state.criteria.map(c => evalCriterion(b, c))).filter(e => !e.na && !e.pass && Number(e.value) === Number(e.ziel));
      pruef("Echte Kataloge: jeder Wert genau auf der Grenze gilt als knapp", alleE.length > 0 && alleE.every(istKnapp), String(alleE.length)); }
    const kLuecken = {name: "Luecken", firma: "CRI", tpi: 3400, milch_lbs: 1600, scs: 2.82};   // 3 von 7 bekannt, 1 knapp
    pruef("Viele fehlende Werte stehen hinter einem vollständig geprüften Bullen mit 1 echt verfehltem", bewerte(kLuecken).rang > rw.rang, JSON.stringify([bewerte(kLuecken), rw]));
    const bullsEcht = state.bulls; state.bulls = [kWeit, kKnapp, kBasis].map((b, i) => ({...b, __i: i, quelle_url: "#"}));
    state.sortKey = "__erfuellt"; state.sortDir = -1; renderTable();
    const kZeilen = [...document.querySelectorAll("#tableBody tr")];
    pruef("Sortierung „Erfüllt“: knapp verfehlt direkt nach den vollen Treffern, vor echt verfehlten", filteredSortedBulls().map(b => b.name).join() === "K,Knapp,Weit" &&
      /knapp verfehlt/.test(kZeilen[1].innerText) && kZeilen[1].querySelector(".pill-erfuellt.knapp") && kZeilen[1].querySelector(".val-cell.knapp[title*='zu hoch']") && !kZeilen[2].querySelector(".val-cell.knapp"), kZeilen.map(z => z.innerText.slice(0, 60)).join(" | "));
    const abwF = document.getElementById("abweichungFilter"); abwF.value = "knapp"; abwF.dispatchEvent(new Event("change"));
    pruef("Filter „passende + nur knapp verfehlte“", filteredSortedBulls().map(b => b.name).join() === "K,Knapp");
    abwF.value = "99"; abwF.dispatchEvent(new Event("change"));
    openBullDialog(state.bulls[1]);
    pruef("Detail: „0,02 zu hoch – knapp“", /0[.,]02 zu hoch – knapp/.test(document.getElementById("bullDialog").innerText), document.getElementById("bullDialog").innerText.slice(0, 300));
    document.getElementById("bullDialog").close();
    state.bulls = bullsEcht; renderTable();
    // Milch-Filter
    const alleN = filteredSortedBulls().length;
    document.getElementById("milchBtn").click();
    const mf = filteredSortedBulls();
    pruef("Milch-Filter: nur Bullen über 1.500 lbs (US) bzw. 1.500 kg (DE) – Grenze aus dem Kriterium, kein eigenes Eingabefeld", mf.length > 0 && mf.length < alleN && mf.every(b => b.milch_lbs != null ? b.milch_lbs > 1500 : b.milch_kg > 1500) &&
      mf.some(b => b.milch_lbs == null) && document.getElementById("milchBtn").getAttribute("aria-pressed") === "true" && document.querySelectorAll("#tableBody tr").length === mf.length &&
      /Nur Milch über 1\.500 lbs \/ 1\.500 kg/.test(document.getElementById("milchBtn").textContent) && !document.querySelector("#milchFilter input"), `${mf.length} von ${alleN}: ${document.getElementById("milchBtn").textContent}`);
    pruef("Milch-Filter gilt erst nur auf diesem Gerät (Hinweis + „Als Standard speichern“)", bsAbweichend() && ladeBsSettings().bullensuche.milch.an === false && herde.einstellungen.bullensuche.milch.an === false &&
      !document.getElementById("kritLokal").hidden && document.querySelector("#kritLokal [data-standard-speichern]"));
    document.getElementById("milchBtn").click();
    pruef("Milch-Filter aus: wieder alle", filteredSortedBulls().length === alleN && bsSettings.bullensuche.milch.an === false);
    // Kriterien: jede Änderung gilt sofort, wird gespeichert, „Verwerfen“ nimmt zurück
    document.getElementById("editCritBtn").click();
    const gzwFeld = () => document.querySelector('#critList [data-idx="0"][data-k="de.value"]');
    gzwFeld().value = "140"; gzwFeld().dispatchEvent(new Event("input"));
    pruef("Kriterium ändern: wirkt sofort auf diesem Gerät (ohne Speichern-Knopf)", state.criteria[0].de.value === 140);
    await warte(700);
    pruef("… aber NICHT für alle: gemeinsamer Standard bleibt, Gerät merkt es sich nur bis zum nächsten Öffnen", bsSettings.bullensuche.kriterien[0].de.value === 140 && herde.einstellungen.bullensuche.kriterien[0].de.value === 150 &&
      JSON.parse(localStorage.getItem(CRITERIA_STORAGE_KEY) || "null")?.[0]?.de.value !== 140 && /"value":140/.test(sessionStorage.getItem(BS_LOKAL_KEY) || ""));
    pruef("Kein „Zurücksetzen“ mehr, dafür „Als Standard speichern“ + „Standard laden“", !document.getElementById("resetCritBtn") && document.querySelector("#critFoot [data-standard-speichern]") && document.querySelector("#critFoot [data-standard-laden]"));
    document.getElementById("cancelCritBtn").click();
    pruef("„Verwerfen“ nimmt die Änderung zurück", state.criteria[0].de.value === 150 && bsSettings.bullensuche.kriterien[0].de.value === 150 && !state.editingCriteria);
    document.getElementById("editCritBtn").click();
    gzwFeld().value = "145"; gzwFeld().dispatchEvent(new Event("input"));
    document.getElementById("saveCritBtn").click();
    document.getElementById("milchBtn").click();
    document.getElementById("editCritBtn").click();
    const milchUs = document.querySelector('#critList [data-idx="1"][data-k="us.value"]'); milchUs.value = "1200"; milchUs.dispatchEvent(new Event("input"));
    pruef("Milch-Grenze im Kriterium ändern → Knopf + Filter folgen sofort (1.200 lbs → mehr Bullen)", filteredSortedBulls().length > mf.length && /1\.200 lbs/.test(document.getElementById("milchBtn").textContent), document.getElementById("milchBtn").textContent);
    milchUs.value = "1500"; milchUs.dispatchEvent(new Event("input"));
    document.getElementById("milchBtn").click();
    document.getElementById("saveCritBtn").click();
    pruef("„Fertig“: Änderung bleibt (auf diesem Gerät)", state.criteria[0].de.value === 145 && bsSettings.bullensuche.kriterien[0].de.value === 145 && /Fertig/.test(document.getElementById("saveCritBtn").textContent) && bsAbweichend());
    // „Neu öffnen“ ohne Speichern: eigene Änderung ist weg
    { const sicher = sessionStorage.getItem(BS_LOKAL_KEY); sessionStorage.removeItem(BS_LOKAL_KEY);
      const neuGeladen = ladeBsSettings();
      pruef("Nächstes Öffnen ohne „Als Standard speichern“: wieder der Standard", neuGeladen.bullensuche.kriterien[0].de.value === 150 && neuGeladen.bullensuche.milch.an === false);
      sessionStorage.setItem(BS_LOKAL_KEY, sicher); }
    document.querySelector("#kritLokal [data-standard-speichern]").click();
    pruef("„Als Standard speichern“: gilt für alle (Hof-Speicher + nächstes Öffnen), Hinweis bestätigt", !bsAbweichend() && herde.einstellungen.bullensuche.kriterien[0].de.value === 145 &&
      ladeBsSettings().bullensuche.kriterien[0].de.value === 145 && JSON.parse(localStorage.getItem(CRITERIA_STORAGE_KEY))[0].de.value === 145 && /Als Standard gespeichert/.test(document.getElementById("kritLokal").innerText));
    document.getElementById("editCritBtn").click();
    gzwFeld().value = "130"; gzwFeld().dispatchEvent(new Event("input")); await warte(400);
    document.querySelector("#critFoot [data-standard-laden]").click();
    pruef("„Standard laden“: holt den gespeicherten Hof-Standard zurück (145), nicht die Werkswerte", state.criteria[0].de.value === 145 && state.editingCriteria[0].de.value === 145 && gzwFeld().value === "145" && !bsAbweichend());
    document.getElementById("saveCritBtn").click();
    // Kriterien einklappen → Tabelle breiter
    const bBox = document.querySelector("#tabBullen .bullen-scroll"), breitVor = bBox.clientWidth;
    document.getElementById("critZuBtn").click(); await warte(50);
    pruef("Kriterien einklappen: Tabelle breiter, „⚙ Kriterien“-Knopf da", getComputedStyle(document.getElementById("criteriaPanel")).display === "none" && bBox.clientWidth > breitVor + 200 && !document.getElementById("critAufBtn").hidden, `${breitVor} → ${bBox.clientWidth}`);
    document.getElementById("critAufBtn").click(); await warte(50);
    pruef("Kriterien wieder aufklappen", getComputedStyle(document.getElementById("criteriaPanel")).display !== "none" && document.getElementById("critAufBtn").hidden && bBox.clientWidth === breitVor);
    // Waagerecht scrollen ohne Touchpad: Balken über der Tabelle, Tabelle nie höher als der Bildschirm
    const oben = bBox.previousElementSibling;
    pruef("Scroll-Balken über der Tabelle", oben && oben.classList.contains("scroll-oben") && !oben.hidden && bBox.scrollWidth > bBox.clientWidth && oben.firstElementChild.offsetWidth === bBox.scrollWidth, `${bBox.scrollWidth}/${bBox.clientWidth}`);
    oben.scrollLeft = 150; oben.dispatchEvent(new Event("scroll")); await warte(50);
    pruef("Oberer Balken schiebt die Tabelle mit", bBox.scrollLeft === 150, bBox.scrollLeft);
    pruef("Tabelle höchstens bildschirmhoch (unterer Balken erreichbar)", bBox.getBoundingClientRect().height <= innerHeight - 60 && getComputedStyle(bBox).overflowY === "auto", bBox.getBoundingClientRect().height);
    bBox.scrollLeft = 0;
    zeigeTab("besamung"); await warte(50);
    const hlBox = document.querySelector(".hl-scroll");
    pruef("Herdenliste: Scroll-Balken oben + höchstens bildschirmhoch", hlBox.previousElementSibling.classList.contains("scroll-oben") && hlBox.getBoundingClientRect().height <= innerHeight - 60);
    const kat = state.bulls.find(b => b.firma === "WWS" && tankKomplett(bullAusKatalog(b)));
    const tankSuche = document.getElementById("tankSuche");
    tankSuche.value = kat.name.slice(0, 5).toLowerCase(); tankSuche.dispatchEvent(new Event("input"));
    const trefferKnopf = [...document.querySelectorAll("#tankTreffer [data-tank-k]")].find(k => k.dataset.tankK === String(kat.__i));
    pruef("Suche findet den Bullen aus dem Katalog (mit PTAM/SCS/DPR/PTAT)", !!trefferKnopf && /PTAM/.test(trefferKnopf.innerText), document.getElementById("tankTreffer").innerText.slice(0, 200));
    trefferKnopf.click();
    const imTank = name => tank().find(b => b.name === name);
    pruef("Katalog-Bulle im Tank mit US-Werten (PTAM = Milch lbs)", imTank(kat.name) && imTank(kat.name).werte.ptam === kat.milch_lbs && imTank(kat.name).werte.dpr === kat.dpr && imTank(kat.name).firma === "WWS" && tankSuche.value === "", JSON.stringify(imTank(kat.name)));
    // Katalog mit verrutschten/fehlenden US-Werten (z. B. Semex, deutsche Bullen): Formular statt falscher Zahlen
    const schlecht = state.bulls.find(b => !tankKomplett(bullAusKatalog(b)));
    tankSuche.value = schlecht.name; tankSuche.dispatchEvent(new Event("input"));
    const sk = [...document.querySelectorAll("#tankTreffer [data-tank-k]")].find(k => k.dataset.tankK === String(schlecht.__i));
    pruef("Bulle ohne sichere US-Werte: Hinweis in der Trefferliste", sk && /keine amerikanischen Zuchtwerte/.test(sk.innerText), sk && sk.innerText);
    sk.click();
    const tf = document.getElementById("tankForm");
    pruef("… öffnet das Formular mit Namen, nicht im Tank", !tf.hidden && tf.elements.name.value === schlecht.name && !imTank(schlecht.name) && /keine \(sicheren\) amerikanischen/.test(document.getElementById("tankFormHinweis").textContent));
    document.getElementById("tankFormZu").click();
    pruef("Semex-Katalog: Kasein-Typ wird nicht als Vater übernommen", bullAusKatalog({name: "X", firma: "Semex", vater: "A1A2", mv: "AB"}).vater === "" && bullAusKatalog({name: "X", vater: "Lionel"}).vater === "Lionel");
    // von Hand: unvollständig → Meldung
    const alertTank = window.alert; let meldung = "";
    window.alert = m => { meldung = String(m); };
    const hand = (werte) => { document.getElementById("tankHand").click(); Object.entries(werte).forEach(([k, v]) => { tf.elements[k].value = v; }); tf.requestSubmit(); };
    hand({name: "Ohne Werte", ptam: "1200", scs: "", dpr: "1", ptat: "9"});
    pruef("Neuer Bulle: kein „Aus dem Tank nehmen“", document.getElementById("tankFormWeg").hidden);
    pruef("Von Hand: fehlende/unübliche Werte werden gemeldet, nichts gespeichert", /SCS, PTAT/.test(meldung) && !imTank("Ohne Werte") && !tf.hidden, meldung);
    document.getElementById("tankFormZu").click();
    // Testbullen (erfunden): „Vater8 P“ = Vater von Kuh 78; „Schwer“ = beste Werte, aber schwere Kalbung; „Halbbruder“ hat denselben Vater wie Kuh 79
    hand({name: "Vater8 P", ptam: "3000", scs: "2,7", dpr: "1", ptat: "1", sce: "1,2", vater: "", mv: ""});
    hand({name: "Schwer", ptam: "3500", scs: "2,6", dpr: "2", ptat: "2", sce: "3,0", vater: "", mv: ""});
    hand({name: "Halbbruder", ptam: "4000", scs: "2,5", dpr: "3", ptat: "3", sce: "1,0", vater: "Vater9", mv: ""});
    window.alert = alertTank;
    pruef("Von Hand eingetragen, Komma-Zahlen richtig", imTank("Schwer") && imTank("Schwer").werte.scs === 2.6 && imTank("Schwer").sce === 3 && imTank("Schwer").firma === "von Hand" && tank().length === 4, JSON.stringify(tank().map(b => b.name)));
    pruef("Obergrenze: Grundeinstellung 50 % pro Bulle", bsSettings.obergrenze === 50 && document.getElementById("obergrenze").value === "50");
    bsSettings.obergrenze = 100; werteAus();   // erst die reine Rangfolge prüfen, die Obergrenze kommt weiter unten
    ein = einteilen(); bullenEmpfehlungen(ein.tiere);
    const tier = k => ein.map.get(k);
    pruef("Nie der Vater der Kuh (Kuh 78 ← Vater8)", verwandt(tier("0812345678"), imTank("Vater8 P")) === "Vater der Kuh" && verwandt(tier("0812345677"), imTank("Vater8 P")) === "" &&
      tier("0812345678").bulle !== "Vater8 P" && tier("0812345678").bulle2 !== "Vater8 P",
      JSON.stringify([tier("0812345678").bulle, tier("0812345678").bulle2, tier("0812345677").bulle, tier("0812345677").bulle2]));
    pruef("Kein Bulle mit demselben Vater (Kuh 79 ← Vater9 / Halbbruder)", tier("0812345679").bulle !== "Halbbruder" && tier("0812345679").bulle2 !== "Halbbruder" && tier("0812345677").bulle === "Halbbruder", tier("0812345679").bulle + " / " + tier("0812345677").bulle);
    const jungHo = ein.tiere.filter(t => t.rec === "ho" && t.gruppe === "jung");
    pruef("Jungvieh: keine Kalbe-Regel mehr – auch Bullen mit schwerer Kalbung (SCE 3,0) möglich", jungHo.length === 5 && jungHo.every(t => t.bulle === "Halbbruder" && t.bulle2 === "Schwer" && !/Kalbung/.test(t.bulleHinweis)) &&
      typeof SCE_FAERSE === "undefined" && !/leichter Kalbung/.test(document.getElementById("tankKarte").innerText), JSON.stringify(jungHo.map(t => [t.key.slice(-2), t.bulle, t.bulle2, t.bulleHinweis])));
    pruef("Fleischrasse: keine Bullenempfehlung (selbst wählen)", ein.tiere.filter(t => t.rec === "bb").every(t => !t.bulle && /selbst wählen/.test(t.bulleHinweis)));
    pruef("Herdenliste zeigt Bulle + „sonst …“", /Halbbruder[\s\S]*sonst/.test(bulleVon("0812345677")), bulleVon("0812345677"));
    {
      const zl = [...document.querySelectorAll("#tankListe tbody tr")].map(z => ({name: z.querySelector(".tank-name").textContent, n: parseInt(z.cells[1].textContent, 10) || 0}));
      const t2 = einteilen().tiere; bullenEmpfehlungen(t2);
      pruef("Tank: „Empfohlen“ steht direkt neben dem Namen und stimmt mit der Herdenliste überein", /Empfohlen/.test(document.querySelector("#tankListe thead").rows[0].cells[1].textContent) && zl.length === tank().length &&
        zl.every(z => z.n === t2.filter(t => t.bulle === z.name).length) && zl.reduce((x, z) => x + z.n, 0) === t2.filter(t => t.bulle).length, JSON.stringify(zl));
      pruef("Tank: am häufigsten empfohlener Bulle steht oben", zl.every((z, i) => !i || zl[i - 1].n >= z.n), JSON.stringify(zl));
      pruef("Tank eingeklappt: Zahl steht hinter jedem Namen", document.getElementById("tankKurz").textContent.startsWith(`${zl[0].name} ${zl[0].n}×`), document.getElementById("tankKurz").textContent);
    }
    pruef("Tank-Liste: wie oft 1. Wahl", /Halbbruder[\s\S]*\d+×/.test(document.getElementById("tankListe").textContent) && tankZaehlung.get("Halbbruder") >= 1, JSON.stringify([...tankZaehlung]));
    // Bullennamen antippen → Passung Kuh × Bulle (14.12.)
    {
      const pd = document.getElementById("bullDialog"), zeileVon = k => zeilenHL().find(z => z.innerText.includes(k.slice(-5)));
      const kn = zeileVon("0812345677").querySelectorAll("[data-paar-kuh]"), kuh = tier("0812345677");
      pruef("Bullenempfehlung: 1. und 2. Wahl sind antippbar, mit „x von 4 stark“", kn.length === 2 && /Halbbruder\s+\d von 4 stark/.test(kn[0].innerText) && kn[1].innerText.includes(kuh.bulle2), [...kn].map(x => x.innerText).join(" | "));
      pruef("Fleischrasse-Tiere haben keinen Bullen-Knopf", ein.tiere.filter(t => t.rec === "bb").every(t => !zeileVon(t.key).querySelector("[data-paar-kuh]")));
      kn[0].click();
      const pt = () => pd.innerText;
      const sichtbar = () => { const r = pd.getBoundingClientRect(); return r.width > 250 && r.height > 200; };
      pruef("Passung ist wirklich sichtbar (nicht in einem versteckten Reiter)", sichtbar() && !pd.parentElement.closest("[hidden]"), JSON.stringify(pd.getBoundingClientRect()));
      pruef("Passung öffnet sich: Bulle, Kuh, Kalb-Index, stark/mittel/schwach", pd.open && document.getElementById("dlgName").innerText === "Halbbruder" && /für Kuh/.test(pt()) && /Kalb-Index/.test(pt()) && pd.querySelectorAll(".score-box").length === 4, pt().slice(0, 200));
      const pz = paarung(kuh, imTank("Halbbruder"), ein.tiere.stat);
      pruef("Passung: jedes Index-Kriterium genau einmal, Zahlen stimmen mit den Kästen", pd.querySelectorAll(".crit-check").length === 4 && pz.stark + pz.mittel + pz.schwach === 4 &&
        pd.querySelectorAll(".crit-check.ok").length === pz.stark && pd.querySelectorAll(".crit-check.mittel").length === pz.mittel && pd.querySelectorAll(".crit-check.fail").length === pz.schwach);
      const milch = pz.zeilen.find(r => r.k.id === "ptam");
      pruef("Passung: Kalb = Mittel aus Kuh und Bulle, steht im Fenster", milch.kalb === (kuh.werte.ptam + 4000) / 2 && pt().includes(paarWert(milch.k, milch.kalb)), milch.kalb);
      pruef("Passung: alle Tank-Bullen zur Auswahl, 1. Wahl markiert", pd.querySelectorAll(".paar-wahl [data-paar-wechsel]").length === 4 && /1\. Wahl/.test(pd.querySelector('[data-paar-wechsel][aria-pressed="true"]').innerText));
      const alt = () => pd.querySelector(".paar-alt");
      pruef("Passung: Alternative = 2. Wahl mit Kalb-Index und Unterschied", /Alternative/i.test(alt().innerText) && alt().innerText.includes(kuh.bulle2) && /2\. Wahl · Kalb-Index \d+ statt \d+/.test(alt().innerText) && /besser bei|schwächer bei|fast gleich gut/.test(alt().innerText), alt().innerText);
      alt().click();
      pruef("Passung: Alternative antippen zeigt sie, zurück zur 1. Wahl möglich", document.getElementById("dlgName").innerText === kuh.bulle2 && /Empfohlen/i.test(alt().innerText) && alt().innerText.includes("Halbbruder"), alt().innerText);
      pd.querySelector('.paar-wahl [data-paar-wechsel="h-SCHWER"]').click();
      pruef("Passung: anderen Bullen antippen wechselt im selben Fenster", pd.open && document.getElementById("dlgName").innerText === "Schwer");
      pd.querySelector(".dlg-close").click();
      pruef("Passung schließt", !pd.open);
      oeffnePaarung("0812345679", "h-HALBBRUDER");
      pruef("Passung: verwandter Bulle wird als gesperrt erklärt", /Nicht für diese Kuh: gleicher Vater/.test(pt()) && /gesperrt – verwandt/.test(pt()), pt().slice(0, 300));
      pd.close();
      // Einstufung mit festen Zahlen (Herdenschnitt 0 bzw. 2,9; SCS: kleiner ist besser)
      const sP = {ptam: {mw: 0, sd: 500}, scs: {mw: 2.9, sd: 0.1}, dpr: {mw: 0, sd: 1}, ptat: {mw: 0, sd: 1}};
      const art = (kw, bw) => Object.fromEntries(paarung({werte: kw}, {werte: bw}, sP).zeilen.map(r => [r.k.id, r.art]));
      const a1 = art({ptam: -200, scs: 2.8, dpr: -3, ptat: -1}, {ptam: 1000, scs: 3.2, dpr: 1, ptat: -1});
      pruef("Einstufung: ausgeglichen = stark, beide schwach = schwach, Kuh zu schwach = mittel, SCS umgedreht", a1.ptam === "ok" && a1.scs === "fail" && a1.dpr === "mittel" && a1.ptat === "fail", JSON.stringify(a1));
      const a2 = paarung({werte: {ptam: null, scs: 2.5, dpr: 2, ptat: 1}}, {werte: {ptam: 500, scs: 3.0, dpr: 1}}, sP);
      pruef("Einstufung: Kuh fängt ab = mittel; fehlender Kuh-Wert = Herdenschnitt; fehlender Bullen-Wert = ohne Wert", a2.zeilen.find(r => r.k.id === "scs").art === "mittel" && a2.zeilen.find(r => r.k.id === "ptam").fehlt && a2.zeilen.find(r => r.k.id === "ptam").kalb === 250 && a2.offen === 1, JSON.stringify(a2.zeilen.map(r => r.art)));
    }
    suche.value = "schwer"; suche.dispatchEvent(new Event("input"));
    pruef("Herdenliste: Suche nach Bullenname", zeilenHL().length >= 1 && zeilenHL().every(tr => /Schwer/.test(tr.innerText)));
    suche.value = ""; suche.dispatchEvent(new Event("input"));
    // Ausgleich: Kuh mit schlechter Fruchtbarkeit bekommt den Fruchtbarkeits-Bullen, gute Kuh den Milch-Bullen
    const st0 = {ptam: {mw: 0, sd: 500}, scs: {mw: 2.9, sd: 0.2}, dpr: {mw: 0, sd: 1}, ptat: {mw: 0, sd: 1}};
    const bX = {werte: {ptam: 1500, scs: 2.9, dpr: -2, ptat: 0}}, bY = {werte: {ptam: 1000, scs: 2.9, dpr: 3, ptat: 0}};
    const kuhA = {werte: {ptam: 0, scs: 2.9, dpr: -5, ptat: 0}}, kuhB = {werte: {ptam: 0, scs: 2.9, dpr: 3, ptat: 0}};
    pruef("Ausgleichende Paarung: schwache DPR → Fruchtbarkeits-Bulle, gute DPR → Milch-Bulle",
      paarungsWert(kuhA, bY, st0) > paarungsWert(kuhA, bX, st0) && paarungsWert(kuhB, bX, st0) > paarungsWert(kuhB, bY, st0),
      [paarungsWert(kuhA, bX, st0), paarungsWert(kuhA, bY, st0), paarungsWert(kuhB, bX, st0), paarungsWert(kuhB, bY, st0)].map(x => x.toFixed(2)).join());
    // Obergrenze pro Bulle: Verteilung gegen alle Möglichkeiten nachgerechnet
    {
      const B = ["A", "B", "C"].map(id => ({id, name: id}));
      let zufall = 7; const r = () => (zufall = (zufall * 16807) % 2147483647) / 2147483647;
      let schlecht = 0, zuViel = 0;
      for (let lauf = 0; lauf < 60; lauf++){
        const kuehe = Array.from({length: 7}, () => { const l = B.filter(() => r() > 0.2).map(b => ({b, w: r() + (b.id === "A" ? 0.5 : 0)})); return (l.length ? l : [{b: B[0], w: 1}]).sort((x, y) => y.w - x.w); });
        const max = 3, p = bullenVerteilen(kuehe, max), summe = pl => pl.reduce((a, x, i) => a + kuehe[i][x].w, 0);
        const ok = pl => { const z = {}; pl.forEach((x, i) => { const id = kuehe[i][x].b.id; z[id] = (z[id] || 0) + 1; }); return Object.values(z).every(n => n <= max); };
        let best = null; const alle = (i, pl) => { if (i === kuehe.length){ if (ok(pl) && (best === null || summe(pl) > best)) best = summe(pl); return; } kuehe[i].forEach((_, x) => alle(i + 1, [...pl, x])); };
        alle(0, []);
        if (best !== null){ if (!ok(p)) zuViel++; else if (summe(p) < best - 1e-9) schlecht++; }
      }
      pruef("Obergrenze: 60 Zufallsfälle – nie zu viele Kühe pro Bulle und immer die beste Verteilung", !zuViel && !schlecht, zuViel + " / " + schlecht);
      const altG = bsSettings.obergrenze;
      const zaehle = g => { bsSettings.obergrenze = g; const t = einteilen().tiere; bullenEmpfehlungen(t); const z = {}; t.filter(x => x.bulle).forEach(x => z[x.bulle] = (z[x.bulle] || 0) + 1); return {t, z, n: t.filter(x => x.bulle).length, max: Math.max(...Object.values(z))}; };
      const frei = zaehle(100), halb = zaehle(50);
      pruef("Obergrenze 50 %: kein Bulle hat mehr als die Hälfte, keine Kuh ohne Bulle, keiner verwandt", halb.n === frei.n && halb.max <= Math.ceil(halb.n / 2) && frei.max > halb.max && halb.t.filter(x => x.bulle).every(x => !verwandt(x, x.wahl[0])), JSON.stringify([frei.z, halb.z]));
      const um = halb.t.find(x => x.voll);
      pruef("Umverteilte Kuh: Hinweis, welcher Bulle voll ist; der ist dann die Alternative", um && /ist voll/.test(um.bulleHinweis) && um.wahl.includes(um.voll) && um.wahl[0] !== um.voll && frei.t.every(x => !x.voll));
      werteAus(); oeffnePaarung(um.key, um.wahl[0].id);
      pruef("Passung erklärt die Obergrenze", /hat aber schon genug Kühe \(Obergrenze 50 % pro Bulle\)/.test(document.getElementById("bullDialog").innerText));
      document.getElementById("bullDialog").close();
      const og = document.getElementById("obergrenze"), setze = v => { og.value = v; og.dispatchEvent(new Event("change", {bubbles: true})); };
      setze("10"); const t10 = document.getElementById("obergrenzeText").textContent;
      pruef("Obergrenze zu klein für die Bullen: gleichmäßig verteilt, mit Erklärung", bsSettings.obergrenze === 10 && /gleichmäßig verteilt/.test(t10), t10);
      setze("abc"); pruef("Obergrenze: Unsinn wird verworfen", bsSettings.obergrenze === 10 && og.value === "10");
      setze(""); pruef("Obergrenze leer = keine Grenze, gilt erst nur hier", bsSettings.obergrenze === 100 && /Keine Grenze/.test(document.getElementById("obergrenzeText").textContent) && ladeBsSettings().obergrenze === 50 && bsAbweichend());
      bsSettings.obergrenze = altG; werteAus();
    }
    // Schwächen: leicht unter der Schwelle 1,5-fach, deutlich darunter doppelt; Schwelle selbst setzbar
    {
      const kD = KUH_KRITERIEN.find(k => k.id === "dpr"), kS = KUH_KRITERIEN.find(k => k.id === "scs"), alt = bsSettings.schwelle, f = (k, v) => schwaeche(k, v, st0[k.id]).faktor;
      bsSettings.schwelle = {};
      pruef("Schwäche ohne eigene Schwelle: Schnitt 1-fach, leicht darunter 1,5, deutlich darunter 2 (SCS umgedreht)",
        [f(kD, 0), f(kD, 0.3), f(kD, -0.5), f(kD, -0.6), f(kS, 2.8), f(kS, 3.0), f(kS, 3.01)].join() === "1,1,1.5,2,1,1.5,2", [f(kD, 0), f(kD, 0.3), f(kD, -0.5), f(kD, -0.6), f(kS, 2.8), f(kS, 3.0), f(kS, 3.01)].join());
      const nurD = d => paarungsWert({werte: {ptam: null, scs: null, dpr: d, ptat: null}}, {werte: {dpr: d}}, st0);
      pruef("Schwäche: Punkte stimmen (−0,4 → −0,6; −1 → −2; +1 → +1)", [nurD(-0.4), nurD(-1), nurD(1)].map(x => x.toFixed(2)).join() === "-0.60,-2.00,1.00", [nurD(-0.4), nurD(-1), nurD(1)].join());
      bsSettings.schwelle = {dpr: -1};
      pruef("Eigene Schwelle tiefer: bis dahin zählt es einfach, danach nur das Fehlende extra", nurD(-1).toFixed(2) === "-1.00" && nurD(-1.4).toFixed(2) === "-1.60" && nurD(-2).toFixed(2) === "-3.00", [nurD(-1), nurD(-1.4), nurD(-2)].join());
      bsSettings.schwelle = {dpr: 2};
      pruef("Eigene Schwelle höher als der Schnitt: ein besseres Kalb bekommt nie weniger Punkte", [-2, -1, 0, 1, 1.4, 1.6, 2, 3].map(nurD).every((x, i, a) => !i || x > a[i - 1]) && nurD(1) < 1);
      bsSettings.schwelle = alt;
    }
    pruef("Namen vergleichbar (Lionel-ET = LIONEL P)", bullKern("Lionel-ET") === bullKern("LIONEL P") && bullKern("Lionel") === "LIONEL");
    // Werte ändern: Name antippen → Formular
    document.querySelector('#tankListe [data-tank-bearb="h-SCHWER"]').click();
    pruef("Bulle antippen: Formular mit seinen Werten + „Aus dem Tank nehmen“", !tf.hidden && tf.elements.name.value === "Schwer" && tf.elements.scs.value === "2,6" && !document.getElementById("tankFormWeg").hidden && document.getElementById("tankFormOk").textContent === "Speichern");
    tf.elements.sce.value = "1,5"; tf.requestSubmit();
    pruef("Geändert statt doppelt", tank().length === 4 && imTank("Schwer").sce === 1.5);
    // Rausnehmen (mit Rückfrage)
    const confirmAlt = window.confirm; window.confirm = () => true;
    document.querySelector('#tankListe [data-tank-bearb="h-VATER8"]').click();
    document.getElementById("tankFormWeg").click();
    window.confirm = confirmAlt;
    pruef("Bulle aus dem Tank nehmen", tf.hidden && tank().length === 3 && !imTank("Vater8 P") && !/Vater8 P/.test(document.getElementById("tankListe").innerText));
    // Fehler 14.12.: nach dem Öffnen der App stand „Im Tank: 0“, obwohl Bullen drin waren (Tank wurde beim Start nicht gezeichnet)
    document.getElementById("tankAnzahl").textContent = "0"; document.getElementById("tankListe").innerHTML = ""; document.getElementById("tankKurz").textContent = "";
    zuchtStart();
    pruef("App-Start zeichnet den Tank (Anzahl, Namen, Liste)", document.getElementById("tankAnzahl").textContent === "3" && /Halbbruder/.test(document.getElementById("tankKurz").textContent) &&
      document.querySelectorAll("#tankListe [data-tank-raus]").length === 3, document.getElementById("tankAnzahl").textContent);
    // Tank als aufklappbares Menü: zu = Anzahl + Namen, auf = Liste mit „✎ ändern“ / „✕ raus“
    const ti = document.getElementById("tankInhalt");
    pruef("Tank-Menü: zugeklappt Anzahl + Namen", document.getElementById("tankAnzahl").textContent === "3" && /Halbbruder/.test(document.getElementById("tankKurz").textContent), document.getElementById("tankKurz").textContent);
    ti.open = true; ti.dispatchEvent(new Event("toggle")); await warte(50);
    pruef("Tank-Menü aufklappen: jeder Bulle mit „✎ ändern“ und „✕ raus“, gemerkt", ti.open && document.querySelectorAll("#tankListe [data-tank-raus]").length === 3 && localStorage.getItem("poolehof-tank-offen") === "1" &&
      document.querySelector('#tankListe [data-tank-raus="h-SCHWER"]').getBoundingClientRect().height > 0);
    const confirmAlt2 = window.confirm; let gefragtRaus = "";
    window.confirm = m => { gefragtRaus = m; return false; };
    document.querySelector('#tankListe [data-tank-raus="h-SCHWER"]').click();
    pruef("„✕ raus“ fragt nach – Nein lässt den Bullen drin", /Schwer aus dem Tank nehmen/.test(gefragtRaus) && imTank("Schwer") && tank().length === 3);
    document.querySelector('#tankListe button[data-tank-bearb="h-SCHWER"]:not(.tank-name)').click();
    pruef("„✎ ändern“ öffnet das Formular", !tf.hidden && tf.elements.name.value === "Schwer");
    document.getElementById("tankFormZu").click();
    window.confirm = () => true;
    hand({name: "Weg Bald", ptam: "900", scs: "2,9", dpr: "0", ptat: "0,5", sce: "", vater: "", mv: ""});
    pruef("Neuer Bulle: Zähler steigt", tank().length === 4 && document.getElementById("tankAnzahl").textContent === "4");
    document.querySelector('#tankListe [data-tank-raus="h-WEGBALD"]').click();
    window.confirm = confirmAlt2;
    pruef("„✕ raus“ + Ja: Bulle weg, Zähler 3", !imTank("Weg Bald") && tank().length === 3 && document.getElementById("tankAnzahl").textContent === "3", JSON.stringify(tank().map(b => b.id)));
    // Alles bearbeitbar: Gewicht, Anteile, KO – bleibt gespeichert, im Browser und im Hof-Speicher
    document.getElementById("bsEinstellungen").open = true;
    const feld = document.querySelector('#gewichtListe [data-gewicht="ptam"]');
    feld.value = "50"; feld.dispatchEvent(new Event("input", {bubbles: true}));
    const qm = document.getElementById("quoteMelkend"); qm.value = "30"; qm.dispatchEvent(new Event("change"));
    const qg = document.getElementById("quoteGesamt"); qg.value = "50"; qg.dispatchEvent(new Event("change"));
    pruef("Gewicht + Anteile: erst nur auf diesem Gerät, mit Hinweis", bsSettings.gewichte.ptam === 50 && ladeBsSettings().gewichte.ptam === 65 && ladeBsSettings().quoteMelkend !== 30 && bsAbweichend() &&
      !document.getElementById("bsLokal").hidden && /nur auf diesem Gerät/.test(document.getElementById("bsLokal").innerText));
    ein = einteilen();
    pruef("Neue Anteile wirken: melkend 3 von 10, gesamt 10 von 20", ein.st.hoMelk === 3 && ein.st.ho === 10, JSON.stringify(ein.st));
    const ko = document.querySelector('#gewichtListe [data-ko="ptat"]'); ko.value = ""; ko.dispatchEvent(new Event("change"));
    ein = einteilen();
    pruef("KO-Grenze leeren: Tier mit PTAT unter 0 bekommt jetzt Holstein", bsSettings.ko.ptat === null && ein.map.get("0812345689").rec === "ho" && ein.st.ko === 0, JSON.stringify(bsSettings.ko));
    ko.value = "0"; ko.dispatchEvent(new Event("change"));
    const sw = id => document.querySelector(`#schwelleListe [data-schwelle="${id}"]`), setzeSw = (id, v) => { sw(id).value = v; sw(id).dispatchEvent(new Event("change", {bubbles: true})); };
    pruef("Schwächen-Menü: ein Feld je Index-Merkmal, leer = Herdenschnitt", document.querySelectorAll("#schwelleListe [data-schwelle]").length === aktiveKriterien().length && sw("dpr").value === "" && sw("dpr").placeholder === "Ø Herde", sw("dpr") && sw("dpr").placeholder);
    pruef("„Als Standard speichern“ + „Standard laden“ stehen ganz unten, nach den Schwächen", ["speichern", "laden"].every(x => { const b = document.querySelectorAll(`#bsEinstellungen [data-standard-${x}]`); return b.length === 1 && !!(document.querySelector(".bs-schwaechen").compareDocumentPosition(b[0]) & Node.DOCUMENT_POSITION_FOLLOWING); }));
    {
      const fuss = document.querySelector(".bs-standard-fuss"), lok = document.getElementById("bsLokal"), war = lok.hidden, an = () => getComputedStyle(fuss).display !== "none";
      lok.hidden = true; const ohne = an(); lok.hidden = false; const mit = an(); lok.hidden = war;
      pruef("Standard-Knöpfe nie doppelt: ohne Änderung unten im Menü, mit Änderung nur im Hinweis", ohne && !mit);
    }
    const schnitt = id => (sw(id).closest(".bs-schwelle-zeile").querySelector(".bs-schwelle-schnitt") || {}).innerText || "", mwD = einteilen().tiere.stat.dpr.mw;
    pruef("Schwächen-Menü: Herdenschnitt steht bei jedem Merkmal", aktiveKriterien().every(k => /^Herde Ø [+-]?[\d.,]+$/.test(schnitt(k.id))) && schnitt("dpr") === "Herde Ø " + paarWert(KUH_KRITERIEN.find(k => k.id === "dpr"), mwD), aktiveKriterien().map(k => schnitt(k.id)).join(" | "));
    setzeSw("ptam", "1.200"); setzeSw("dpr", "−0,5");
    pruef("Schwelle eintragen: 1.200 und −0,5 richtig gelesen, gilt erst nur hier", bsSettings.schwelle.ptam === 1200 && bsSettings.schwelle.dpr === -0.5 && !("dpr" in ladeBsSettings().schwelle) && bsAbweichend(), JSON.stringify(bsSettings.schwelle));
    pruef("Schwelle: darunter steht, ab wann 1,5-fach und doppelt gilt", /unter -0,5: 1,5-fach · unter -[\d,]+: doppelt/.test(document.querySelector('[data-schwelle-text="dpr"]').innerText.replace(/−/g, "-")), document.querySelector('[data-schwelle-text="dpr"]').innerText);
    pruef("Herdenschnitt bleibt sichtbar, wenn eine eigene Schwelle drinsteht", /^Herde Ø /.test(schnitt("dpr")) && sw("dpr").value === "-0,5");
    setzeSw("scs", "29");
    pruef("Schwelle: unmögliche Zahl wird abgelehnt", !("scs" in bsSettings.schwelle) && sw("scs").value === "" && /passt nicht/.test(document.getElementById("schwelleMeldung").innerText));
    setzeSw("ptam", "");
    pruef("Schwelle leeren = wieder Herdenschnitt", !("ptam" in bsSettings.schwelle) && /Schwäche: DPR < -0,5/.test(document.getElementById("gewichtKurz").textContent), document.getElementById("gewichtKurz").textContent);
    document.querySelector("#bsLokal [data-standard-speichern]").click();
    pruef("Schwelle als Standard gespeichert (für alle Geräte)", ladeBsSettings().schwelle.dpr === -0.5 && herde.einstellungen.schwelle.dpr === -0.5);
    pruef("Kuhliste „Als Standard speichern“: im Browser gespeichert", ladeBsSettings().gewichte.ptam === 50 && ladeBsSettings().quoteMelkend === 30 && ladeBsSettings().quoteGesamt === 50 && !bsAbweichend());
    recUmstellen("0812345679");   // Umstellung muss auch auf dem anderen Gerät ankommen
    await warte(1800);   // Sicherung im Hof-Speicher läuft kurz verzögert
    const fern = await hsAnfrage({aktion: "laden", schluessel: hsZugang.auth});
    const fernKlar = await hsEntschluesseln(fern.daten);
    pruef("Bullen im Tank verschlüsselt im Hof-Speicher", fernKlar.einstellungen && fernKlar.einstellungen.tank.length === 3 && fernKlar.einstellungen.tank.some(b => b.name === "Halbbruder"), JSON.stringify(fernKlar.einstellungen && fernKlar.einstellungen.tank).slice(0, 200));
    pruef("Einstellungen verschlüsselt im Hof-Speicher (für alle Geräte)", fernKlar.einstellungen && fernKlar.einstellungen.gewichte.ptam === 50 && fernKlar.einstellungen.quoteMelkend === 30 && fernKlar.einstellungen.ko.ptat === 0 && fernKlar.einstellungen.melkendExtra === true &&
      fernKlar.einstellungen.bullensuche.kriterien[0].de.value === 145 && fernKlar.einstellungen.bullensuche.milch.an === false, JSON.stringify(fernKlar.einstellungen));
    // anderes Gerät: kennt die Einstellungen nicht, holt sie aus dem Hof-Speicher
    localStorage.removeItem(BS_SETTINGS_KEY); bsSettings = ladeBsSettings();
    localStorage.removeItem(CRITERIA_STORAGE_KEY); state.criteria = JSON.parse(JSON.stringify(DEFAULT_CRITERIA)); renderAll();
    pruef("Ohne eigene Einstellungen: Standardwerte, Tank leer", bsSettings.gewichte.ptam === 65 && bsSettings.quoteGesamt === 40 && tank().length === 0);
    herde.hochgeladen = new Date(Date.now() - 60000).toISOString(); herde.einstellungen = {stand: new Date(0).toISOString()}; speichereHerde();
    await hsAbgleichen();
    pruef("Anderes Gerät übernimmt die Bullen im Tank", tank().length === 3 && /Halbbruder/.test(document.getElementById("tankListe").innerText), JSON.stringify(tank().map(b => b.name)));
    pruef("Anderes Gerät übernimmt selbst umgestellte Tiere", bsSettings.selbst["0812345679"] === "bb" && einteilen().map.get("0812345679").rec === "bb", JSON.stringify(bsSettings.selbst));
    recUmstellen("0812345679"); hlMeldungText = "";
    pruef("Anderes Gerät übernimmt Einstellungen aus dem Hof-Speicher", bsSettings.gewichte.ptam === 50 && bsSettings.quoteMelkend === 30 && document.querySelector('#gewichtListe [data-gewicht="ptam"]').value === "50" && document.getElementById("quoteMelkend").value === "30", JSON.stringify(bsSettings));
    pruef("Anderes Gerät übernimmt Bullensuche-Kriterien + Milch-Filter + Häkchen", state.criteria[0].de.value === 145 && JSON.parse(localStorage.getItem(CRITERIA_STORAGE_KEY))[0].de.value === 145 &&
      /1\.500 lbs/.test(document.getElementById("milchBtn").textContent) && bsSettings.melkendExtra === true && document.getElementById("melkendExtra").checked, JSON.stringify(state.criteria[0]));
    // Zwei Geräte gleichzeitig: nichts überschreibt sich (27.12.)
    {
      await hsSpeichern();
      const holen = async () => hsEntschluesseln((await hsAnfrage({aktion: "laden", schluessel: hsZugang.auth})).daten);
      const vonAnderem = async aendern => { const h = await holen(); aendern(h); h.einstellungen.stand = new Date(Date.now() + 5).toISOString(); const u = await hsVerschluesseln(h); u.stand = new Date(herdeStand(h)).toISOString(); return hsAnfrage({aktion: "speichern", schluessel: hsZugang.auth, daten: u}); };
      const [A, B, C] = ["0812345671", "0812345672", "0812345673"], tankVorher = JSON.stringify(tank()), selbstVorher = JSON.stringify(bsSettings.selbst);
      await vonAnderem(h => { h.einstellungen.selbst[A] = "bb"; });
      bsSettings.selbst = {...bsSettings.selbst, [B]: "ho"}; speichereBsSettings(); clearTimeout(bsSettingsTimer); await hsSpeichern();
      let f = await holen();
      pruef("Zwei Geräte stellen verschiedene Kühe um: beide Entscheidungen bleiben", f.einstellungen.selbst[A] === "bb" && f.einstellungen.selbst[B] === "ho" && bsSettings.selbst[A] === "bb" && bsSettings.selbst[B] === "ho", JSON.stringify(f.einstellungen.selbst));
      // anderes Gerät spielt eine neue Liste ein, dieses (alter Stand) stellt danach noch eine Kuh um
      const neuDatum = new Date(Date.now() + 1000).toISOString();
      await vonAnderem(h => { h.hochgeladen = neuDatum; h.datei = "Neue Liste.csv"; });
      bsSettings.selbst = {...bsSettings.selbst, [C]: "bb"}; speichereBsSettings(); clearTimeout(bsSettingsTimer); await hsSpeichern(); f = await holen();
      pruef("Neue Liste vom anderen Gerät wird nicht zurückgedreht, alle Entscheidungen bleiben", f.datei === "Neue Liste.csv" && herde.datei === "Neue Liste.csv" && [A, B, C].every(x => f.einstellungen.selbst[x] && bsSettings.selbst[x]), f.datei + JSON.stringify(f.einstellungen.selbst));
      // zurückgenommen bleibt zurückgenommen (auch wenn das andere Gerät es noch kennt)
      delete bsSettings.selbst[A]; speichereBsSettings(); clearTimeout(bsSettingsTimer);
      await vonAnderem(h => { h.einstellungen.tank = h.einstellungen.tank.filter(b => b.name !== "Halbbruder"); });
      await hsAbgleichen(); f = await holen();
      pruef("Zurückgenommene Umstellung kommt nicht wieder; entfernter Bulle bleibt weg", !(A in f.einstellungen.selbst) && !(A in bsSettings.selbst) && f.einstellungen.selbst[B] === "ho" && !tank().some(b => b.name === "Halbbruder") && !f.einstellungen.tank.some(b => b.name === "Halbbruder"), JSON.stringify([f.einstellungen.selbst, tank().map(b => b.name)]));
      // zwei Speicherungen auf einmal
      bsSettings.selbst[A] = "ho"; speichereBsSettings(); clearTimeout(bsSettingsTimer);
      const p1 = hsSpeichern(); bsSettings.selbst[C] = "ho"; speichereBsSettings(); clearTimeout(bsSettingsTimer); const p2 = hsSpeichern(); await Promise.all([p1, p2]); f = await holen();
      pruef("Schnell hintereinander umgestellt: letzter Stand ist gespeichert", f.einstellungen.selbst[A] === "ho" && f.einstellungen.selbst[C] === "ho", JSON.stringify(f.einstellungen.selbst));
      // neue Liste hier einspielen: Entscheidungen bleiben
      const zeilen = [herde.header, ...herde.rows].map(r => r.map(x => x === null || x === undefined ? "" : String(x)));
      const vor = JSON.stringify(bsSettings.selbst); uebernehmeTabelle(zeilen, "Zuchtwerte neu.csv"); await hsSpeichern(); f = await holen();
      pruef("Neue Zuchtwert-Liste: eigene Entscheidungen bleiben und wirken", JSON.stringify(bsSettings.selbst) === vor && einteilen().map.get(B).rec === "ho" && einteilen().map.get(B).selbst && f.datei === "Zuchtwerte neu.csv" && f.einstellungen.selbst[B] === "ho", JSON.stringify(f.einstellungen.selbst));
      // neue Liste, gleiche Kühe: andere Werte, andere Reihenfolge, Ohrmarken anders geschrieben, eine Kuh fehlt zwischendurch
      {
        const herdeVor = JSON.parse(JSON.stringify(herde)), iOhr = herde.mapping.ohr, iMilch = herde.mapping.ptam;
        const entschieden = {[A]: "ho", [B]: "bb", [C]: "ho"};
        bsSettings.selbst = {...entschieden}; speichereBsSettings(); clearTimeout(bsSettingsTimer); await hsSpeichern();
        const kuehe = herde.rows.map(r => r.map(x => x === null || x === undefined ? "" : String(x)));
        const anders = kuehe.map((r, i) => r.map((x, j) => j === iOhr ? "DE " + ohrKey(x).replace(/(\d{2})(\d{3})(\d{5})$/, "$1 $2 $3") : j === iMilch ? String(3000 - i * 137) : x)).reverse();
        const wirkt = () => [A, B, C].every(k => { const t = einteilen().map.get(k); return t && t.selbst && t.rec === entschieden[k]; });
        const werteVor = einteilen().map.get(A).werte.ptam;
        uebernehmeTabelle([herde.header, ...anders], "Zuchtwerte April.csv"); await hsSpeichern();
        pruef("Neue Zuchtwerte bei gleichen Kühen (andere Reihenfolge + Schreibweise): eigene Entscheidungen bleiben und wirken", wirkt() && einteilen().map.get(A).werte.ptam !== werteVor && herdenTiere().length === kuehe.length, JSON.stringify([bsSettings.selbst, [A, B, C].map(k => (einteilen().map.get(k) || {}).rec)]));
        uebernehmeTabelle([herde.header, ...anders.filter(r => ohrKey(r[iOhr]) !== A)], "ohne eine Kuh.csv"); await hsSpeichern();
        const weg = !einteilen().map.get(A);
        uebernehmeTabelle([herde.header, ...anders], "wieder alle.csv"); await hsSpeichern();
        pruef("Kuh fehlt in einer Liste und kommt später wieder: Entscheidung ist noch da", weg && wirkt());
        bsSettings = ladeBsSettings(); werteAus();
        pruef("App neu geöffnet: Entscheidungen noch da", wirkt(), JSON.stringify(bsSettings.selbst));
        localStorage.removeItem(BS_SETTINGS_KEY); localStorage.removeItem(HS_HERDE_BASIS_KEY); bsSettings = ladeBsSettings();
        herde = {...herdeVor, hochgeladen: new Date(Date.now() - 3600000).toISOString(), einstellungen: {stand: new Date(0).toISOString()}}; speichereHerde(); await hsAbgleichen();
        pruef("Anderes Gerät: bekommt neue Liste und alle Entscheidungen", herde.datei === "wieder alle.csv" && wirkt(), herde.datei + JSON.stringify(bsSettings.selbst));
        uebernehmeTabelle([herdeVor.header, ...kuehe], herdeVor.datei); await hsSpeichern();
      }
      bsSettings.selbst = JSON.parse(selbstVorher); bsSettings.tank = JSON.parse(tankVorher); hlMeldungText = ""; speichereBsSettings(); clearTimeout(bsSettingsTimer); await hsSpeichern(); werteAus();
      document.getElementById("herdeErsetzt").hidden = true;
    }
    // alte Kuhnummern (Lely) im Hof-Speicher → werden beim Abgleich gelöscht, hier und im Hof-Speicher
    pruef("Alte Kuhnummern: Aufräumen", (() => { const h = {kuhnummern: {a: 1}, kuhnummernStand: "x", rows: []}; return herdeAltlastenWeg(h) && !("kuhnummern" in h) && !("kuhnummernStand" in h) && !herdeAltlastenWeg(h); })());
    herde.kuhnummern = {"0812345670": "70"}; herde.kuhnummernStand = new Date().toISOString(); herde.einstellungen.stand = new Date().toISOString(); bsSettings.stand = herde.einstellungen.stand;
    speichereHerde(); await hsSpeichern();
    const mitAlt = await hsEntschluesseln((await hsAnfrage({aktion: "laden", schluessel: hsZugang.auth})).daten);
    herde.hochgeladen = new Date(Date.now() - 120000).toISOString(); herde.einstellungen = {stand: new Date(0).toISOString()}; bsSettings.stand = new Date(0).toISOString(); speichereHerde();
    await hsAbgleichen();
    const ohneAlt = await hsEntschluesseln((await hsAnfrage({aktion: "laden", schluessel: hsZugang.auth})).daten);
    pruef("Alte Kuhnummern: beim Abgleich gelöscht – auf dem Gerät und im Hof-Speicher", mitAlt.kuhnummern && !("kuhnummern" in herde) && !("kuhnummernStand" in herde) && !("kuhnummern" in ohneAlt) && !("kuhnummernStand" in ohneAlt) && herdenTiere().length === 20 && bsSettings.gewichte.ptam === 50,
      JSON.stringify(Object.keys(ohneAlt)));
    // alte deutsche Netrind-Liste: wird erkannt, aber ohne amerikanische Zuchtwerte → klarer Hinweis
    const netrind = ["Ohrmarke;Name;RZG;M-kg;RZS;stl;RZD;RZR;stä", ...Array.from({length: 5}, (_, i) => `DE 08 123 456${70 + i};Kuh${i};${100 + i};${200 + i};99;100;98;97;96`)].join("\r\n");
    const vorNetrind = herde.hochgeladen, alertAlt = window.alert; let abgelehnt = "";
    window.alert = m => { abgelehnt = String(m); };
    await uebernehmeDatei(new File([netrind], "Zuchtwerte wbl.csv", {type: "text/csv"}));
    window.alert = alertAlt;
    pruef("Alte deutsche Liste wird abgelehnt, bisherige Liste bleibt", /fehlen die Spalten: Laktation, PTAM, SCS, DPR, PTAT/.test(abgelehnt) && herde.hochgeladen === vorNetrind && herdenTiere().length === 20, abgelehnt);
    pruef("Zuchtplanung: kein Upload-Feld, kein „Spalten prüfen“/Zuordnen, kein „Liste entfernen“",
      !document.querySelector("#herdeKarte input[type=file], #herdeKarte .bs-drop, #herdeMapping, #spaltenLink, #herdeLoeschen") && !/Spalten prüfen|hineinziehen/.test(document.getElementById("herdeKarte").innerText) && typeof renderMapping === "undefined");
    pruef("Einstellungen: „Zuchtwert-Liste austauschen“ mit aktuellem Stand", !!document.querySelector("#viewEinstellungen #herdeFile") && /20 Tiere/.test(document.getElementById("herdeStandEinst").textContent), document.getElementById("herdeStandEinst").textContent);
    // gespeicherte alte Liste (ohne US-Werte, z. B. Netrind vom 4.11.) → klarer Hinweis, wo die neue hinkommt
    const herdeEcht = herde;
    herde = {...herdeEcht, header: ["Ohrmarke", "RZG"], rows: [["DE 08 123 45670", "120"]], mapping: {...erkenneSpalten(["Ohrmarke", "RZG"], [["DE 08 123 45670", "120"]])}};
    renderHerdeStatus();
    pruef("Alte gespeicherte Liste: Hinweis auf Einstellungen", /alte Liste ohne amerikanische Zuchtwerte/.test(document.getElementById("herdeStatus").innerText) && /Zuchtwert-Liste austauschen/.test(document.getElementById("herdeStatus").innerText), document.getElementById("herdeStatus").innerText);
    herde = herdeEcht; renderHerdeStatus();
    // Excel mit echten Zahlen- und Datumszellen (0,53 darf nicht 530 werden, 1153 nicht 1,153)
    const XLSX2 = await ladeSheetJS();
    const wbUS = XLSX2.utils.book_new();
    XLSX2.utils.book_append_sheet(wbUS, XLSX2.utils.aoa_to_sheet([usKopf.split(";"), ["DE000812345670", 12, 1, new Date(2021, 9, 9), 2, "Cohen", "Baldini", 1500, 100, 1153, 40, 300, 2.91, -0.6, 2800, 0.53, 1]]), "TPI");
    await uebernehmeDatei(new File([XLSX2.write(wbUS, {type: "array", bookType: "xlsx"})], "Zuchtwerte.xlsx"));
    const xt = herdenTiere()[0];
    pruef("Excel: Zahlen richtig (PTAM 1153, PTAT 0,53, SCS 2,91, DPR −0,6), Datum lesbar", xt && xt.werte.ptam === 1153 && xt.werte.ptat === 0.53 && xt.werte.scs === 2.91 && xt.werte.dpr === -0.6 && xt.info.geburt === "09.10.2021" && xt.lakt === 2, JSON.stringify(xt));
    pruef("Zahlen: 0.530 ist keine Tausender-Schreibweise", zahl("0.530") === 0.53 && zahl("1.153") === 1153 && zahl("2,91") === 2.91 && zahl("+1,9") === 1.9);
    // neue Liste hochladen: Einstellungen bleiben
    await uebernehmeDatei(new File([usListe], "Zuchtwerte USA neu.csv", {type: "text/csv"}));
    pruef("Neue Liste: Bullen im Tank bleiben", tank().length === 3 && herde.einstellungen.tank.length === 3);
    pruef("Neue Liste: Einstellungen bleiben", bsSettings.gewichte.ptam === 50 && herde.einstellungen.gewichte.ptam === 50 && herde.einstellungen.quoteMelkend === 30);
    // alte Einstellungen (deutsche Zuchtwerte) werden auf die neuen Standardwerte umgestellt
    pruef("Alte Einstellungen (v2) → neue Standardwerte", (() => { const b = bsSettingsBereinigen({v: 2, quote: 20, gewichte: {milch: 40, sta: 10}}); return b.gewichte.ptam === 65 && !("milch" in b.gewichte) && b.quoteMelkend === 25 && b.quoteGesamt === 40 && b.ko.ptat === 0 && b.melkendExtra === false && b.bullensuche.milch.an === false; })());
    document.getElementById("bsEinstellungen").open = true; renderGewichte();
    const fPt = document.querySelector('#gewichtListe [data-gewicht="ptam"]'); fPt.value = "20"; fPt.dispatchEvent(new Event("input", {bubbles: true}));
    const qg2 = document.getElementById("quoteGesamt"); qg2.value = "10"; qg2.dispatchEvent(new Event("change"));
    const tankVor = tank().length;
    document.querySelector("#bsEinstellungen [data-standard-laden]").click();
    pruef("Kuhliste „Standard laden“ lässt die Bullen im Tank", tank().length === tankVor && tankVor === 3);
    pruef("Kuhliste „Standard laden“: zurück auf den Hof-Standard (PTAM 50, gesamt 50)", bsSettings.gewichte.ptam === 50 && bsSettings.quoteGesamt === 50 && document.getElementById("quoteGesamt").value === "50" &&
      document.querySelector('#gewichtListe [data-gewicht="ptam"]').value === "50" && !bsAbweichend());
  });
  await schritt("MwSt, Nummern, Zurück", async () => {
    const jahr = new Date().getFullYear();
    // Standardpreis mit 7 % für Säen
    await fbAendern({typ: "standardpreise", liste: [{"Tätigkeit": "Säen", Einheit: "ha", "Preis (€)": 60, "MwSt (%)": 7}, {"Tätigkeit": "Mähen", Einheit: "h", "Preis (€)": 70, "MwSt (%)": 19}]});
    pruef("MwSt-Vorschlag aus den Standardpreisen", fbMwstVorschlag("Säen", "ha", "Muster") === 7 && fbMwstVorschlag("Mähen", "h", "Muster") === 19 && fbMwstVorschlag("Unbekannt", "h", "Muster") === 19);
    pruef("Kein MwSt-Feld mehr oben, Spalte je Position", !$fb("fbReMwst"));
    await fbAendern({typ: "neu", eintrag: {ID: "M-1", Datum: fbHeuteIso(), Mandant: "Muster", "Tätigkeit": "Säen", Kultur: "Mais", Menge: "10", Einheit: "ha", Stunden: "", Rechnung: "", "Prüfen": ""}});
    await fbAendern({typ: "neu", eintrag: {ID: "M-2", Datum: fbHeuteIso(), Mandant: "Muster", "Tätigkeit": "Mähen", Kultur: "Grünland", Menge: "", Einheit: "", Stunden: "3", Rechnung: "", "Prüfen": ""}});
    fbRe = {mandant: "Muster", positionen: {}, vorauswahl: new Set(["M-1", "M-2"])};
    fbZeigeTab("rechnung"); await warte(100);
    const mw = id => $fb("fbRePositionen").querySelector(`tr[data-id="${id}"] [data-k="mwst"]`);
    pruef("Positionen bekommen die MwSt aus den Standardpreisen", mw("M-1") && mw("M-1").value === "7" && mw("M-2").value === "19", [mw("M-1") && mw("M-1").value, mw("M-2") && mw("M-2").value].join());
    fbRe.positionen["M-1"].preis = "60"; fbRe.positionen["M-2"].preis = "70"; fbRenderRePositionen();
    pruef("Summe zeigt MwSt je Satz", /MwSt 7 % auf 600,00/.test($fb("fbReSumme").innerText) && /MwSt 19 % auf 210,00/.test($fb("fbReSumme").innerText) && /Gesamt: 891,90/.test($fb("fbReSumme").innerText.replace(/\s/g, " ")), $fb("fbReSumme").innerText);
    const echtConfirm = window.confirm; window.confirm = () => true;
    // Rechnungsnummer nie doppelt: in den Stammdaten eine kleinere "letzte Nummer" eintragen
    const testhof = fbDaten.firmen.find(f => f.Firma === "Testhof");
    const vorher = fbDaten.rechnungen.filter(r => r.Firma === "Testhof").map(r => r["Rechnungs-Nr."]);
    await fbAendern({typ: "firma", alt: "Testhof", felder: {...testhof, "Letzte Rechnungs-Nr.": jahr + "-001"}});
    $fb("fbReFirma").value = "Testhof"; $fb("fbReDatum").value = fbHeuteIso();
    await fbRechnungErstellen(); await warte(300);
    window.confirm = echtConfirm;
    const re = fbDaten.rechnungen[fbDaten.rechnungen.length - 1];
    const alleNr = fbDaten.rechnungen.filter(r => r.Firma === "Testhof").map(r => r["Rechnungs-Nr."]);
    pruef("Rechnungsnummer nie doppelt (trotz kleinerer „letzter Nr.“)", re && !vorher.includes(re["Rechnungs-Nr."]) && new Set(alleNr).size === alleNr.length, JSON.stringify([re && re["Rechnungs-Nr."], vorher]));
    pruef("Rechnung speichert MwSt je Satz", re && re["MwSt je Satz"].length === 2 && re.MwSt === 81.9 && re.Brutto === 891.9 && re.Positionen.find(p => p.id === "M-1").mwst === 7, JSON.stringify(re && [re["MwSt je Satz"], re.MwSt, re.Brutto]));
    pruef("Rechnungsansicht zeigt beide MwSt-Sätze", /MwSt 7 % auf/.test($fb("rechnungDruck").innerText) && /MwSt 19 % auf/.test($fb("rechnungDruck").innerText));
    pruef("Preise merken den MwSt-Satz", fbDaten.preise.some(p => p["Tätigkeit"] === "Säen" && p["MwSt (%)"] === 7));
    // Zurück: Rechnungsansicht schließt mit "Zurück", Seite bleibt
    const tiefeVor = verlaufTiefe();
    history.back(); await warte(400);
    pruef("Zurück schließt zuerst die Rechnungsansicht", $fb("rechnungDruck").hidden && fbTab === "rechnung", JSON.stringify([$fb("rechnungDruck").hidden, fbTab, tiefeVor, verlaufTiefe()]));
    // Zurück: Liste → Auswahl → Rechnung → Zurück → Liste mit Auswahl
    geheZu("feld-liste"); await warte(50);
    if (fbAuswahl) $fb("fbAuswahlKnopf").click();
    $fb("fbAuswahlKnopf").click();
    const offen = fbOffeneFuer("Muster").map(a => a.ID).slice(0, 1);
    offen.forEach(fbAuswahlUmschalten);
    $fb("fbAuswahlUebernehmen").click(); await warte(300);
    pruef("Zurück-Knopf oben sichtbar", fbTab === "rechnung" && !document.getElementById("appZurueckLeiste").hidden, JSON.stringify([fbTab, verlaufTiefe()]));
    document.getElementById("appZurueck").click(); await warte(400);
    pruef("„← Zurück“ führt von der Rechnung zur Liste, Auswahl bleibt", fbTab === "liste" && location.hash === "#feld-liste" && fbAuswahl && offen.every(id => fbAuswahl.has(id)), JSON.stringify([fbTab, location.hash, fbAuswahl && [...fbAuswahl]]));
    $fb("fbAuswahlKnopf").click();
    // Zurück zwischen Ansichten: Feldbuch → Start → Zurück → Feldbuch
    document.querySelector('.appnav-item[data-view="start"]').click(); await warte(200);
    pruef("Menü-Link öffnet Start", !document.getElementById("viewStart").hidden);
    history.back(); await warte(400);
    pruef("Zurück-Taste führt wieder ins Feldbuch (Liste)", !document.getElementById("viewFeld").hidden && fbTab === "liste", location.hash);
  });
  await schritt("E-Rechnung", async () => {
    const echtSichern = fbSichern; let gesichert = null;
    fbSichern = async (name, inhalt, typ) => { gesichert = {name, inhalt: String(inhalt), typ}; return "heruntergeladen"; };
    try {
      // Firma ohne E-Mail/Telefon → klare Liste, was fehlt
      const alt = fbDaten.rechnungen.find(r => r.Firma === "Testhof" && r.Status !== "storniert");
      fbGespeicherteRechnungZeigen(alt["Rechnungs-Nr."], "Testhof"); await warte(200);
      pruef("Knöpfe PDF + E-Rechnung oben und am Ende", document.querySelectorAll("#rechnungDruck [data-re-pdf]").length === 2 && document.querySelectorAll("#rechnungDruck [data-re-xml]").length === 2);
      document.querySelector("#rechnungDruck .re-unten [data-re-xml]").click(); await warte(100);
      pruef("Fehlende Angaben werden genannt statt ungültiger Datei", !gesichert && /fehlt noch/.test($fb("reXmlHinweis").innerText) && /E-Mail/.test($fb("reXmlHinweis").innerText), $fb("reXmlHinweis").innerText);
      $fb("reZu").click(); await warte(300);
      const altNr = alt["Rechnungs-Nr."];
      // Angaben ergänzen, neue Rechnung, E-Rechnung herunterladen
      const th = fbDaten.firmen.find(f => f.Firma === "Testhof");
      await fbAendern({typ: "firma", alt: "Testhof", felder: {...th, "PLZ Ort": "12345 Testdorf", IBAN: "DE02120300000000202051", Telefon: "+49 7000 1", "E-Mail": "hof@example.com", Steuernummer: "00000/00000", "Hinweis auf Rechnung": "Testhinweis"}});
      const mu = fbDaten.mandanten.find(m => m.Kurzname === "Muster");
      await fbAendern({typ: "mandant", mandant: {...mu, "E-Mail": "muster@example.com"}});
      await fbAendern({typ: "neu", eintrag: {ID: "X-1", Datum: fbHeuteIso(), Mandant: "Muster", "Tätigkeit": "Säen", Kultur: "Mais", Menge: "2", Einheit: "ha", Stunden: "", Rechnung: "", "Prüfen": ""}});
      const r = await fbSofort({typ: "rechnung", firma: "Testhof", mandant: "Muster", datum: fbHeuteIso(), positionen: [{id: "X-1", datum: fbHeuteIso(), text: "Säen Mais", menge: 2, einheit: "ha", preis: 60, mwst: 7}]});
      fbRechnungZeigen(r); await warte(200);
      pruef("Hinweis der Firma steht auf der Rechnung", /Testhinweis/.test($fb("rechnungDruck").innerText));
      document.querySelector("#rechnungDruck [data-re-xml]").click(); await warte(100);
      pruef("E-Rechnung (XRechnung) wird erzeugt", gesichert && /\(E-Rechnung\)\.xml$/.test(gesichert.name) && gesichert.inhalt.includes("urn:xeinkauf.de:kosit:xrechnung_3.0") && gesichert.inhalt.includes(`<ram:ID>${r.nr}</ram:ID>`) && gesichert.inhalt.includes('unitCode="H18"'), gesichert && gesichert.name);
      $fb("reZu").click(); await warte(300);
      // spätere Adressänderung ändert eine erstellte Rechnung nicht
      await fbAendern({typ: "mandant", mandant: {...fbDaten.mandanten.find(m => m.Kurzname === "Muster"), "Straße": "Neue Straße 99"}});
      gesichert = null;
      fbGespeicherteRechnungZeigen(r.nr, "Testhof"); await warte(200);
      document.querySelector("#rechnungDruck [data-re-xml]").click(); await warte(100);
      // ältere Rechnung (damals ohne E-Mail): nach dem Ergänzen in den Stammdaten geht die E-Rechnung
      gesichert = null;
      fbGespeicherteRechnungZeigen(altNr, "Testhof"); await warte(200);
      document.querySelector("#rechnungDruck [data-re-xml]").click(); await warte(100);
      pruef("Alte Rechnung: nachgetragene E-Mail/Telefon werden ergänzt", gesichert && gesichert.inhalt.includes("muster@example.com") && gesichert.inhalt.includes("hof@example.com"), $fb("reXmlHinweis").innerText);
      $fb("reZu").click(); await warte(300);
      gesichert = null;
      fbGespeicherteRechnungZeigen(r.nr, "Testhof"); await warte(200);
      document.querySelector("#rechnungDruck [data-re-xml]").click(); await warte(100);
      pruef("Rechnung bleibt wie erstellt (alte Adresse)", gesichert && gesichert.inhalt.includes("Musterweg 1") && !gesichert.inhalt.includes("Neue Straße 99") && /Musterweg 1/.test($fb("rechnungDruck").innerText), gesichert && gesichert.inhalt.slice(0, 50));
      $fb("reZu").click(); await warte(300);
    } finally { fbSichern = echtSichern; }
  });
  await schritt("Storno + Testphase", async () => {
    const echtConfirm = window.confirm, echtAlert = window.alert, echtSichern = fbSichern;
    let gesichert = null, gemeldet = "";
    window.confirm = () => true; window.alert = t => { gemeldet = t; };
    fbSichern = async (name, inhalt) => { gesichert = {name, inhalt: typeof inhalt === "string" ? inhalt : ""}; return "heruntergeladen"; };
    try {
      geheZu("feld-rechnung"); fbZeigeTab("rechnung"); await warte(200);
      pruef("Testphase-Hinweis sichtbar", /Testphase/.test($fb("fbTestphase").innerText));
      const offen = fbDaten.rechnungen.find(x => x.Art !== "Storno" && x.Status !== "storniert");
      const knopf = document.querySelector(`#fbReListe button[data-storno="${offen["Rechnungs-Nr."]}"]`);
      pruef("Liste: Stornieren-Knopf da", !!knopf);
      knopf.click(); await warte(1500);
      const txt = $fb("rechnungDruck").innerText;
      pruef("Stornorechnung wird gleich angezeigt", !$fb("rechnungDruck").hidden && /Stornorechnung/.test(txt) && txt.includes("Storno zu") && txt.includes(offen["Rechnungs-Nr."]) && /-\s?[\d.]+,\d\d\s?€|−/.test(txt), txt.slice(0, 300));
      pruef("TEST-Stempel in der Testphase", /TEST – nicht gültig/.test(txt));
      gesichert = null; document.querySelector("#rechnungDruck [data-re-xml]").click(); await warte(200);
      pruef("Storno-E-Rechnung: Belegart 381 + Verweis", gesichert && gesichert.inhalt.includes("<ram:TypeCode>381</ram:TypeCode>") && gesichert.inhalt.includes(`<ram:IssuerAssignedID>${offen["Rechnungs-Nr."]}</ram:IssuerAssignedID>`) && /^Stornorechnung /.test(gesichert.name), gesichert && gesichert.name);
      $fb("reZu").click(); await warte(300);
      pruef("Liste: Stornorechnung ohne Bezahlt/Storno-Knöpfe", (() => { const z = [...document.querySelectorAll("#fbReListe tr")].find(t => /Stornorechnung/.test(t.innerText)); return z && !z.querySelector("[data-storno]") && !z.querySelector("[data-bezahlt]"); })());
      // Testphase beenden mit neuer Liste
      const appIds = fbArbeiten().filter(a => /^F/.test(a.ID)).map(a => a.ID);
      {
        const X = await ladeSheetJS(), kopf = ["Datum", "Mandant", "Tätigkeit", "Kultur", "Menge", "Einheit", "Stunden", "Bemerkung", "Markierung", "ID"];
        const excel = (zeilen, mand, name = "Liste für die App.xlsx") => { const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(zeilen), "Feldarbeiten"); if (mand) X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(mand), "Mandanten"); return new File([X.write(wb, {type: "array", bookType: "xlsx"})], name); };
        const waehle = async f => { const dt = new DataTransfer(); dt.items.add(f); const i = $fb("fbNeustartDatei"); i.files = dt.files; i.dispatchEvent(new Event("change")); for (let n = 0; n < 40 && $fb("fbNeustartMeldung") && /Lese/.test($fb("fbNeustartMeldung").textContent); n++) await warte(100); await warte(100); };
        fbRenderTestphase();
        pruef("Einspielen: Excel-Dateien sind auswählbar", /\.xlsx/.test($fb("fbNeustartDatei").accept));
        await waehle(excel([["Datum", "Mandant", "Kultur", "Tätigkeit", "Menge/Hektar"], ["1.4.2026", "Muster", "", "pflügen", "3 ha"]], null, "Original.xlsx"));
        pruef("Excel ohne die App-Spalten: Meldung sagt, welche Datei richtig ist", !fbNeustartDaten && /mit „für die App“ im Namen/.test($fb("fbNeustartMeldung").textContent), $fb("fbNeustartMeldung") && $fb("fbNeustartMeldung").textContent);
        await waehle(excel([kopf, [new Date(2026, 3, 1), "Muster", "Säen", "Mais", 5, "ha", "", "", "", "L1"], ["31.02.2026", "Muster", "Säen", "", 5, "ha", "", "", "", "L2"]]));
        pruef("Excel mit falschem Datum: Zeile wird genannt, nichts übernommen", !fbNeustartDaten && /Zeile 3/.test($fb("fbNeustartMeldung").textContent));
        await waehle(new File(["kein json"], "foto.json"));
        pruef("Falsche Datei: verständliche Meldung", /Bitte eine Excel-Datei/.test($fb("fbNeustartMeldung").textContent));
        await waehle(excel([kopf, [new Date(2026, 3, 1), "Muster", "Säen", "Mais", 5.25, "ha", "", "", "grün", "L1"], ["2.4.2026", "Exceltest", "Mähen", "", "", "", "3,5", "Text", "", "L1"], ["", "", "", "", "", "", "", "", "", ""]], [["Kurzname", "Name", "Straße", "PLZ Ort"], ["Muster", "Muster GbR", "Weg 1", "12345 Ort"]]));
        const n = fbNeustartDaten, [a1, a2] = n ? n.feldarbeiten : [{}, {}];
        pruef("Excel-Liste gelesen: Datum, Zahlen, Farbe, leere Zeile weg, doppelte ID ersetzt, Mandanten ergänzt", n && n.feldarbeiten.length === 2 && a1.Datum === "2026-04-01" && a1.Menge === "5.25" && a1.Markierung === "grün" && a2.Datum === "2026-04-02" && a2.Stunden === "3.5" && a1.ID === "L1" && a2.ID !== "L1" &&
          n.mandanten.map(m => m.Kurzname).join() === "Muster,Exceltest" && n.mandanten[0]["Straße"] === "Weg 1" && !!$fb("fbNeustartLos"), JSON.stringify(n));
      }
      fbNeustartDaten = {art: "poolehof-feldbuch-startdaten", feldarbeiten: [{ID: "N26-001", Datum: "2026-04-01", Mandant: "Muster", "Tätigkeit": "Säen", Kultur: "Mais", Menge: "5", Einheit: "ha", Rechnung: "", "Prüfen": ""},
          {ID: "N26-002", Datum: "2026-04-02", Mandant: "Altname", "Tätigkeit": "Mähen", Stunden: "3", Rechnung: "", Markierung: "grün"},
          {ID: "N26-003", Datum: "2026-04-03", Mandant: "Eigen", "Tätigkeit": "Notiz", Bemerkung: "Randnotiz", Rechnung: ""}],
        mandanten: [{Kurzname: "Neukunde", Name: "Neu GmbH", "Straße": "Weg 3", "PLZ Ort": "12345 Ort"}], firmen: [{Firma: "Testhof", "Letzte Rechnungs-Nr.": ""}]};
      fbNeustartDaten.mandanten.push({Kurzname: "Altname", Name: ""});
      await fbAendern({typ: "mandant", mandant: {...fbDaten.mandanten.find(m => m.Kurzname === "Muster"), "Andere Namen": "Altname"}});
      fbRenderTestphase();
      pruef("Neustart: grüne Arbeiten – Haken ist erst mal aus", $fb("fbNeustartGruen") && !$fb("fbNeustartGruen").checked);
      {
        const box = $fb("fbTestphase"); box.style.width = "330px";
        pruef("Neustart-Dialog: am Handy läuft nichts aus dem Rand", box.scrollWidth <= box.clientWidth + 1, box.scrollWidth + " > " + box.clientWidth);
        box.style.width = "";
      }
      $fb("fbNeustartGruen").click();
      pruef("Neustart: Zusammenfassung", /2<\/b> Feldarbeiten und <b>1<\/b> Notizen/.test($fb("fbTestphase").innerHTML) && /Probe-Rechnungen werden gelöscht/.test($fb("fbTestphase").innerText));
      {
        const i = document.querySelector('[data-neustart-nr="Testhof"]'), setze = v => { i.value = v; i.dispatchEvent(new Event("input", {bubbles: true})); };
        setze("vierzehn"); $fb("fbNeustartLos").click(); await warte(200);
        pruef("Neustart: falsche Rechnungsnummer wird abgelehnt", fbTestphase() && /bitte so schreiben/.test($fb("fbNeustartMeldung").innerText));
        const d2 = fbKopie(fbDaten); fbNeustartAnwenden(d2, {daten: fbNeustartDaten, nummern: {Testhof: new Date().getFullYear() + "-014"}, zeit: "x"});
        pruef("Neustart: zählt nach der letzten vergebenen Nummer weiter", fbNaechsteNrVon(d2.firmen.find(f => f.Firma === "Testhof"), fbHeuteIso(), d2.rechnungen) === new Date().getFullYear() + "-015", JSON.stringify(d2.firmen.map(f => f["Letzte Rechnungs-Nr."])));
        setze("");
      }
      $fb("fbNeustartLos").click(); await warte(1500);
      pruef("Neustart: Probe-Rechnungen weg, offiziell", fbDaten.rechnungen.length === 0 && !!fbDaten.offiziellSeit && !fbTestphase(), gemeldet + " " + $fb("fbTestphase").innerText);
      {
        const g = fbArbeiten().find(a => a.ID === "N26-002");
        pruef("Neustart: grün = schon abgerechnet, zusammengelegter Mandant heißt wie in der App", fbIstExtern(g) && g.Mandant === "Muster" && !fbAbzurechnen(g) && !fbDaten.mandanten.some(m => m.Kurzname === "Altname"), JSON.stringify(g));
        geheZu("feld"); fbZeigeTab("liste"); $fb("fbFilterJahr").value = ""; fbListeFilter = "alle"; fbRenderListe();
        pruef("Liste: „✓ abgerechnet“ ohne Rechnungs-Link", /✓ abgerechnet/.test(document.querySelector('#fbListeBody [data-id="N26-002"]').innerText) && !document.querySelector('#fbListeBody [data-id="N26-002"] .fb-re-link'));
        fbAuswahl = new Set(["N26-002"]); fbRenderListe(); document.querySelector('#fbAuswahlLeiste [data-extern=""]').click(); await warte(900);
        pruef("Auswahl: „Wieder offen“", fbAbzurechnen(fbArbeiten().find(a => a.ID === "N26-002")) && !fbAuswahl);
        fbAuswahl = new Set(["N26-002"]); fbRenderListe(); document.querySelector('#fbAuswahlLeiste [data-extern="1"]').click(); await warte(900);
        pruef("Auswahl: „Schon abgerechnet“", fbIstExtern(fbArbeiten().find(a => a.ID === "N26-002")) && !fbOps.length);
        geheZu("feld-rechnung"); fbZeigeTab("rechnung");
      }
      pruef("Neustart: neue Liste + App-Einträge behalten", fbArbeiten().some(a => a.ID === "N26-001") && appIds.every(id => fbArbeiten().some(a => a.ID === id && !a.Rechnung)) && !fbArbeiten().some(a => a.ID === "T-002"), appIds.join(","));
      pruef("Neustart: Stammdaten bleiben + ergänzt", fbDaten.mandanten.some(m => m.Kurzname === "Muster" && m["E-Mail"]) && fbDaten.mandanten.some(m => m.Kurzname === "Neukunde"));
      pruef("Neustart: Nummern starten neu", fbNaechsteNr("Testhof", fbHeuteIso()) === new Date().getFullYear() + "-001", fbNaechsteNr("Testhof", fbHeuteIso()));
      pruef("Neustart: Hinweis verschwunden", $fb("fbTestphase").innerHTML === "");
      const echt = await fbSofort({typ: "rechnung", firma: "Testhof", mandant: "Muster", datum: fbHeuteIso(), positionen: [{id: "N26-001", datum: "2026-04-01", text: "Säen Mais", menge: 5, einheit: "ha", preis: 60, mwst: 7}]});
      pruef("Nach Testphase: echte Rechnung ohne TEST", echt.nr === new Date().getFullYear() + "-001" && !echt.test && !fbXRechnungXml(echt).includes("TESTRECHNUNG") && fbDaten.rechnungen[0].Test === false);
      // E-Rechnung herunterladen friert die Daten ein → später gleiche Datei, auch nach Adressänderung
      fbGespeicherteRechnungZeigen(echt.nr, "Testhof"); await warte(200);
      gesichert = null; document.querySelector("#rechnungDruck [data-re-xml]").click(); await warte(1500);
      const xml1 = gesichert && gesichert.inhalt; $fb("reZu").click(); await warte(300);
      pruef("E-Rechnung: Daten festgeschrieben", !!fbDaten.rechnungen.find(x => x["Rechnungs-Nr."] === echt.nr)["E-Rechnung erstellt"]);
      await fbAendern({typ: "mandant", mandant: {...fbDaten.mandanten.find(m => m.Kurzname === "Muster"), "E-Mail": "ganz-neu@example.com"}});
      fbGespeicherteRechnungZeigen(echt.nr, "Testhof"); await warte(200);
      gesichert = null; document.querySelector("#rechnungDruck [data-re-xml]").click(); await warte(300);
      pruef("E-Rechnung: nochmal herunterladen = gleiche Datei", xml1 && gesichert && gesichert.inhalt === xml1 && !xml1.includes("ganz-neu@"));
      $fb("reZu").click(); await warte(300);
      let fehler = ""; try { await fbSofort({typ: "neustart", daten: fbNeustartDaten || {feldarbeiten: [{ID: "x"}]}}); } catch(e) { fehler = e.message; }
      pruef("Neustart nur einmal möglich", /schon beendet/.test(fehler), fehler);
    } finally { window.confirm = echtConfirm; window.alert = echtAlert; fbSichern = echtSichern; }
  });
  await schritt("PDF oder E-Rechnung", async () => {
    const echtConfirm = window.confirm; window.confirm = () => true;
    try {
      await fbAendern({typ: "neu", eintrag: {ID: "ZK-1", Datum: fbHeuteIso(), Mandant: "Muster", "Tätigkeit": "Mähen", Menge: "2", Einheit: "ha", Rechnung: ""}});
      const muster = fbDaten.mandanten.find(m => m.Kurzname === "Muster");
      await fbAendern({typ: "mandant", mandant: {...muster, "E-Mail": ""}});
      geheZu("feld-rechnung"); fbZeigeTab("rechnung"); fbRe.mandant = "Muster"; fbRe.positionen = {}; fbRe.vorauswahl = new Set(["ZK-1"]);
      fbRenderRechnung(); await warte(200);
      pruef("Zwei Knöpfe: PDF und E-Rechnung", /PDF/.test($fb("fbReErstellen").innerText) && /E-Rechnung/.test($fb("fbReErstellenE").innerText));
      Object.values(fbRe.positionen).forEach(p => { p.preis = "50"; });
      const vorher = fbDaten.rechnungen.length, nrVorher = fbNaechsteNr("Testhof", fbHeuteIso());
      $fb("fbReErstellenE").click(); await warte(800);
      pruef("E-Rechnung ohne Kunden-E-Mail: nichts erstellt, Nummer nicht verbraucht, klarer Hinweis", fbDaten.rechnungen.length === vorher && fbNaechsteNr("Testhof", fbHeuteIso()) === nrVorher && /E-Mail/.test($fb("fbReMeldung").innerText) && /noch nichts erstellt/.test($fb("fbReMeldung").innerText), $fb("fbReMeldung").innerText);
      await fbAendern({typ: "mandant", mandant: {...muster, "E-Mail": "muster@example.com"}});
      $fb("fbReErstellenE").click(); await warte(1500);
      const r = fbDaten.rechnungen[fbDaten.rechnungen.length - 1];
      pruef("E-Rechnung erstellt (Art gespeichert)", fbDaten.rechnungen.length === vorher + 1 && r.Format === "e-rechnung", JSON.stringify(r && r.Format));
      const werkzeug = document.querySelector("#rechnungDruck .re-werkzeug");
      pruef("E-Rechnung: XML-Knopf vorne + Hinweis", werkzeug && werkzeug.firstElementChild.hasAttribute("data-re-xml") && /eigentliche Rechnung/.test($fb("rechnungDruck").innerText));
      $fb("reZu").click(); await warte(300);
      pruef("Liste zeigt „E-Rechnung“", /E-Rechnung/.test([...document.querySelectorAll("#fbReListe tr")].find(t => t.innerText.includes(r["Rechnungs-Nr."])).innerText));
    } finally { window.confirm = echtConfirm; }
  });
  await schritt("Anleitungen", async () => {
    // ohne Anmeldung: nur Hinweis, keine Inhalte
    const zugang = hsZugang; hsZugang = null; anlDaten = null;
    geheZu("anleitungen"); await warte(800);
    pruef("Anleitungen privat: ohne Anmeldung nur Hinweis", /nur für Mitarbeiter/.test(document.getElementById("anlInhalt").innerText) && !document.querySelector("#anlInhalt .anl-karte"));
    hsZugang = zugang; anlDaten = null; geheZu("start"); await warte(100);
    geheZu("anleitungen"); await warte(1500);
    pruef("Anleitungen: Übersicht mit Bereich Gülle", !document.getElementById("viewAnleitungen").hidden && /Gülle/.test(document.getElementById("anlInhalt").innerText));
    geheZu("anleitungen-guelle"); await warte(600);
    pruef("Gülle: 12 Anleitungen in 2 Unterordnern + Übersichtstabelle, kein „Wo ist“ mehr", document.querySelectorAll("#anlInhalt .anl-liste .anl-karte").length === 12 && document.querySelectorAll("#anlInhalt .anl-gruppe").length === 2 && document.querySelectorAll(".anl-matrix tbody tr").length === 8 && !!document.querySelector(".anl-matrix") && document.querySelectorAll(".anl-teil").length === 0);
    pruef("Übersichtstabelle: Legende mit grünem Punkt", (() => { const b = document.querySelector(".anl-legende b.auf"); return !!b && getComputedStyle(b).color === "rgb(46, 125, 79)"; })());
    geheZu("anleitung-guelle-fahren-nachgaerer"); await warte(600);
    pruef("Anleitung: Warnung + 8 Schritte (10 + 12 auf einem Foto = ein Schritt)", /Schieber 15 muss ZU/.test(document.getElementById("anlInhalt").innerText) && document.querySelectorAll(".anl-schritt").length === 8 && /Schieber 10\s\+\s12/.test(document.getElementById("anlInhalt").innerText));
    document.querySelectorAll(".anl-schritt")[0].click(); await warte(100);
    pruef("Abhaken zählt mit", /1 von 8/.test(document.getElementById("anlInhalt").innerText) && document.querySelectorAll(".anl-schritt.erledigt").length === 1);
    document.querySelector(".anl-schritt img[data-bild]").click(); await warte(200);
    pruef("Foto groß", document.getElementById("anlBild").open);
    document.querySelector(".anl-bild-zu").click(); await warte(100);
    document.getElementById("anlReset").click(); await warte(100);
    pruef("Von vorn", /0 von 8/.test(document.getElementById("anlInhalt").innerText));
    geheZu("anleitung-biogas-motor-vorwaermen"); await warte(400);
    pruef("Video-Anleitung: Knopf, keine Abhak-Leiste", !!document.querySelector("#anlInhalt a.anl-video[href^='https://1drv.ms/']") && !document.querySelector(".anl-fortschritt") && !document.getElementById("anlReset"));
    geheZu("anleitung-checkliste-morgens"); await warte(400);
    pruef("Checkliste: 10 Punkte ohne Marke, Galerie, Link auf Kanal spülen", document.querySelectorAll(".anl-schritt").length === 10 && !document.querySelector(".anl-schritt .anl-marke") && !!document.querySelector(".anl-galerie img") && !!document.querySelector('.anl-schrittlink[href="#anleitung-guelle-kanal"]'));
    document.querySelector(".anl-schrittlink").click(); await warte(400);
    pruef("Link-Klick öffnet andere Anleitung (ohne abzuhaken)", location.hash === "#anleitung-guelle-kanal");
    geheZu("anleitungen-milchvieh"); await warte(400);
    pruef("Kühe & Robi: Unterordner, keine Schiebertabelle", document.querySelectorAll("#anlInhalt .anl-gruppe").length === 5 && !document.querySelector(".anl-matrix"));
    geheZu("anleitungen"); await warte(300);
    pruef("Übersicht: 5 Bereiche", document.querySelectorAll("#anlInhalt .anl-bereiche .anl-karte").length === 5);
    const su = document.getElementById("anlSuche"); su.value = "Schieber 15"; su.dispatchEvent(new Event("input")); await warte(300);
    pruef("Suche „Schieber 15“: Foto + nur passende Anleitungen", /Wo ist Schieber 15/.test(document.getElementById("anlInhalt").innerText) && document.querySelectorAll("#anlInhalt .anl-liste .anl-karte").length === 5, document.querySelectorAll("#anlInhalt .anl-liste .anl-karte").length);
    su.value = ""; su.dispatchEvent(new Event("input")); await warte(200);
    const fehlend = []; const d = await anlLaden();
    await Promise.all([...new Set(d.anleitungen.flatMap(a => a.schritte.map(s => s.bild).concat((a.bilder || []).map(b => b.bild))).concat(Object.values(d.teile).map(t => t.bild)).filter(Boolean))].map(async b => { try { await anlBildUrl(b); } catch(e) { fehlend.push(b); } }));
    const fotoDa = document.querySelector("#anlInhalt img[data-anlbild]");
    geheZu("anleitung-guelle-kanal"); await warte(1200);
    const img = document.querySelector("#anlInhalt img[data-anlbild]");
    pruef("Fotos kommen aus dem privaten Fach (nicht öffentlich)", img && /^blob:/.test(img.src), img && img.src.slice(0, 30));
    pruef("Kopie für unterwegs gespeichert", !!localStorage.getItem("poolehof-anleitungen-v2"));
    const teileFehlen = d.anleitungen.flatMap(a => a.schritte.filter(s => s.teil && !d.teile[s.teil]).map(s => a.id + ":" + s.teil));
    pruef("Anleitungen: alle Fotos da, alle Teile bekannt", !fehlend.length && !teileFehlen.length, fehlend.concat(teileFehlen).join(", "));
    const ids = new Set(d.anleitungen.map(a => a.id)), bereiche = new Set(d.bereiche.map(b => b.id));
    const kaputt = d.anleitungen.flatMap(a => a.schritte.filter(s => s.link && !ids.has(s.link)).map(s => a.id + "→" + s.link)).concat(d.anleitungen.filter(a => !bereiche.has(a.bereich)).map(a => a.id + ": Bereich?"));
    pruef("Anleitungen: Links und Bereiche gültig, IDs eindeutig", !kaputt.length && ids.size === d.anleitungen.length, kaputt.join(", "));
  });
  await schritt("Anleitungen bearbeiten", async () => {
    const M = "http://127.0.0.1:8781/";
    const stand = async () => (await (await fetch(M + "?anlstand=1")).json());
    const echtConfirm = window.confirm; window.confirm = () => true;
    try {
      anlDaten = null; geheZu("anleitung-guelle-kanal"); await warte(1500);
      const knopf = document.getElementById("anlBearb");
      pruef("Angemeldet: Knopf „bearbeiten“", !!knopf);
      knopf.click();
      for (let i = 0; i < 40 && !document.querySelector('#anlInhalt [data-f="titel"]'); i++) await warte(100);   // Bearbeiten-Ansicht abwarten
      const titel = document.querySelector('#anlInhalt [data-f="titel"]');
      titel.value = "Gülle von unten in Kanal (geändert)"; titel.dispatchEvent(new Event("input"));
      document.getElementById("anlEdSchritt").click(); await warte(100);
      const texte = document.querySelectorAll('#anlInhalt [data-s="text"]'); texte[texte.length - 1].value = "Testschritt vom Mitarbeiter"; texte[texte.length - 1].dispatchEvent(new Event("input"));
      // Foto für den neuen Schritt (wie Handykamera)
      const c = document.createElement("canvas"); c.width = 800; c.height = 600; const g = c.getContext("2d"); g.fillStyle = "#3a7"; g.fillRect(0, 0, 800, 600);
      const blob = await new Promise(r => c.toBlob(r, "image/png"));
      const dt = new DataTransfer(); dt.items.add(new File([blob], "foto.png", {type: "image/png"}));
      const fi = document.querySelectorAll('#anlInhalt [data-s="foto"]'); fi[fi.length - 1].files = dt.files; fi[fi.length - 1].dispatchEvent(new Event("change"));
      for (let i = 0; i < 20 && !document.querySelectorAll(".anl-ed-schritt")[document.querySelectorAll(".anl-ed-schritt").length - 1].querySelector("img"); i++) await warte(100);
      // Funkloch beim ersten Foto-Versuch: App versucht es von selbst nochmal
      const echtFetch = window.fetch; let fotoVersuche = 0;
      window.fetch = (u, o) => { if (/\/contents\/bilder\//.test(String(u)) && o && o.method === "PUT" && ++fotoVersuche === 1) return Promise.reject(new TypeError("Load failed")); return echtFetch(u, o); };
      document.getElementById("anlEdSpeichern").click();
      for (let i = 0; i < 60 && !/geändert/.test(document.getElementById("anlInhalt").querySelector(".anl-titel").innerText); i++) await warte(200);
      window.fetch = echtFetch;
      pruef("Foto-Upload: Abbruch beim ersten Versuch → zweiter Versuch klappt", fotoVersuche === 2, String(fotoVersuche));
      let st = await stand(); let a = st.daten.anleitungen.find(x => x.id === "guelle-kanal");
      const neu = a && a.schritte[a.schritte.length - 1];
      pruef("Bearbeiten: Titel + Schritt + Foto gespeichert", a && /geändert/.test(a.titel) && neu.text === "Testschritt vom Mitarbeiter" && /^guelle\/guelle-kanal-.+\.jpg$/.test(neu.bild) && st.dateien.includes("bilder/" + neu.bild), JSON.stringify(neu));
      pruef("Bearbeiten: Anzeige aktualisiert", /Testschritt vom Mitarbeiter/.test(document.getElementById("anlInhalt").innerText));
      // neue Anleitung im Bereich
      geheZu("anleitungen-guelle"); await warte(500);
      document.getElementById("anlNeu").click(); await warte(200);
      const t2 = document.querySelector('#anlInhalt [data-f="titel"]'); t2.value = "Testanleitung Pumpe"; t2.dispatchEvent(new Event("input"));
      const s1 = document.querySelector('#anlInhalt [data-s="text"]'); s1.value = "Schalter umlegen"; s1.dispatchEvent(new Event("input"));
      const gr = document.querySelector('#anlInhalt [data-f="gruppe"]'); gr.value = "Neuer Testordner"; gr.dispatchEvent(new Event("input"));
      document.getElementById("anlEdSpeichern").click();
      for (let i = 0; i < 40 && location.hash !== "#anleitung-testanleitung-pumpe"; i++) await warte(200);
      st = await stand();
      pruef("Neue Anleitung in neuem Unterordner", st.daten.anleitungen.some(x => x.id === "testanleitung-pumpe" && x.gruppe === "Neuer Testordner" && x.schritte[0].text === "Schalter umlegen"), location.hash);
      // löschen
      document.getElementById("anlBearb").click(); await warte(200);
      document.getElementById("anlEdLoeschen").click();
      for (let i = 0; i < 40 && location.hash !== "#anleitungen-guelle"; i++) await warte(200);
      st = await stand();
      pruef("Anleitung löschen", !st.daten.anleitungen.some(x => x.id === "testanleitung-pumpe"));
      // neuer Bereich
      geheZu("anleitungen"); await warte(500);
      document.getElementById("anlNeuBereich").click(); await warte(200);
      document.getElementById("anlBeTitel").value = "Werkstatt";
      document.getElementById("anlBeSpeichern").click();
      for (let i = 0; i < 40 && location.hash !== "#anleitungen-werkstatt"; i++) await warte(200);
      st = await stand();
      pruef("Neuer Bereich", st.daten.bereiche.some(b => b.id === "werkstatt"), location.hash);
      // Schlüssel ohne Zugriff aufs Anleitungen-Fach: klare Meldung
      await fetch(M + "?anlverboten=1");
      document.getElementById("anlNeu").click(); await warte(200);
      const t3 = document.querySelector('#anlInhalt [data-f="titel"]'); t3.value = "geht nicht"; t3.dispatchEvent(new Event("input"));
      document.getElementById("anlEdSpeichern").click(); await warte(1500);
      pruef("Ohne Berechtigung: verständliche Meldung", /poolehof-anleitungen/.test(document.getElementById("anlEdMeldung").innerText), document.getElementById("anlEdMeldung").innerText);
      await fetch(M + "?anlverboten=0");
      document.getElementById("anlEdAbbruch").click();
    } finally { window.confirm = echtConfirm; }
  });
  await schritt("Freie Rechnung", async () => {
    const echtConfirm = window.confirm; window.confirm = () => true;
    try {
      await fbAendern({typ: "standardpreise", liste: [...(fbDaten.standardpreise || []), {"Tätigkeit": "Zuchtkalb", Einheit: "Stk", "Preis (€)": 350, "MwSt (%)": 7}]});
      geheZu("feld-rechnung"); fbZeigeTab("rechnung"); await warte(200);
      document.querySelector('[data-remodus="frei"]').click(); await warte(200);
      pruef("Umschalter: freie Rechnung sichtbar", !$fb("fbReFrei").hidden && $fb("fbReFeld").hidden);
      const k = $fb("fbFrKunde"); k.value = "Muster"; k.dispatchEvent(new Event("change")); await warte(200);
      pruef("Kunde mit Adresse", /Rechnung an:/.test($fb("fbFrAdresse").innerText), $fb("fbFrAdresse").innerText);
      const t0 = $fb("fbFrPositionen").querySelector('tr[data-i="0"] [data-k="text"]'); t0.value = "Zuchtkalb"; t0.dispatchEvent(new Event("input"));
      const r0 = $fb("fbFrPositionen").querySelector('tr[data-i="0"]');
      pruef("Artikel übernimmt Einheit, Preis, MwSt", r0.querySelector('[data-k="preis"]').value === "350" && r0.querySelector('[data-k="einheit"]').value === "Stk" && r0.querySelector('[data-k="mwst"]').value === "7", [r0.querySelector('[data-k="preis"]').value, r0.querySelector('[data-k="einheit"]').value, r0.querySelector('[data-k="mwst"]').value].join("/"));
      $fb("fbFrNeu").click(); await warte(100);
      const r1 = $fb("fbFrPositionen").querySelector('tr[data-i="1"]');
      [["text", "Viehtransport"], ["preis", "80"], ["mwst", "19"]].forEach(([kk, v]) => { const inp = r1.querySelector(`[data-k="${kk}"]`); inp.value = v; inp.dispatchEvent(new Event("input")); });
      pruef("Summe mit 7 % + 19 %", /Gesamt: 469,70/.test($fb("fbFrSumme").innerText), $fb("fbFrSumme").innerText);
      const vorher = fbDaten.rechnungen.length, arbeiten = JSON.stringify(fbArbeiten());
      $fb("fbFrErstellenE").click();
      for (let i = 0; i < 40 && fbDaten.rechnungen.length === vorher; i++) await warte(200);
      const r = fbDaten.rechnungen[fbDaten.rechnungen.length - 1];
      pruef("Freie E-Rechnung erstellt", r && r.Quelle === "frei" && r.Format === "e-rechnung" && r.Positionen.length === 2 && r.Positionen.every(p => p.frei) && Math.abs(r.Brutto - 469.7) < 0.001, JSON.stringify(r && {q: r.Quelle, b: r.Brutto, n: r.Positionen.length}));
      pruef("Feldbuch bleibt unverändert", JSON.stringify(fbArbeiten()) === arbeiten);
      pruef("Rechnungsansicht offen, Formular geleert", !$fb("rechnungDruck").hidden && fbFrei.positionen.length === 1 && !fbFrei.positionen[0].text);
      const xml = fbXRechnungXml(fbBelegAusSpeicher(r));
      pruef("E-Rechnung: Zuchtkalb Stk (H87), 7 % und 19 %", xml.includes("Zuchtkalb") && xml.includes('unitCode="H87"') && xml.includes("<ram:RateApplicablePercent>7</ram:RateApplicablePercent>") && xml.includes("<ram:RateApplicablePercent>19</ram:RateApplicablePercent>"));
      $fb("reZu").click(); await warte(200);
      pruef("Liste: Kennzeichen „frei“", [...document.querySelectorAll("#fbReListe tr")].some(t => t.innerText.includes(r["Rechnungs-Nr."]) && /frei/.test(t.innerText)));
      const st = await fbSofort({typ: "storno", nr: r["Rechnungs-Nr."], firma: r.Firma, datum: fbHeuteIso()});
      pruef("Freie Rechnung stornierbar", !!st.nr && fbDaten.rechnungen.find(x => x["Rechnungs-Nr."] === r["Rechnungs-Nr."] && x.Firma === r.Firma).Status === "storniert");
      $fb("reZu") && !$fb("rechnungDruck").hidden && $fb("reZu").click();
      // Kunde ohne Adresse: klarer Hinweis, nichts erstellt
      await fbAendern({typ: "mandant", mandant: {Kurzname: "Viehhandel Test", Name: "", "Straße": "", "PLZ Ort": ""}});
      fbReModusSetzen("frei"); k.value = "Viehhandel Test"; k.dispatchEvent(new Event("change")); await warte(200);
      const t2 = $fb("fbFrPositionen").querySelector('tr[data-i="0"] [data-k="text"]'); t2.value = "Zuchtkalb"; t2.dispatchEvent(new Event("input"));
      const n2 = fbDaten.rechnungen.length;
      $fb("fbFrErstellen").click(); await warte(500);
      pruef("Kunde ohne Adresse: Hinweis, nichts erstellt", fbDaten.rechnungen.length === n2 && /Adresse des Kunden/.test($fb("fbReMeldung").innerText) && /fehlt noch/.test($fb("fbFrAdresse").innerText), $fb("fbReMeldung").innerText);
      document.querySelector('[data-remodus="feld"]').click(); await warte(100);
      pruef("Zurück zu „Aus Feldarbeiten“", !$fb("fbReFeld").hidden && $fb("fbReFrei").hidden);
    } finally { window.confirm = echtConfirm; }
  });
  await schritt("Rundgang-Funde 23.12.", async () => {
    let fehler = ""; try { await fbAendern({typ: "mandant", mandant: {Kurzname: "  ", Name: "Ohne Kurzname"}}); } catch(e) { fehler = e.message; }
    pruef("Mandant ohne Kurzname wird nicht gespeichert", !fbDaten.mandanten.some(m => !String(m.Kurzname || "").trim()), fehler);
    pruef("Kein „Hof-Passwort“ mehr in Feldbuch-Kopf, Stammdaten, Kuhliste-Hinweis", [...document.querySelectorAll("p.sub, .bs-privacy, #fbStamm h3, #fbStamm .bs-help")].length > 3 && ![...document.querySelectorAll("p.sub, .bs-privacy, #fbStamm h3, #fbStamm .bs-help")].some(e => /Hof-Passwort/.test(e.textContent)));
    geheZu("feld-rechnung"); fbZeigeTab("rechnung"); fbReModusSetzen("feld"); await warte(200);
    const tab = document.querySelector("#fbReListe .fb-re-tab"), box = tab && tab.closest(".table-scroll");
    const abgeschnitten = tab ? [...tab.querySelectorAll(".fb-re-knoepfe .btn")].filter(b => b.getBoundingClientRect().right > box.getBoundingClientRect().right + 1).length : -1;
    pruef("PC: Knöpfe in „Bisherige Rechnungen“ nicht abgeschnitten", abgeschnitten === 0, abgeschnitten);
  });
  await schritt("Ab 2027: PDF über 250 € → Hinweis E-Rechnungspflicht", async () => {
    const echtConfirm = window.confirm, fragen = [];
    try {
      geheZu("feld-rechnung"); fbZeigeTab("rechnung"); fbReModusSetzen("frei"); await warte(150);
      const art = $fb("fbFrArt"); art.value = "rechnung"; art.dispatchEvent(new Event("change")); await warte(100);
      pruef("Auswahl ohne Klammer-Texte", [...art.options].map(o => o.textContent).join("|") === "Rechnung|Gutschrift|Rechnungskorrektur" && [...$fb("fbReArt").options].map(o => o.textContent).join("|") === "Rechnung|Gutschrift");
      const k = $fb("fbFrKunde"); k.value = "Nagel"; k.dispatchEvent(new Event("change")); await warte(150);
      const r0 = $fb("fbFrPositionen").querySelector('tr[data-i="0"]');
      [["text", "Zuchtkalb"], ["menge", "1"], ["preis", "400"], ["mwst", "19"]].forEach(([kk, v]) => { const inp = r0.querySelector(`[data-k="${kk}"]`); inp.value = v; inp.dispatchEvent(new Event("input")); });
      const n0 = fbDaten.rechnungen.length;
      window.confirm = m => { fragen.push(m); return false; };
      $fb("fbFrDatum").value = "2027-01-10"; $fb("fbFrDatum").dispatchEvent(new Event("change"));
      $fb("fbFrErstellen").click(); await warte(300);
      pruef("2027, 476 € als PDF: Hinweis E-Rechnung, nichts erstellt", /Ab 2027 Pflicht/.test(fragen[0] || "") && /E-Rechnung/.test(fragen[0] || "") && fbDaten.rechnungen.length === n0, fragen[0]);
      fragen.length = 0;
      $fb("fbFrDatum").value = "2026-12-20"; $fb("fbFrDatum").dispatchEvent(new Event("change"));
      $fb("fbFrErstellen").click(); await warte(300);
      pruef("2026: kein Pflicht-Hinweis", fragen.length && !/Ab 2027/.test(fragen.join()), fragen.join(" / "));
      fragen.length = 0;
      const pr = r0.querySelector('[data-k="preis"]'); pr.value = "100"; pr.dispatchEvent(new Event("input"));
      $fb("fbFrDatum").value = "2027-01-10"; $fb("fbFrDatum").dispatchEvent(new Event("change"));
      $fb("fbFrErstellen").click(); await warte(300);
      pruef("2027, bis 250 €: kein Pflicht-Hinweis (Kleinbetrag)", fragen.length && !/Ab 2027/.test(fragen.join()), fragen.join(" / "));
    } finally { window.confirm = echtConfirm; $fb("fbFrDatum").value = fbHeuteIso(); fbFrei.positionen = []; fbRenderFrei(); }
  });
  await schritt("Auswertung: neue Kacheln und „Wer hat's gemacht“", async () => {
    await fbAendern({typ: "neu", eintrag: {ID: "AW-1", Datum: fbHeuteIso(), Mandant: "Eigen", "Tätigkeit": "Grubbern", Menge: "7", Einheit: "ha", Stunden: "3", "Erfasst von": "Max Mustermann", "Erfasst von ID": "test-max"}});
    await fbAendern({typ: "neu", eintrag: {ID: "AW-2", Datum: fbHeuteIso(), Mandant: "Eigen", "Tätigkeit": "Pressen", Menge: "40", Einheit: "Ballen", "Erfasst von": "Moritz Muster", "Erfasst von ID": "test-moritz"}});
    geheZu("feld"); fbZeigeTab("auswertung"); $fb("fbAwJahr").value = String(new Date().getFullYear()); $fb("fbAwWer").value = "alle"; $fb("fbAwPerson").value = "alle"; fbRenderAuswertung();
    const t = $fb("fbAwInhalt").innerText;
    pruef("Kacheln: Fläche bearbeitet, Gülle, gespritzt, Ballen, Stunden – nicht mehr „Mais gesät“", /Fläche bearbeitet/.test(t) && /Gülle gefahren/.test(t) && /gespritzt/.test(t) && /Ballen gepresst/.test(t) && /Stunden/.test(t) && !/Mais gesät|Getreide u\. a\. gesät/.test(t), t.slice(0, 300));
    const opts = [...$fb("fbAwPerson").options].map(o => o.textContent);
    pruef("„Wer hat's gemacht“: alle + Namen", opts[0] === "alle" && opts.includes("Max Mustermann") && opts.includes("Moritz Muster"), opts.join("|"));
    $fb("fbAwPerson").value = "n:Max Mustermann"; $fb("fbAwPerson").dispatchEvent(new Event("input"));
    const kach = [...$fb("fbAwInhalt").querySelectorAll(".fb-kachel")].map(k => k.innerText.replace(/\s+/g, " "));
    pruef("Nur Max: 7 ha Fläche, 0 Ballen, 3 Std.", kach.some(k => /^7 ha Fläche/.test(k)) && kach.some(k => /^0 Ballen/.test(k)) && kach.some(k => /^3 Std\./.test(k)), kach.join(" / "));
    $fb("fbAwPerson").value = "alle"; fbRenderAuswertung();
    await fbAendern({typ: "loeschen", id: "AW-1"}); await fbAendern({typ: "loeschen", id: "AW-2"});
  });
  await schritt("Verkauf einsprechen, Bemerkung auf die Rechnung, Mikrofon-Hilfe", async () => {
    const F = [
      ["Tier mit Ohrmarke 122345678 an Nagel verkauft", {"Tätigkeit": "Tierverkauf", Mandant: "Nagel", Menge: "1", Einheit: "Stück", Bemerkung: "Tier mit Ohrmarke 122345678"}],
      ["gestern an den Klaus Nagel eine Kuh mit Ohrmarke DE 08 123 45678 für 1200 Euro verkauft", {"Tätigkeit": "Tierverkauf", Mandant: "Nagel", Menge: "1", Bemerkung: "Eine Kuh mit Ohrmarke DE 08 123 45678 für 1200 Euro"}],
      ["heute 20 Strohballen an Nagel verkauft", {"Tätigkeit": "Verkauf", Mandant: "Nagel", Menge: "20", Einheit: "Ballen", Bemerkung: "20 Strohballen"}],
      ["wir haben am Montag zwei Kälber an Nagel verkauft", {"Tätigkeit": "Tierverkauf", Mandant: "Nagel", Menge: "2", Einheit: "Stück", Bemerkung: "Zwei Kälber"}],
      ["alten Schwader an Nagel verkauft", {"Tätigkeit": "Maschinenverkauf", Mandant: "Nagel", Menge: "1", Einheit: "Stück", Bemerkung: "Alten Schwader"}],
      ["an Müller 15 Tonnen Weizen verkauft", {"Tätigkeit": "Verkauf", Mandant: "Müller", Menge: "15", Einheit: "t", Bemerkung: "15 Tonnen Weizen"}],
      ["Pflug an den Hans Müller verkauft", {"Tätigkeit": "Maschinenverkauf", Mandant: "Hans Müller", Bemerkung: "Pflug"}],
      ["5 Rundballen Heu verkauft an Nagel für 40 Euro pro Ballen", {"Tätigkeit": "Verkauf", Mandant: "Nagel", Menge: "5", Einheit: "Ballen", Bemerkung: "5 Rundballen Heu für 40 Euro pro Ballen"}],
      ["Verkauf Zuchtbulle Ohrmarke 0812345678 am 3. Dezember an Ebersteinhof", {"Tätigkeit": "Tierverkauf", Mandant: "Nagel", Bemerkung: "Zuchtbulle Ohrmarke 0812345678"}],
    ];
    F.forEach(([text, soll]) => {
      const f = fbVerstehen(text).felder, falsch = Object.entries(soll).filter(([k, v]) => String(f[k] || "") !== v);
      pruef("Verkauf: " + text, !falsch.length && !f.Kultur && !f["Mittel / Dünger"] && !f["Ort / Schlag"], JSON.stringify(f));
    });
    pruef("Feldarbeit bleibt Feldarbeit, ohne Bemerkung", (() => { const f = fbVerstehen("heute 20 Strohballen gepresst bei Nagel").felder; return f["Tätigkeit"] === "Pressen" && f.Menge === "20" && f.Einheit === "Ballen" && !f.Bemerkung; })());
    pruef("Datum beim Verkauf", fbVerstehen("gestern Kuh an Nagel verkauft").felder.Datum === fbIsoVon(new Date(Date.now() - 86400000)));
    geheZu("feld"); fbZeigeTab("eintragen"); fbFormularLeeren();
    const f = $fb("fbForm").elements;
    pruef("Bemerkung: Beispiel „z. B. Spritverbrauch“, Feld selbst leer", f.Bemerkung.placeholder === "z. B. Spritverbrauch" && f.Bemerkung.value === "");
    $fb("fbText").value = "Kuh mit Ohrmarke 555 verkauft"; fbTextAuswerten();
    pruef("Ohne Käufer: Vorschau fragt „An wen verkauft?“", /An wen verkauft/.test($fb("fbErkannt").innerText), $fb("fbErkannt").innerText);
    $fb("fbText").value = "heute 3 Hektar gemulcht"; fbTextAuswerten();
    pruef("Danach Feldarbeit: alte Verkaufs-Bemerkung ist weg", f.Bemerkung.value === "" && f["Tätigkeit"].value === "Mulchen");
    f.Bemerkung.value = "40 l Diesel"; $fb("fbText").value = "heute 4 Hektar gemulcht"; fbTextAuswerten();
    pruef("Selbst getippte Bemerkung bleibt beim Sprechen stehen", f.Bemerkung.value === "40 l Diesel" && f.Menge.value === "4");
    fbFormularLeeren();
    // ganzer Weg: sprechen → speichern → Rechnung
    const vor = new Set(fbArbeiten().map(a => a.ID)), preiseVor = JSON.stringify(fbDaten.preise || []);
    $fb("fbText").value = "Tier mit Ohrmarke 122345678 an Nagel verkauft"; fbTextAuswerten(); $fb("fbForm").requestSubmit(); await warte(500);
    const v = fbArbeiten().find(a => !vor.has(a.ID));
    pruef("Verkauf gespeichert mit Bemerkung", v && v["Tätigkeit"] === "Tierverkauf" && v.Mandant === "Nagel" && v.Bemerkung === "Tier mit Ohrmarke 122345678", JSON.stringify(v));
    await fbAendern({typ: "neu", eintrag: {ID: "VK-FELD", Datum: fbHeuteIso(), Mandant: "Nagel", "Tätigkeit": "Mulchen", Menge: "3", Einheit: "ha", Bemerkung: "30 l Diesel", ...fbErfasser()}});
    fbAuswahlMerken = null; fbRe.vorauswahl = null; fbRe.positionen = {}; fbRe.mandant = "Nagel"; fbReModusSetzen("feld"); fbZeigeTab("rechnung"); fbRe.art = "rechnung"; $fb("fbReArt").value = "rechnung"; fbRenderRechnung();
    const tr = () => $fb("fbRePositionen").querySelector(`tr[data-id="${v.ID}"]`), txt = () => tr().querySelector('[data-k="text"]').value;
    pruef("Rechnung: Bemerkung steht standardmäßig NICHT im Text, MwSt Tier 7 %, Preis leer", txt() === "Tierverkauf" && tr().querySelector('[data-k="mwst"]').value === "7" && tr().querySelector('[data-k="preis"]').value === "" && tr().querySelector("[data-bem]").getAttribute("aria-pressed") === "false", txt());
    tr().querySelector("[data-bem]").click();
    pruef("Antippen: Ohrmarke steht in der Rechnung", txt() === "Tierverkauf: Tier mit Ohrmarke 122345678" && fbReAuswahl().find(p => p.id === v.ID).text.includes("122345678"), txt());
    pruef("… nur bei dieser Zeile, der Diesel nicht", !$fb("fbRePositionen").querySelector('tr[data-id="VK-FELD"] [data-k="text"]').value.includes("Diesel"));
    tr().querySelector("[data-bem]").click();
    pruef("Nochmal antippen: wieder weg", txt() === "Tierverkauf");
    $fb("fbBemAlle").click();
    pruef("„Alle Bemerkungen übernehmen“", txt().includes("122345678") && $fb("fbRePositionen").querySelector('tr[data-id="VK-FELD"] [data-k="text"]').value.includes(" – 30 l Diesel"));
    $fb("fbBemAlle").click();
    pruef("MwSt-Vorschlag: Stroh 7 %, Maschine 19 %", fbVerkaufMwst({"Tätigkeit": "Verkauf", Einheit: "Ballen", Bemerkung: "20 Strohballen"}) === 7 && fbVerkaufMwst({"Tätigkeit": "Maschinenverkauf", Bemerkung: "Schwader"}) === 19 && fbVerkaufMwst({"Tätigkeit": "Verkauf", Bemerkung: "Reifen"}) === 19);
    pruef("MwSt-Vorschlag: Pferd 19 %, Stammholz 19 %, Brennholz 7 %", fbVerkaufMwst({"Tätigkeit": "Tierverkauf", Bemerkung: "Ein Pferd"}) === 19 && fbVerkaufMwst({"Tätigkeit": "Verkauf", Bemerkung: "10 Festmeter Stammholz"}) === 19 && fbVerkaufMwst({"Tätigkeit": "Verkauf", Bemerkung: "5 Ster Brennholz"}) === 7);
    pruef("„Wie zuletzt“ schlägt keine Verkäufe vor", !fbZuletztVorlagen().some(a => fbIstVerkauf(a["Tätigkeit"])));
    F.forEach(([text]) => { const h = fbHoerfehler(text); pruef("Hörfehler-Korrektur lässt Verkauf in Ruhe: " + text, h.text === text && !h.geraten.length, h.text); });
    pruef("Feldarbeit mit ähnlichen Wörtern ist kein Verkauf", ["heute 5 Hektar Maisstroh gemulcht", "Kuhweide gemäht 3 Hektar", "Stroh gepresst 40 Ballen bei Nagel"].every(t => !fbIstVerkauf(fbVerstehen(t).felder["Tätigkeit"])));
    // wirklich abrechnen: Ohrmarke steht auf dem Blatt und in der E-Rechnungs-Datei
    tr().querySelector("[data-bem]").click();
    const an = tr().querySelector('input[type="checkbox"]'), feld = $fb("fbRePositionen").querySelector('tr[data-id="VK-FELD"] input[type="checkbox"]');
    const pr = tr().querySelector('[data-k="preis"]'); pr.value = "1200"; pr.dispatchEvent(new Event("input"));
    feld.checked = false; feld.dispatchEvent(new Event("input")); feld.dispatchEvent(new Event("change"));
    const reVor = fbDaten.rechnungen.length; await fbRechnungErstellen("pdf"); await warte(400);
    const re = fbDaten.rechnungen[fbDaten.rechnungen.length - 1];
    pruef("Rechnung über den Verkauf: 1 Position, 1.284 € brutto, Ohrmarke auf dem Blatt und in der E-Rechnung", fbDaten.rechnungen.length === reVor + 1 && re.Positionen.length === 1 && Math.abs(re.Brutto - 1284) < 0.001
      && $fb("rechnungDruck").innerText.includes("Ohrmarke 122345678") && fbXRechnungXml(fbBelegAusSpeicher(re)).includes("Tierverkauf: Tier mit Ohrmarke 122345678"), JSON.stringify(re));
    pruef("Verkauf ist danach abgerechnet", fbArbeiten().find(a => a.ID === v.ID).Rechnung === re["Rechnungs-Nr."]);
    $fb("reZu").click(); await warte(200);
    await fbSofort({typ: "storno", nr: re["Rechnungs-Nr."], firma: re.Firma, datum: fbHeuteIso()});
    if (!$fb("rechnungDruck").hidden) $fb("reZu").click();
    pruef("Verkaufspreis wird nicht als Vorschlag gemerkt", fbPreisVorschlag("Tierverkauf", "Stück", "Nagel") === null && JSON.stringify(fbDaten.preise || []) === preiseVor);
    fbRe.positionen = {};
    await fbAendern({typ: "loeschen", id: v.ID}); await fbAendern({typ: "loeschen", id: "VK-FELD"});
    // Mikrofon gesperrt
    pruef("Gerät erkannt: iPhone-App, Safari, Android, PC", fbMikroGeraet("iPhone", true, 5) === "ios-app" && fbMikroGeraet("iPhone", false, 5) === "ios-safari" && fbMikroGeraet("Linux; Android 15", true, 5) === "android-app" && fbMikroGeraet("Linux; Android 15", false, 5) === "android" && fbMikroGeraet("Windows NT", false, 0) === "pc");
    ["ios-app", "ios-safari", "android-app", "android", "pc"].forEach(g => pruef("Mikrofon-Hilfe " + g, /Mikrofon/.test(fbMikroHilfe(g)) && /<li>/.test(fbMikroHilfe(g)) && /data-mikro-neu/.test(fbMikroHilfe(g))));
    pruef("iPhone: Spracherkennung gesperrt → Schalter in den Einstellungen (nicht „neu laden“)", ["ios-app", "ios-safari"].every(g => { const h = fbMikroHilfe(g, "service-not-allowed"); return /Spracherkennung<\/b> \(etwas nach unten/.test(h) && !/data-mikro-neu/.test(h); }) && /data-mikro-neu/.test(fbMikroHilfe("android", "service-not-allowed")));
    {
      // nachgebaute Spracherkennung: Ablauf mit Erlaubnis-Frage
      const echt = FbSprache, hin = () => $fb("fbSprachHinweis").innerText; let e = null;
      FbSprache = class { constructor(){ e = this; } start(){} abort(){} stop(){} };
      fbZeigeTab("eintragen"); fbMikroKlick();
      pruef("Vor der Erlaubnis: Hinweis „Erlauben antippen“", /Erlauben/.test(hin()) && !!fbErkenner, hin());
      await warte(8600);
      pruef("Frage länger als 8 Sekunden offen: bricht nicht ab", fbErkenner === e && !/nicht reagiert/.test(hin()), hin());
      e.onaudiostart(); pruef("Mikrofon läuft: „Ich höre zu“", /Ich höre zu/.test(hin()), hin());
      await warte(8600);
      pruef("Mikrofon läuft, aber nichts kommt: nach 8 Sekunden Meldung", !fbErkenner && /nicht reagiert/.test(hin()), hin());
      fbMikroKlick(); e.onerror({error: "not-allowed"});
      pruef("„Nicht erlauben“ → Hilfe, Knopf wieder „Sprechen“", !fbErkenner && /gesperrt/.test(hin()) && /Sprechen/.test($fb("fbMikro").innerText), hin());
      FbSprache = echt;
    }
    pruef("Passwortfelder nutzen die Systemschrift (sonst Kästchen am iPhone)", (() => { const i = document.createElement("input"); i.type = "password"; document.body.append(i); const f = getComputedStyle(i).fontFamily; i.remove(); return /^system-ui/.test(f); })());
    fbZeigeTab("eintragen"); const hinweisVor = $fb("fbSprachHinweis").innerHTML; fbMikroStopp(fbMikroHilfe("ios-app"));
    pruef("Hilfe erscheint mit Schritten und Knopf", $fb("fbSprachHinweis").querySelectorAll("li").length === 3 && !!$fb("fbSprachHinweis").querySelector("[data-mikro-neu]"));
    $fb("fbSprachHinweis").innerHTML = hinweisVor; fbFormularLeeren();
  });
  await schritt("Eintragen: „Wie zuletzt“-Knöpfe und „wie letztes Mal“", async () => {
    await fbAendern({typ: "neu", eintrag: {ID: "ZL-1", Datum: fbHeuteIso(), Mandant: "Nagel", "Tätigkeit": "Grubbern", Kultur: "", "Ort / Schlag": "Hinterfeld", Menge: "7", Einheit: "ha", ...fbErfasser()}});
    geheZu("feld"); fbZeigeTab("eintragen"); fbFormularLeeren(); fbRenderZuletzt();
    const kn = [...document.querySelectorAll("#fbZuletzt [data-zuletzt]")];
    const k = kn.find(b => /Grubbern · Hinterfeld · Nagel/.test(b.textContent));
    pruef("Knopf „Grubbern · Hinterfeld · Nagel“ da", !!k, kn.map(b => b.textContent).join(" | "));
    if (k) k.click();
    const f = $fb("fbForm").elements;
    pruef("Ein Tipp füllt Mandant, Tätigkeit, Ort, Einheit – Menge bleibt leer, Datum heute", f["Mandant"].value === "Nagel" && f["Tätigkeit"].value === "Grubbern" && f["Ort / Schlag"].value === "Hinterfeld" && f["Einheit"].value === "ha" && !f["Menge"].value && f["Datum"].value === fbHeuteIso());
    pruef("… und der Cursor steht in Menge", document.activeElement === f["Menge"]);
    fbFormularLeeren();
    $fb("fbText").value = "heute 9 Hektar wie letztes Mal"; fbTextAuswerten();
    pruef("Sprache „9 Hektar wie letztes Mal“ → Grubbern bei Nagel, 9 ha", f["Tätigkeit"].value === "Grubbern" && f["Mandant"].value === "Nagel" && f["Menge"].value === "9", `${f["Tätigkeit"].value}|${f["Mandant"].value}|${f["Menge"].value}`);
    fbFormularLeeren();
    $fb("fbText").value = "heute 4 Hektar gemulcht wie letztes Mal"; fbTextAuswerten();
    pruef("Gesagte Tätigkeit gewinnt gegen „wie letztes Mal“", f["Tätigkeit"].value === "Mulchen" && f["Menge"].value === "4", f["Tätigkeit"].value);
    fbFormularLeeren();
    const spr = einheit => { fbFormularLeeren(); $fb("fbText").value = "4,6 Hektar gepflügt"; fbTextAuswerten(); fbVorlageUebernehmen({Mandant: "Eigen", "Tätigkeit": "Pflügen", Einheit: einheit}); return f["Menge"].value + " " + f["Einheit"].value; };
    pruef("Gesprochenes „4,6 Hektar“ bleibt, wenn man danach „Wie zuletzt“ antippt", ["", "m³", "ha"].every(e => spr(e) === "4,6 ha"), ["", "m³"].map(spr).join(" | "));
    fbFormularLeeren(); fbVorlageUebernehmen({"Tätigkeit": "Pflügen", Einheit: "ha"}); f["Menge"].value = "20"; fbVorlageUebernehmen({"Tätigkeit": "Gülle fahren", Einheit: "m³"});
    pruef("Andere Vorlage angetippt: Einheit wechselt mit", f["Einheit"].value === "m³", f["Einheit"].value);
    fbFormularLeeren();
    await fbAendern({typ: "loeschen", id: "ZL-1"});
  });
  await schritt("Liste: kleine Notiz, wer die Arbeit eingetragen hat", async () => {
    await fbAendern({typ: "neu", eintrag: {ID: "WER-1", Datum: fbHeuteIso(), Mandant: "Eigen", "Tätigkeit": "Mulchen", "Erfasst von": "Max Mustermann", "Erfasst von ID": "test-max"}});
    geheZu("feld"); fbZeigeTab("liste"); $fb("fbFilterJahr").value = ""; fbListeFilter = "alle"; fbRenderListe(); await warte(200);
    const tr = document.querySelector('#fbListeBody tr[data-id="WER-1"]');
    const wer = tr && tr.querySelector(".c-wer");
    pruef("Liste: „👤 Max Mustermann“ klein in der Arbeit-Zelle, keine neue Spalte", wer && /👤 Max Mustermann/.test(wer.textContent) && wer.closest("td").classList.contains("c-arbeit") && tr.children.length === 7 && parseFloat(getComputedStyle(wer).fontSize) < 14, tr && tr.innerHTML.slice(0, 200));
    const ohne = [...document.querySelectorAll('#fbListeBody tr[data-id]')].find(t => { const e = fbDaten.feldarbeiten.find(x => x.ID === t.dataset.id); return e && !e["Erfasst von"]; });
    pruef("Liste: ohne „Erfasst von“ keine leere Notiz", !ohne || !ohne.querySelector(".c-wer"));
    await fbAendern({typ: "loeschen", id: "WER-1"});
  });
  await schritt("Gutschrift aus der Feldliste (Ernte ab Feld)", async () => {
    const echtConfirm = window.confirm; window.confirm = () => true;
    try {
      geheZu("feld-rechnung"); fbZeigeTab("rechnung"); fbReModusSetzen("feld"); await warte(200);
      const art = $fb("fbReArt"); art.value = "gutschrift"; art.dispatchEvent(new Event("change")); await warte(150);
      const mandant = fbRe.mandant || "Nagel";
      pruef("Feld-Gutschrift: Titel, Knöpfe, „Lieferant“, Hinweis Vereinbarung", /Gutschrift erstellen/.test($fb("fbReTitel").textContent) && /Gutschrift als PDF/.test($fb("fbReErstellen").textContent) && /E-Gutschrift/.test($fb("fbReErstellenE").textContent) && /^Lieferant/.test($fb("fbReMandantText").textContent) && /vorher vereinbart/.test($fb("fbReArtInfo").innerText));
      const adr = fbDaten.mandanten.find(m => m.Kurzname === mandant);
      pruef("Gutschrift ohne offene Arbeit: Hinweis auf „Freie Rechnung → Gutschrift“", fbRe.mandant || /Freie Rechnung/.test($fb("fbReAdresse").innerText));
      if (!adr || !adr.Name || !adr["Straße"] || !adr["PLZ Ort"]){ await fbAendern({typ: "mandant", mandant: {...(adr || {Kurzname: mandant}), Name: "Toni Testbauer", "Straße": "Feldweg 1", "PLZ Ort": "44444 Ackerdorf"}}); fbRenderRePositionen(); await warte(200); }
      // erfundene, noch offene Druscharbeit auf dem fremden Feld
      await fbAendern({typ: "neu", eintrag: {ID: "GS-FELD-1", Datum: fbHeuteIso(), Mandant: mandant, "Tätigkeit": "Dreschen", Kultur: "Weizen", "Ort / Schlag": "Testschlag Süd", Menge: "10", Einheit: "ha"}});
      fbRe.mandant = mandant; fbRe.positionen = {}; fbRenderRechnung(); await warte(200);
      const tr0 = $fb("fbRePositionen").querySelector('tr[data-id="GS-FELD-1"]');
      if (!tr0){ pruef("Feld-Gutschrift: offene Arbeit zum Testen vorhanden", false, fbRe.mandant + " / " + mandant); return; }
      const id = tr0.dataset.id;
      pruef("Feld-Gutschrift: Preis leer (kein Lohnarbeitspreis), Text „… ab Feld“, MwSt 7,8", fbRe.positionen[id].preis === "" && / ab Feld/.test(fbRe.positionen[id].text) && fbRe.positionen[id].mwst === "7,8", JSON.stringify(fbRe.positionen[id]));
      pruef("Feld-Gutschrift: Adresse „Gutschrift an“", /Gutschrift an:/.test($fb("fbReAdresse").innerText));
      Object.keys(fbRe.positionen).forEach(k => { fbRe.positionen[k].an = k === id; }); fbRenderRePositionen(); await warte(100);
      const tr = $fb("fbRePositionen").querySelector(`tr[data-id="${CSS.escape(id)}"]`);
      [["menge", "8"], ["einheit", "t"], ["preis", "210"]].forEach(([k, v]) => { const inp = tr.querySelector(`[data-k="${k}"]`); inp.value = v; inp.dispatchEvent(new Event("input")); });
      const preiseVorher = JSON.stringify(fbDaten.preise), n0 = fbDaten.rechnungen.length;
      $fb("fbReGsSteuer").value = "";
      $fb("fbReErstellen").click(); await warte(400);
      pruef("Feld-Gutschrift ohne Steuernummer: nichts erstellt", fbDaten.rechnungen.length === n0 && /Steuernummer oder USt-IdNr\. des Lieferanten/.test($fb("fbReMeldung").innerText), $fb("fbReMeldung").innerText);
      $fb("fbReGsSteuer").value = "33333/44444";
      $fb("fbReErstellen").click();
      for (let i = 0; i < 40 && fbDaten.rechnungen.length === n0; i++) await warte(200);
      const g = fbDaten.rechnungen[fbDaten.rechnungen.length - 1];
      const arbeit = fbDaten.feldarbeiten.find(x => x.ID === id);
      pruef("Feld-Gutschrift erstellt: GS-Nummer, aus dem Feldbuch, 8 t × 210 € + 7,8 %", g && g.Art === "Gutschrift" && /^GS-/.test(g["Rechnungs-Nr."]) && g.Quelle === "feldbuch" && g.Positionen.length === 1 && g.Positionen[0].id === id && Math.abs(g.Brutto - 1811.04) < 0.001, JSON.stringify(g && {a: g.Art, nr: g["Rechnungs-Nr."], q: g.Quelle, b: g.Brutto}));
      pruef("Feld-Gutschrift: Arbeit gilt als abgerechnet (mit GS-Nummer)", arbeit && arbeit.Rechnung === g["Rechnungs-Nr."], arbeit && arbeit.Rechnung);
      pruef("Feld-Gutschrift: Kaufpreis landet NICHT in der Preisliste der Lohnarbeit", JSON.stringify(fbDaten.preise) === preiseVorher);
      if ($fb("reZu")) $fb("reZu").click(); await warte(150);
      art.value = "rechnung"; art.dispatchEvent(new Event("change")); await warte(150);
      pruef("Zurück auf Rechnung: Titel und Knöpfe wieder „Rechnung“", /Rechnung erstellen/.test($fb("fbReTitel").textContent) && /Rechnung als PDF/.test($fb("fbReErstellen").textContent) && !$fb("fbReArtInfo").innerText.trim());
    } finally { window.confirm = echtConfirm; }
  });
  await schritt("Rechnung: lange Texte, Zeitraum, Diesel, eigene Positionen, Tausender", async () => {
    const echtConfirm = window.confirm; let frage = ""; window.confirm = t => { frage = t; return true; };
    const setze = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", {bubbles: true})); };
    const jahr = new Date().getFullYear() - 1, box = $fb("fbRePositionen"), tr = id => box.querySelector(`tr[data-id="${id}"]`), feld = (id, k) => tr(id).querySelector(`[data-k="${k}"]`);
    const seitenIn = async pdf => ((await pdf.text()).match(/\/Type \/Page\b(?!s)/g) || []).length;
    const oeffnen = () => { fbAuswahlMerken = null; fbRe = {mandant: "Nagel", art: "rechnung", positionen: {}, vorauswahl: new Set(["RP-1", "RP-2"])}; $fb("fbReArt").value = "rechnung"; fbReModusSetzen("feld"); fbZeigeTab("rechnung"); fbRenderRechnung(); };
    try {
      pruef("Zahlen: Eingabefeld ohne Tausenderpunkt, „1.200“ = 1200, „1.5“ = 1,5", fbZahlFeld(1200) === "1200" && fbZahlFeld(1200.5) === "1200,5" && fbZahlDe("1.200") === 1200 && fbZahlDe("1.200,50") === 1200.5 && fbZahlDe("1.5") === 1.5 && fbZahlDe("0,459") === 0.459 && fbZahlDe("") === null);
      pruef("Zeitraum-Anzeige", fbZeitraum({datum: "2026-11-01", bis: "2026-11-30"}) === "01.–30.11.2026" && fbZeitraum({datum: "2026-10-01", bis: "2026-11-30"}) === "01.10.–30.11.2026" && fbZeitraum({datum: "2025-12-01", bis: "2026-01-31"}) === "01.12.2025 – 31.01.2026" && fbZeitraum({datum: "2026-11-05", bis: ""}) === "05.11.2026" && fbMonatsEnde("2028-02-10") === "2028-02-29");
      pruef("Diesel aus der Bemerkung", fbDieselAusText("30 l Diesel") === "30" && fbDieselAusText("Sprit: 40,5 Liter") === "40,5" && fbDieselAusText("Spritverbrauch 25 l") === "25" && !fbDieselAusText("5 l/ha Diesel") && !fbDieselAusText("2 l Trinity"));
      pruef("Ungenaue Bezeichnung wird erkannt, normale nicht", ["Sonstiges", "Lohnarbeit", "wie besprochen", "Material", "Tierverkauf", "Position 1"].every(t => fbTextHinweis(t)) && ["Mähen Grünland, Hinterfeld", "Pressen Stroh", "Maschinenmiete Schwader", "Dieselkraftstoff", "Beratung"].every(t => !fbTextHinweis(t)));
      await fbAendern({typ: "neu", eintrag: {ID: "RP-1", Datum: jahr + "-11-05", Mandant: "Nagel", "Tätigkeit": "Gülle fahren", "Ort / Schlag": "Hinterfeld", Menge: "1200", Einheit: "m³", Bemerkung: "30 l Diesel"}});
      await fbAendern({typ: "neu", eintrag: {ID: "RP-2", Datum: jahr + "-11-07", Mandant: "Nagel", "Tätigkeit": "Pressen", Kultur: "Stroh", Menge: "44", Einheit: "Ballen"}});
      geheZu("feld-rechnung"); oeffnen(); await warte(250);
      pruef("Menge 1200 bleibt 1200 (nicht 1.200 = 1,2)", feld("RP-1", "menge").value === "1200", feld("RP-1", "menge").value);
      setze(feld("RP-1", "preis"), "2"); setze(feld("RP-1", "mwst"), "19"); setze(feld("RP-2", "preis"), "5"); setze(feld("RP-2", "mwst"), "19");
      pruef("Betrag 1200 × 2 € = 2.400 €", tr("RP-1").querySelector("[data-betrag]").textContent.startsWith("2.400,00"), tr("RP-1").querySelector("[data-betrag]").textContent);
      // langer Text
      const t = feld("RP-1", "text"), hoeheVor = t.offsetHeight;
      const lang = "Gülle fahren und ausbringen mit Schleppschuhverteiler inklusive Rühren der Grube, Zubringerfass und Wege reinigen, Schlag Hinterfeld beim Aussiedlerhof\nEinsatz mit zwei Fahrern";
      setze(t, lang);
      pruef("Langer Name: Feld wächst mit, nichts abgeschnitten", t.tagName === "TEXTAREA" && t.offsetHeight > hoeheVor + 15 && t.scrollHeight <= t.offsetHeight + 1, `${hoeheVor} → ${t.offsetHeight}/${t.scrollHeight}`);
      // Zeitraum
      tr("RP-1").querySelector('[data-zr="an"]').click(); tr("RP-1").querySelector('[data-zr="monat"]').click();
      pruef("Zeitraum: „ganzer Monat“ → 1. bis 30.", feld("RP-1", "datum").value === jahr + "-11-01" && feld("RP-1", "bis").value === jahr + "-11-30");
      tr("RP-1").querySelector('[data-zr="weg"]').click();
      pruef("„nur 1 Tag“ → wieder das Datum der Arbeit", /05\.11\./.test(tr("RP-1").innerText) && fbRe.positionen["RP-1"].datum === jahr + "-11-05");
      tr("RP-1").querySelector('[data-zr="an"]').click(); tr("RP-1").querySelector('[data-zr="monat"]').click();
      // Diesel
      pruef("Diesel-Knopf kennt die Liter aus der Bemerkung", /30 l dazu/.test(tr("RP-1").querySelector('[data-diesel="an"]').textContent));
      tr("RP-1").querySelector('[data-diesel="an"]').click(); setze(feld("RP-1", "dp"), "1,459");
      tr("RP-2").querySelector('[data-diesel="an"]').click();
      const n0 = fbDaten.rechnungen.length;
      await fbRechnungErstellen("pdf");
      pruef("Diesel ohne Liter: rot, nichts erstellt", feld("RP-2", "dl").classList.contains("fehlt") && /fehlen die Liter/.test($fb("fbReMeldung").innerText) && fbDaten.rechnungen.length === n0);
      setze(feld("RP-2", "dl"), "12"); setze(feld("RP-2", "dp"), "");
      // eigene Position mit Vorschlag
      $fb("fbReEigen").click(); await warte(80);
      const eig = () => box.querySelector("tr.fb-eigen");
      eig().querySelector("textarea").dispatchEvent(new Event("focus")); await warte(50);   // Fenster ohne Fokus: Ereignis selbst auslösen
      const vor = [...eig().querySelectorAll(".fb-vorschlag button")];
      pruef("Eigene Position: Vorschläge zum Antippen", vor.some(b => /Anfahrt/.test(b.textContent)), vor.map(b => b.textContent).join("|"));
      vor.find(b => /Anfahrt/.test(b.textContent)).click();
      const ek = k => eig().querySelector(`[data-k="${k}"]`);
      pruef("Vorschlag übernommen: Text, Einheit, MwSt wie die Arbeit, Zeitraum wie die Arbeit", ek("text").value === "Anfahrt" && ek("einheit").value === "km" && ek("mwst").value === "19" && ek("bis").value === jahr + "-11-30");
      setze(ek("menge"), "20"); setze(ek("preis"), "1,5"); setze(ek("text"), "");
      await fbRechnungErstellen("pdf");
      pruef("Position ohne Text: rot, nichts erstellt", ek("text").classList.contains("fehlt") && /was gemacht oder geliefert wurde/.test($fb("fbReMeldung").innerText) && fbDaten.rechnungen.length === n0, $fb("fbReMeldung").innerText);
      setze(ek("text"), "Anfahrt"); setze(ek("bis"), jahr + "-10-01");
      await fbRechnungErstellen("pdf");
      pruef("„bis“ vor „von“: rot, nichts erstellt", ek("bis").classList.contains("fehlt") && fbDaten.rechnungen.length === n0);
      setze(ek("bis"), jahr + "-11-30");
      pruef("Summe zählt Diesel und eigene Position mit", $fb("fbReSumme").innerText.includes("2.693,77"), $fb("fbReSumme").innerText);
      frage = ""; await fbRechnungErstellen("pdf"); await warte(400);
      const re = fbDaten.rechnungen[fbDaten.rechnungen.length - 1], P = re.Positionen;
      pruef("Rechnung: Arbeit, Diesel, Arbeit, eigene Position in dieser Reihenfolge", fbDaten.rechnungen.length === n0 + 1 && P.length === 4 && P[0].id === "RP-1" && P[1].text === "Dieselkraftstoff für Gülle fahren, Hinterfeld" && P[1].menge === 30 && P[1].preis === 1.459 && P[1].mwst === 19 && P[2].id === "RP-2" && P[3].text === "Anfahrt" && re.Netto === 2693.77, JSON.stringify(P));
      pruef("Zeitraum gespeichert, einzelner Tag ohne „bis“", P[0].bis === jahr + "-11-30" && P[1].bis === jahr + "-11-30" && !P[2].bis);
      pruef("Diesel ohne Preis: Liter stehen in der Beschreibung", P[2].text === "Pressen Stroh\nDieselverbrauch: 12 l (im Preis enthalten)", P[2].text);
      const blatt = document.querySelector("#rechnungDruck .re-blatt"), bt = blatt.innerText;
      pruef("Blatt: Zeitraum, ganzer Text mit neuer Zeile, Einzelpreis 1,459 €", bt.includes(`01.–30.11.${jahr}`) && bt.includes("Aussiedlerhof\nEinsatz mit zwei Fahrern") && /1,459\s€/.test(bt), bt.slice(0, 900));
      const xml = fbXRechnungXml(fbBelegAusSpeicher(re));
      pruef("E-Rechnung: Name, Beschreibung, Zeitraum je Position, Ballen in Worten", xml.includes("Aussiedlerhof</ram:Name><ram:Description>Einsatz mit zwei Fahrern</ram:Description>") && xml.includes(`<ram:StartDateTime><udt:DateTimeString format="102">${jahr}1101</udt:DateTimeString></ram:StartDateTime><ram:EndDateTime><udt:DateTimeString format="102">${jahr}1130`) && xml.includes("Menge: 44 Ballen"));
      pruef("Kurze Rechnung: PDF hat genau 1 Seite", await seitenIn(await fbRechnungPdf(blatt, "kurz.pdf")) === 1);
      $fb("reZu").click(); await warte(200);
      pruef("Danach ist die eigene Position weg", !(fbRe.eigene || []).length);
      pruef("Dieselpreis wird beim nächsten Mal vorgeschlagen", fbDieselPreis() === "1,459", fbDieselPreis());
      await fbSofort({typ: "storno", nr: re["Rechnungs-Nr."], firma: re.Firma, datum: fbHeuteIso()});
      pruef("Storno: Arbeiten wieder offen, Zeitraum auch auf dem Storno", !fbArbeiten().find(a => a.ID === "RP-1").Rechnung && fbDaten.rechnungen[fbDaten.rechnungen.length - 1].Positionen[0].bis === jahr + "-11-30");
      // viele lange Positionen → mehrere Seiten, keine Zeile zerschnitten
      fbRechnungZeigen({...fbBelegAusSpeicher(re), storniert: false, positionen: Array.from({length: 32}, (_, i) => ({...P[0], text: `Nr. ${i + 1}: ` + lang}))}); await warte(300);
      const h = document.createElement("div"); h.className = "re-pdf"; h.append(document.querySelector("#rechnungDruck .re-blatt").cloneNode(true)); document.body.append(h);
      const n = fbPdfSeiten(h.firstChild), o = h.firstChild.getBoundingClientRect().top;
      const zerschnitten = [...h.querySelectorAll(".re-pos tbody tr:not(.re-luecke), .re-summen, .re-fuss")].filter(z => { const r = z.getBoundingClientRect(); return Math.floor((r.top - o) / 1123) !== Math.floor((r.bottom - o - 1) / 1123); }).length;
      h.remove();
      pruef("Lange Rechnung: mehrere Seiten, keine Zeile durchgeschnitten", n >= 3 && zerschnitten === 0, `${n} Seiten, ${zerschnitten} zerschnitten`);
      pruef("… und das PDF hat genauso viele Seiten", await seitenIn(await fbRechnungPdf(document.querySelector("#rechnungDruck .re-blatt"), "lang.pdf")) === n);
      $fb("reZu").click(); await warte(200);
      // Warnung bei ungenauem Text, Artikelpreis ab 1.000 €
      oeffnen(); await warte(150); setze(feld("RP-1", "text"), "Sonstiges");
      pruef("Hinweis steht direkt unter dem Feld", /Zu ungenau/.test(tr("RP-1").innerText));
      const preiseVor = JSON.parse(JSON.stringify(fbDaten.standardpreise || []));
      await fbAendern({typ: "standardpreise", liste: [...preiseVor, {"Tätigkeit": "Zuchtbulle Test", Einheit: "Stück", "Preis (€)": 2400, "MwSt (%)": 7}]});
      fbRenderStandardpreise(); $fb("fbSpSpeichern").click(); await warte(200);
      pruef("Artikel mit 2.400 € bleibt nach dem Speichern 2.400 €", fbDaten.standardpreise.find(a => a["Tätigkeit"] === "Zuchtbulle Test")["Preis (€)"] === 2400);
      fbFrei.art = "rechnung"; fbFrei.positionen = []; fbReModusSetzen("frei"); fbRenderFrei();
      const f0 = () => $fb("fbFrPositionen").querySelector('tr[data-i="0"]'); setze(f0().querySelector("textarea"), "Zuchtbulle Test");
      pruef("Freie Rechnung: Artikelpreis 2.400 € richtig übernommen", f0().querySelector('[data-k="preis"]').value === "2400" && f0().querySelector("[data-betrag]").textContent.startsWith("2.400,00"));
      f0().querySelector('[data-zr="an"]').click(); f0().querySelector('[data-zr="monat"]').click();
      pruef("Freie Rechnung: Zeitraum geht auch hier", !!f0().querySelector('[data-k="bis"]').value && f0().querySelector("textarea").value === "Zuchtbulle Test");
      await fbAendern({typ: "standardpreise", liste: preiseVor});
    } finally {
      window.confirm = echtConfirm; fbFrei.positionen = []; fbRe = {mandant: "", positionen: {}}; fbReModusSetzen("feld");
      if (!$fb("rechnungDruck").hidden) $fb("reZu").click();
      for (const id of ["RP-1", "RP-2"]) if (fbArbeiten().some(a => a.ID === id)) await fbAendern({typ: "loeschen", id});
    }
  });
  await schritt("Rechnung sicher: Pflichtangaben, IBAN, Funkloch, Doppeltipp, KG", async () => {
    pruef("IBAN-Prüfsumme: richtig ja, Zahlendreher/zu kurz nein", fbIbanOk("DE02 1203 0000 0000 2020 51") && !fbIbanOk("DE02120300000000202015") && !fbIbanOk("DE0212030000000020205") && !fbIbanOk(""));
    pruef("USt-IdNr.: DE + 9 Ziffern", fbUstIdOk("DE 123 456 789") && !fbUstIdOk("12345/67890") && !fbUstIdOk("DE12345678"));
    pruef("Cent kaufmännisch gerundet", fbRund(1.005) === 1.01 && fbRund(-1.005) === -1.01 && fbRund(3 * 0.335) === 1.01 && fbRund(2.674) === 2.67 && Object.is(fbRund(0), 0));
    pruef("Voller Name: Einzelfirma mit Inhaber, KG/GbR ohne", fbVollerName({Firma: "Prüfhof", Inhaber: "Max Muster"}) === "Prüfhof, Max Muster" && fbVollerName({Firma: "Prüf Energie KG", Inhaber: "Max Muster"}) === "Prüf Energie KG"
      && fbVollerName({Firma: "Prüf GmbH & Co. KG", Inhaber: "Max Muster"}) === "Prüf GmbH & Co. KG" && fbVollerName({Firma: "Hof Max Muster", Inhaber: "Max Muster"}) === "Hof Max Muster" && fbVollerName({Firma: "Kgarten", Inhaber: "Max Muster"}) === "Kgarten, Max Muster");
    await fbAendern({typ: "firma", felder: {Firma: "Prüfhof", Inhaber: "Max Muster", "Straße": "Weg 1", "PLZ Ort": "12345 Testdorf", Telefon: "0700 1", "E-Mail": "hof@example.com"}});
    await fbAendern({typ: "mandant", mandant: {Kurzname: "Prüfgas", Name: "Prüfgas KG", "Straße": "Weg 2", "PLZ Ort": "Testdorf"}});
    fbZeigeTab("rechnung"); fbReModusSetzen("frei");
    const fuelle = (menge, preis) => { Object.assign(fbFrei, {art: "rechnung", firma: "Prüfhof", kunde: "Prüfgas", bezug: "", positionen: [{datum: fbHeuteIso(), text: "Biogas", menge, einheit: "cbm", preis, mwst: "19"}]}); fbRenderFrei(); };
    const meldung = () => $fb("fbReMeldung").innerText, n = () => fbDaten.rechnungen.length, hinweis = () => $fb("fbFrFehlt").innerText;
    fuelle("1.000", "0,40");
    pruef("Hinweis beim Ausfüllen: was bei Firma und Kunde fehlt", /Prüfhof: Steuernummer oder USt-IdNr\. · IBAN/.test(hinweis()) && /Prüfgas: PLZ und Ort · E-Mail/.test(hinweis()), hinweis());
    const n0 = n();
    await fbFreiErstellen("pdf");
    pruef("PDF über 250 € ohne Steuernummer/PLZ: nichts erstellt, genaue Liste", n() === n0 && /Steuernummer oder USt-IdNr/.test(meldung()) && /Prüfgas: Straße, PLZ und Ort/.test(meldung()), meldung());
    await fbFreiErstellen("e-rechnung");
    pruef("E-Rechnung ohne Pflichtangaben: nichts erstellt", n() === n0 && /IBAN/.test(meldung()) && /PLZ und Ort/.test(meldung()), meldung());
    // Knopf „Eintragen“ → Stammdaten der richtigen Firma; Tippfehler werden sofort gemeldet
    $fb("fbFrFehlt").querySelector('[data-fehlt="firma"]').click(); await warte(150);
    const form = () => [...$fb("fbStFirmen").querySelectorAll("form")].find(f => f.dataset.firma === "Prüfhof");
    pruef("„Eintragen“ öffnet die Firma in den Stammdaten (eigener Schritt für „Zurück“)", location.hash === "#feld-stamm" && fbTab === "stamm" && form().closest("details").open && /für die E-Rechnung fehlt: .*IBAN/.test(form().closest("details").querySelector("summary").innerText));
    form().elements.Steuernummer.value = "12/345/67890"; form().elements.IBAN.value = "DE02120300000000202015"; form().requestSubmit(); await warte(300);
    pruef("Falsche IBAN wird nicht gespeichert", /IBAN stimmt nicht/.test(form().innerText) && !fbDaten.firmen.find(f => f.Firma === "Prüfhof").IBAN);
    form().elements.IBAN.value = "DE02 1203 0000 0000 2020 51"; form().elements["USt-IdNr."].value = "12/345/67890"; form().requestSubmit(); await warte(300);
    pruef("Steuernummer im Feld USt-IdNr. wird gemeldet", /DE und 9 Ziffern/.test(form().innerText) && !fbDaten.firmen.find(f => f.Firma === "Prüfhof").IBAN);
    form().elements["USt-IdNr."].value = ""; form().requestSubmit();
    for (let i = 0; i < 40 && (fbOps.length || fbSyncLaeuft); i++) await warte(100);
    pruef("Firma vollständig: „bereit für E-Rechnungen“", /bereit für E-Rechnungen/.test(form().closest("details").querySelector("summary").innerText), form().closest("details").querySelector("summary").innerText);
    await fbAendern({typ: "mandant", mandant: {Kurzname: "Prüfgas", "PLZ Ort": "12345 Testdorf", "E-Mail": "gas@example.com"}});
    fbZeigeTab("rechnung"); fbReModusSetzen("frei"); fuelle("1.000", "0,123456");
    pruef("Alles da: kein Hinweis mehr", hinweis() === "", hinweis());
    // Funkloch: gespeichert, aber die Antwort kommt nicht an → nochmal tippen ergibt keine zweite Rechnung
    const echt = hsAnfrage; let verloren = 0;
    hsAnfrage = async a => { const r = await echt(a); if (a.aktion === "speichern" && r.ok && !verloren){ verloren++; throw new Error("Antwort verloren"); } return r; };
    await fbFreiErstellen("e-rechnung");
    hsAnfrage = echt;
    pruef("Funkloch: App meldet „Nicht erstellt“", verloren === 1 && /Nicht erstellt/.test(meldung()), meldung());
    await fbFreiErstellen("e-rechnung"); await warte(300);
    const gas = fbDaten.rechnungen.filter(r => r.Firma === "Prüfhof");
    pruef("Nochmal getippt: trotzdem nur 1 Rechnung", gas.length === 1 && n() === n0 + 1 && /-001$/.test(gas[0]["Rechnungs-Nr."]), JSON.stringify(gas.map(r => r["Rechnungs-Nr."])));
    const xml = fbXRechnungXml(fbBelegAusSpeicher(gas[0])), blatt = document.querySelector("#rechnungDruck .re-blatt").innerText;
    pruef("E-Rechnung: voller Name, Einzelpreis mit 6 Stellen, 1.000 cbm", xml.includes("<ram:Name>Prüfhof, Max Muster</ram:Name>") && xml.includes("<ram:ChargeAmount>0.123456</ram:ChargeAmount>") && xml.includes('unitCode="MTQ">1000<') && gas[0].Netto === 123.46, gas[0].Netto);
    pruef("Blatt: Steuernummer, IBAN, Einzelpreis 0,123456 €", /12\/345\/67890/.test(blatt) && /IBAN DE02/.test(blatt) && /0,123456/.test(blatt) && !/BIC/.test(blatt), blatt.slice(0, 700));
    $fb("reZu").click(); await warte(250);
    // Gleiche Rechnung absichtlich nochmal (z. B. jeden Monat dasselbe): geht weiterhin
    fuelle("1.000", "0,123456"); await fbFreiErstellen("pdf"); await warte(200);
    pruef("Bewusst gleiche Rechnung nochmal: neue Nummer", fbDaten.rechnungen.filter(r => r.Firma === "Prüfhof").length === 2);
    if (!$fb("rechnungDruck").hidden){ $fb("reZu").click(); await warte(250); }
    // Doppeltipp
    fuelle("5", "10"); await Promise.all([fbFreiErstellen("pdf"), fbFreiErstellen("pdf")]); await warte(200);
    pruef("Doppeltipp: nur 1 Rechnung", fbDaten.rechnungen.filter(r => r.Firma === "Prüfhof").length === 3);
    if (!$fb("rechnungDruck").hidden){ $fb("reZu").click(); await warte(250); }
    // Firma umbenannt (z. B. „KG“ ergänzt): Feldliste findet die Rechnung weiter, die alte Rechnung bleibt wie sie war
    await fbAendern({typ: "neu", eintrag: {ID: "PF-1", Datum: fbHeuteIso(), Mandant: "Prüfgas", "Tätigkeit": "Mähen", Menge: "2", Einheit: "ha"}});
    const fr = await fbSofort({typ: "rechnung", firma: "Prüfhof", mandant: "Prüfgas", datum: fbHeuteIso(), positionen: [{id: "PF-1", datum: fbHeuteIso(), text: "Mähen", menge: 2, einheit: "ha", preis: 50, mwst: 19}]});
    await fbAendern({typ: "firma", alt: "Prüfhof", felder: {Firma: "Prüfhof KG"}});
    const pf = fbArbeiten().find(a => a.ID === "PF-1"), alt = fbDaten.rechnungen.find(r => r.Firma === "Prüfhof KG" && r["Rechnungs-Nr."] === fr.nr);
    pruef("Firma umbenannt: Arbeit zeigt weiter auf ihre Rechnung", pf["Rechnung Firma"] === "Prüfhof KG" && pf.Rechnung === fr.nr && !!alt);
    pruef("Firma umbenannt: alte E-Rechnung behält den alten Namen", fbXRechnungXml(fbBelegAusSpeicher(alt)).includes("<ram:Name>Prüfhof, Max Muster</ram:Name>"));
    Object.assign(fbFrei, {firma: "", kunde: "", positionen: []}); fbReMeldung(""); fbReModusSetzen("feld");
  });
  await schritt("Rechnung: veraltete Zeile nach Neuaufbau", async () => {
    geheZu("feld-rechnung"); fbZeigeTab("rechnung"); fbReModusSetzen("feld"); await warte(200);
    const inp = $fb("fbRePositionen").querySelector("tr[data-id] input");
    if (!inp) { pruef("Rechnung: Zeile zum Testen vorhanden", true); return; }
    const alt = fbRe.positionen; fbRe.positionen = {};
    let fehler = ""; try { inp.dispatchEvent(new Event("input")); } catch(e) { fehler = e.message; }
    pruef("Rechnung: Eingabe in veralteter Zeile stürzt nicht ab (Fehlerprotokoll 18.12.)", !fehler, fehler);
    if (!Object.keys(fbRe.positionen).length) fbRe.positionen = alt;
  });
  await schritt("Gutschrift und Rechnungskorrektur", async () => {
    const echtConfirm = window.confirm; window.confirm = () => true;
    try {
      geheZu("feld-rechnung"); fbZeigeTab("rechnung"); await warte(200);
      fbReModusSetzen("frei");
      // Lieferant (erfunden) ohne Telefon/Steuernummer
      await fbAendern({typ: "mandant", mandant: {Kurzname: "Lieferant Test", Name: "Lisa Lieferant", "Straße": "Mühlweg 3", "PLZ Ort": "33333 Mühldorf", "E-Mail": "lisa@example.com"}});
      const art = $fb("fbFrArt"); art.value = "gutschrift"; art.dispatchEvent(new Event("change")); await warte(150);
      pruef("Gutschrift: Feld heißt „Lieferant“, Hinweis auf Vereinbarung", $fb("fbFrKundeText").textContent === "Lieferant" && /vorher vereinbart/.test($fb("fbFrArtInfo").innerText) && /Gutschrift als PDF/.test($fb("fbFrErstellen").textContent));
      const k = $fb("fbFrKunde"); k.value = "Lieferant Test"; k.dispatchEvent(new Event("change")); await warte(150);
      pruef("Gutschrift: Adresse „Gutschrift an“", /Gutschrift an:/.test($fb("fbFrAdresse").innerText));
      const r0 = $fb("fbFrPositionen").querySelector('tr[data-i="0"]');
      [["text", "Silomais ab Feld"], ["menge", "2"], ["einheit", "ha"], ["preis", "1400"], ["mwst", "7,8"]].forEach(([kk, v]) => { const inp = r0.querySelector(`[data-k="${kk}"]`); inp.value = v; inp.dispatchEvent(new Event("input")); });
      pruef("Gutschrift: Nummer aus eigener Folge (GS-)", $fb("fbFrInfo").textContent.includes("Gutschrift Nr. " + fbNaechsteGsNr(fbFrei.firma, $fb("fbFrDatum").value)) && /GS-\d{4}-\d{3}/.test($fb("fbFrInfo").textContent), $fb("fbFrInfo").textContent);
      const n0 = fbDaten.rechnungen.length;
      $fb("fbFrErstellen").click(); await warte(400);
      pruef("Gutschrift ohne Steuernummer des Lieferanten: nichts erstellt", fbDaten.rechnungen.length === n0 && /Steuernummer oder USt-IdNr\. des Lieferanten/.test($fb("fbReMeldung").innerText), $fb("fbReMeldung").innerText);
      $fb("fbFrGsSteuer").value = "11111/22222";
      $fb("fbFrErstellenE").click(); await warte(400);
      pruef("E-Gutschrift ohne Telefon/IBAN: genaue Liste, nichts erstellt", fbDaten.rechnungen.length === n0 && /Telefon/.test($fb("fbReMeldung").innerText) && /IBAN/.test($fb("fbReMeldung").innerText), $fb("fbReMeldung").innerText);
      $fb("fbFrErstellen").click();
      for (let i = 0; i < 40 && fbDaten.rechnungen.length === n0; i++) await warte(200);
      const g = fbDaten.rechnungen[fbDaten.rechnungen.length - 1];
      pruef("Gutschrift (PDF) erstellt", g && g.Art === "Gutschrift" && /^GS-/.test(g["Rechnungs-Nr."]) && g["Mandant-Daten"].Steuernummer === "11111/22222" && Math.abs(g.Brutto - 3018.4) < 0.001, JSON.stringify(g && {a: g.Art, nr: g["Rechnungs-Nr."], b: g.Brutto}));
      const blatt = $fb("rechnungDruck").innerText;
      pruef("Gutschrift-Blatt: Titel, Gutschriftsverfahren, Steuernummer Lieferant, § 24", /Gutschrift/.test(blatt) && /Gutschriftsverfahren/.test(blatt) && /Ihre Steuernummer\s*11111\/22222/.test(blatt) && /§ 24 UStG/.test(blatt) && !/Bitte überweisen Sie/.test(blatt), blatt.slice(0, 600));
      pruef("Steuernummer in den Stammdaten des Lieferanten gemerkt", (await (async () => { for (let i = 0; i < 20; i++){ if ((fbDaten.mandanten.find(m => m.Kurzname === "Lieferant Test") || {}).Steuernummer) break; await warte(150); } return (fbDaten.mandanten.find(m => m.Kurzname === "Lieferant Test") || {}).Steuernummer; })()) === "11111/22222");
      pruef("Gutschrift zählt die Rechnungsnummern nicht hoch", fbNaechsteNr(g.Firma, g.Datum) === fbNaechsteNrVon(fbDaten.firmen.find(f => f.Firma === g.Firma), g.Datum, fbDaten.rechnungen.filter(x => x !== g)));
      $fb("reZu").click(); await warte(200);
      const zeile = [...document.querySelectorAll("#fbReListe tr")].find(t => t.innerText.includes(g["Rechnungs-Nr."]));
      pruef("Liste: Gutschrift gekennzeichnet, „wir zahlen noch“, Knopf „Überwiesen“, kein „Korrigieren“", zeile && /Gutschrift/.test(zeile.innerText) && /wir zahlen noch/.test(zeile.innerText) && /Überwiesen/.test(zeile.innerText) && !zeile.querySelector("[data-korrektur]"));
      // Rechnungskorrektur über den Knopf in der Liste
      const re = fbDaten.rechnungen.find(x => !x.Art && x.Status !== "storniert" && !x._box);
      const kn = [...document.querySelectorAll("#fbReListe [data-korrektur]")].find(b => b.dataset.korrektur === re["Rechnungs-Nr."] && b.dataset.firma === re.Firma);
      kn.click(); await warte(200);
      pruef("„Korrigieren“ öffnet Korrektur mit gewählter Rechnung", fbFrei.art === "korrektur" && $fb("fbFrBezug").value === re["Rechnungs-Nr."] && !$fb("fbReFrei").hidden);
      const r1 = $fb("fbFrPositionen").querySelector('tr[data-i="0"]');
      [["text", "Zu viel berechnet"], ["menge", "1"], ["preis", String(fbZahl(re.Brutto) * 2)], ["mwst", "19"]].forEach(([kk, v]) => { const inp = r1.querySelector(`[data-k="${kk}"]`); inp.value = v; inp.dispatchEvent(new Event("input")); });
      const n1 = fbDaten.rechnungen.length;
      $fb("fbFrErstellen").click(); await warte(400);
      pruef("Korrektur höher als die Rechnung: abgelehnt", fbDaten.rechnungen.length === n1 && /höher als die Rechnung/.test($fb("fbReMeldung").innerText), $fb("fbReMeldung").innerText);
      const pr = r1.querySelector('[data-k="preis"]'); pr.value = "10"; pr.dispatchEvent(new Event("input"));
      $fb("fbFrErstellen").click();
      for (let i = 0; i < 40 && fbDaten.rechnungen.length === n1; i++) await warte(200);
      const ko = fbDaten.rechnungen[fbDaten.rechnungen.length - 1];
      pruef("Korrektur erstellt: negativ, Verweis, normale Nummernfolge", ko.Art === "Korrektur" && ko["Korrektur zu"] === re["Rechnungs-Nr."] && Math.abs(ko.Brutto + 11.9) < 0.001 && /^\d{4}-\d{3}$/.test(ko["Rechnungs-Nr."]), JSON.stringify({a: ko.Art, b: ko.Brutto, nr: ko["Rechnungs-Nr."]}));
      const blatt2 = $fb("rechnungDruck").innerText;
      pruef("Korrektur-Blatt: „Rechnungskorrektur“, nicht „Gutschrift“", /Rechnungskorrektur/.test(blatt2) && /berichtigen unsere Rechnung/.test(blatt2) && !/Gutschrift/.test(blatt2));
      pruef("Original vermerkt die Korrektur", fbDaten.rechnungen.find(x => x["Rechnungs-Nr."] === re["Rechnungs-Nr."] && x.Firma === re.Firma)["Korrigiert durch"] === ko["Rechnungs-Nr."]);
      let f2 = ""; try { await fbSofort({typ: "storno", nr: re["Rechnungs-Nr."], firma: re.Firma}); } catch(e) { f2 = e.message; }
      pruef("Korrigierte Rechnung: Storno nur nach Rückfrage beim Steuerberater", /schon eine Korrektur/.test(f2), f2);
      let fehler = ""; try { await fbSofort({typ: "storno", nr: ko["Rechnungs-Nr."], firma: ko.Firma}); } catch(e) { fehler = e.message; }
      pruef("Korrektur selbst nicht stornierbar", /nicht storniert werden/.test(fehler), fehler);
      $fb("reZu").click(); await warte(100);
      // Gutschrift stornieren → Storno-Gutschrift mit GS-Nummer
      const sg = await fbSofort({typ: "storno", nr: g["Rechnungs-Nr."], firma: g.Firma, datum: fbHeuteIso()});
      const sgB = fbDaten.rechnungen.find(x => x["Rechnungs-Nr."] === sg.nr && x.Firma === sg.firma);
      pruef("Storno-Gutschrift: GS-Nummer, gekennzeichnet", /^GS-/.test(sg.nr) && sgB.Gutschrift && sgB.Art === "Storno" && fbXRechnungXml(fbBelegAusSpeicher(sgB)).includes("<ram:TypeCode>381</ram:TypeCode>"));
      art.value = "rechnung"; art.dispatchEvent(new Event("change")); await warte(100);
      pruef("Zurück auf „Rechnung“: Feld heißt wieder „Kunde“", $fb("fbFrKundeText").textContent === "Kunde" && $fb("fbFrArtInfo").innerHTML === "");
      document.querySelector('[data-remodus="feld"]').click(); await warte(100);
    } finally { window.confirm = echtConfirm; }
  });
  await schritt("Fehlerprotokoll", async () => {
    localStorage.removeItem("poolehof-fehler-v1");
    fehlerMerken("Testfehler: Absichtlich ausgelöst", "TypeError: x\n    at testFunktion (http://127.0.0.1:8777/index.html:123:45)");
    fehlerMerken("Testfehler: Absichtlich ausgelöst", "TypeError: x\n    at testFunktion (http://127.0.0.1:8777/index.html:123:45)");
    fehlerMerken("ResizeObserver loop completed with undelivered notifications", "");
    const lokal = JSON.parse(localStorage.getItem("poolehof-fehler-v1") || "[]");
    pruef("Fehler gemerkt, doppelte zusammengefasst, harmlose ignoriert", lokal.length === 1 && lokal[0].anzahl === 2 && /index\.html:123:45/.test(lokal[0].stelle) && !/127\.0\.0\.1/.test(lokal[0].stelle), JSON.stringify(lokal));
    await fehlerSenden(true);
    const fern = await hsAnfrage({aktion: "laden", fach: "fehlerprotokoll"});
    pruef("Fehlerprotokoll im privaten Fach angekommen", Array.isArray(fern.daten) && fern.daten.some(f => /Absichtlich/.test(f.meldung) && f.geraet && f.stand), JSON.stringify(fern.daten).slice(0, 200));
    pruef("Nach dem Senden lokal leer", JSON.parse(localStorage.getItem("poolehof-fehler-v1") || "[]").length === 0);
  });
  await schritt("Passwort", async () => {
    navigiere("einstellungen"); renderEinstellungen(); await warte(200);
    pruef("GitHub: Passwort-Ändern-Formular aus, Hinweis da", $fb("fbPwAendernForm").hidden && !document.getElementById("einstPwGithub").hidden);
    pruef("Einstellungen zeigen Ablauf des GitHub-Schlüssels", /gültig bis/.test(document.getElementById("einstZugang").innerText), document.getElementById("einstZugang").innerText);
    let fehler = ""; try { await fbPasswortAendern("Test-Traktor-Wiese-17"); } catch(e) { fehler = e.message; }
    pruef("Passwort ändern in der App: klare Meldung, nichts kaputt", /Claude/.test(fehler) && hsZugang && fbStatus.zustand === "ok", fehler);
  });
  await schritt("Mitarbeiter-Zugänge", async () => {
    // Nur Testdaten/Test-Passwörter für den Nachbau. Konten-Dienst = echter Worker-Code (D1 im Speicher)
    await fetch("http://127.0.0.1:8782/__zuruecksetzen");
    const bis = async (bed, n = 100) => { for (let i = 0; i < n && !bed(); i++) await warte(150); return bed(); };
    // ausgeblendet wegen fehlender Rechte (Element selbst oder ein „nur-…“-Rahmen drumherum)
    const weg = el => { if (!el) return true; for (let x = el; x && x !== document.body; x = x.parentElement) if (getComputedStyle(x).display === "none" && (x === el || /\bnur-/.test(x.className))) return true; return false; };
    const fertig = () => hsZugang && fbStatus.zustand === "ok" && !fbSyncLaeuft;
    const anmelden = async (name, pw) => {
      hsAbmelden(); await warte(100);
      navigiere("einstellungen"); renderEinstellungen();
      document.getElementById("einstName").value = name; document.getElementById("einstPasswort").value = pw;
      document.getElementById("einstForm").requestSubmit();
      await bis(() => hsZugang && hsZugang.konto && fertig());
      await warte(300);
    };
    // 1) Einrichten (Gerät mit Hof-Passwort)
    if (!hsZugang || hsZugang.konto) { hsAbmelden(); await hsAnmelden("test-4711"); }
    await bis(fertig);
    navigiere("einstellungen"); teamEingerichtet = null; renderEinstellungen();
    await bis(() => document.getElementById("teamEinrichten"));
    pruef("Admin-Karte zeigt „Mitarbeiter-Zugänge einrichten“", !document.getElementById("einstTeamKarte").hidden && !!document.getElementById("teamEinrichten"));
    const reVorher = fbDaten.rechnungen.length, bruttoVorher = fbDaten.rechnungen.map(r => r.Brutto).join("|");
    pruef("Vorher: Rechnungen im Feldbuch (Klartext)", reVorher > 0 && fbDaten.rechnungen.every(r => !r._box), reVorher);
    let fehler = ""; try { await teamEinrichten("Julian Test", "kurz"); } catch(e) { fehler = e.message; }
    pruef("Einrichten: zu kurzes Passwort abgelehnt", /kurz/i.test(fehler) && !hsZugang.konto, fehler);
    await teamEinrichten("Julian Test", "Traktor-Wiese-Kalb-42");
    await bis(fertig);
    pruef("Eingerichtet: mit eigenem Admin-Zugang angemeldet", hsZugang.konto && hsZugang.nutzer.name === "Julian Test" && darf("verwalten") && hsZugang.rechnung.priv, JSON.stringify(hsZugang.nutzer));
    const roh = await hsAnfrage({aktion: "laden", fach: "feldbuch"});
    const klar = await hsEntschluesseln(roh.daten);
    pruef("Im Speicher sind alle Rechnungen zusätzlich verschlüsselt", klar.rechnungen.length === reVorher && klar.rechnungen.every(r => r._box && r["Rechnungs-Nr."] && r.Firma && r.Brutto === undefined && !r.Positionen), JSON.stringify(klar.rechnungen[0]).slice(0, 200));
    pruef("Admin sieht die Rechnungen weiter wie vorher", fbDaten.rechnungen.every(r => !r._box) && fbDaten.rechnungen.map(r => r.Brutto).join("|") === bruttoVorher);
    pruef("Einstellungen: „Angemeldet als …“", /Angemeldet als\s*Julian Test/.test(document.getElementById("einstZugang").innerText), document.getElementById("einstZugang").innerText);
    // 2) Mitarbeiter anlegen über das Formular
    await bis(() => document.getElementById("teamNeu"));
    pruef("Mitarbeiter-Liste zeigt den Admin", /Julian Test/.test(document.getElementById("einstTeam").innerText));
    const neuAnlegen = async (name, rolle, pw, akte = {}) => {
      document.getElementById("teamNeu").click(); await warte(50);
      const f = document.getElementById("teamForm").elements;
      f.name.value = name; f.rolle.value = rolle; f.pw.value = pw;
      Object.entries(akte).forEach(([k, v]) => { if (f[k].type === "checkbox") f[k].checked = v; else f[k].value = v; });
      f.name.dispatchEvent(new Event("input", {bubbles: true}));
      const hinweise = document.getElementById("teamHinweise").innerText;
      document.getElementById("teamForm").requestSubmit();
      await bis(() => teamDaten && teamDaten.nutzer.some(n => n.name === name) && document.getElementById("teamNeu"));
      return hinweise;
    };
    const h = await neuAnlegen("Erna Test", "erntehelfer", "Hafer-Ente-Brot-31", {anstellung: "minijob", wochenstunden: "10", lohn: "14", urlaub: "10", arbeitstage: "5"});
    pruef("Hinweise: Minijob-Grenze überschritten, Urlaub zu wenig", /über der Minijob-Grenze von 603/.test(h) && /weniger als gesetzlich/.test(h) && /mindestens 20 Tage/.test(h), h);
    pruef("Nach dem Speichern: Passwort zum Weitersagen angezeigt", /Hafer-Ente-Brot-31/.test(document.getElementById("einstTeam").innerText));
    const erna = teamDaten.nutzer.find(n => n.name === "Erna Test");
    pruef("Zeiterfassungs-Angaben verschlüsselt gespeichert und wieder lesbar", erna.akteKlar.anstellung === "minijob" && erna.akteKlar.lohn === "14" && !/minijob/.test(erna.akte), erna.akte.slice(0, 80));
    // Passwörter nachschauen (nicht beim Admin)
    const pwKnopf = [...document.querySelectorAll("#einstTeam .team-pw")].find(b => b.closest("tr").innerText.includes("Erna Test"));
    pruef("Passwort-Spalte: verdeckt, 👁 zeigt es", pwKnopf && !/Hafer/.test(pwKnopf.innerText) && (pwKnopf.click(), /Hafer-Ente-Brot-31/.test(pwKnopf.innerText)), pwKnopf && pwKnopf.innerText);
    pruef("Admin-Passwort wird nicht angezeigt", /nur selbst bekannt/.test([...document.querySelectorAll("#einstTeam .team-tabelle tr")].find(tr => tr.innerText.includes("Julian Test")).innerText));
    pruef("Passwort-Kopie verschlüsselt (Konten-Dienst sieht es nicht)", !/Hafer/.test(teamDaten.nutzer.find(n => n.name === "Erna Test").pw || "Hafer"));
    teamEditor(teamDaten.nutzer.find(n => n.name === "Erna Test").id);
    pruef("Bearbeiten zeigt das jetzige Passwort", /Jetziges Passwort: Hafer-Ente-Brot-31/.test(document.getElementById("teamPwHinweis").innerText));
    document.getElementById("teamAbbruch").click();
    // Rechte der Rollen: eingeklappt, „Rechte bearbeiten“ klappt auf, Speichern klappt zu
    let rb = document.getElementById("teamRechteBox");
    pruef("Rechte der Rollen anfangs eingeklappt (Kurzüberblick sichtbar)", !rb.open && /Erntehelfer/.test(rb.querySelector(".team-kurz").innerText));
    rb.querySelector("summary").click(); await warte(50);
    pruef("„Rechte bearbeiten“ klappt auf", rb.open && document.getElementById("teamRechteSpeichern").offsetParent !== null);
    document.getElementById("teamRechteSpeichern").click();
    await bis(() => /Rechte gespeichert/.test(document.getElementById("einstTeam").innerText));
    rb = document.getElementById("teamRechteBox");
    pruef("Nach „Rechte speichern“ wieder eingeklappt", rb && !rb.open);
    await neuAnlegen("Felix Feld", "feldmanager", "Rose-Turm-Kohl-55");
    await neuAnlegen("Berta Leitung", "betriebsleiter", "Igel-Hase-Reh-23");
    document.getElementById("teamNeu").click(); await warte(50);
    document.getElementById("teamForm").elements.name.value = "Ohne Passwort";
    document.getElementById("teamForm").requestSubmit(); await warte(300);
    pruef("Neuer Mitarbeiter ohne Passwort: klare Meldung", /Passwort vergeben/.test(document.getElementById("teamFormMeldung").textContent));
    document.getElementById("teamPwVorschlag").click();
    const vorschlag = document.getElementById("teamForm").elements.pw.value;
    pruef("Passwort-Vorschlag ist stark genug", fbPwBewertung(vorschlag).ok && /^[A-Za-z]+-[A-Za-z]+-[A-Za-z]+-\d\d$/.test(vorschlag), vorschlag);
    document.getElementById("teamAbbruch").click();
    // 3) Ansicht testen
    const rolle = id => teamDaten.rollen.find(r => r.id === id);
    ansichtSetzen(rolle("feldmanager"));
    pruef("Ansicht Feldmanager: Balken, Zucht nur ansehen, Rechnung erstellen ja, alte Rechnungen nein",
      !document.getElementById("ansichtBanner").hidden && !darf("zucht") && darf("reErstellen") && weg(document.getElementById("fbReListe")) && !weg($fb("fbTabRechnung")) && weg(document.querySelector(".tank-neu")));
    pruef("Ansicht: Admin-Karte ausgeblendet", document.getElementById("einstTeamKarte").hidden);
    // Rechte-Wächter: in Bereichen mit data-recht="zucht" ist für „nur ansehen“ alles gesperrt, außer Suche/Filter/Aufklappen
    {
      geheZu("zucht"); document.getElementById("bsEinstellungen").open = true; await warte(100);
      const sichtbar = el => el.getClientRects().length > 0;
      const bedien = "button, input, select, textarea, summary";
      const inBereich = [...document.querySelectorAll('[data-recht="zucht"]')].flatMap(z => [z, ...z.querySelectorAll(bedien)]).filter(el => el.matches(bedien) && sichtbar(el));
      const frei = inBereich.filter(el => !rechtGesperrt(el));
      const erlaubtFrei = el => el.id === "critZuBtn" || el.tagName === "SUMMARY" || el.hasAttribute("data-standard-laden");
      pruef("Rechte-Wächter: alle Bedienelemente der Zuchtplanung gesperrt (nur Aufklappen/Standard laden frei)", inBereich.length >= 5 && frei.every(erlaubtFrei),
        frei.filter(el => !erlaubtFrei(el)).map(el => el.id || el.outerHTML.slice(0, 60)).join(" | ") + ` (${inBereich.length} geprüft)`);
      pruef("Ansicht Feldmanager: Kriterien „Bearbeiten“ nicht da", weg(document.getElementById("editCritBtn")));
      const schnapp = () => JSON.stringify([bsSettings, state.criteria, sessionStorage.getItem(BS_LOKAL_KEY), document.getElementById("tankForm").hidden]);
      const vorher = schnapp(); window.__alerts = [];
      inBereich.filter(el => rechtGesperrt(el)).forEach(el => {
        el.click();
        if (el.matches("input, select, textarea")){ el.value = el.type === "checkbox" ? el.value : "33"; el.dispatchEvent(new Event("input", {bubbles: true})); el.dispatchEvent(new Event("change", {bubbles: true})); }
      });
      await warte(500);
      pruef("Rechte-Wächter: Antippen/Eintippen ändert nichts (Kriterien, Gewichtung, Tank, Holstein/Fleisch)", schnapp() === vorher && !window.__alerts.length, window.__alerts.join(" | "));
      bsNachStandardWechsel();   // Eingabefelder wieder mit den echten Werten zeigen
    }
    ansichtSetzen(rolle("erntehelfer"));
    pruef("Ansicht Erntehelfer: kein Rechnungs- und Stammdaten-Reiter, Eintragen ja", weg($fb("fbTabRechnung")) && weg($fb("fbTabStamm")) && !weg($fb("fbTabEintragen")));
    document.getElementById("ansichtZurueck").click(); await warte(100);
    pruef("Zurück zur eigenen Ansicht", document.getElementById("ansichtBanner").hidden && darf("verwalten") && !weg($fb("fbReListe")));
    pruef("Admin: Zuchtplanung wieder bedienbar", !rechtGesperrt(document.getElementById("quoteGesamt")) && !weg(document.getElementById("editCritBtn")));
    // 4) Erntehelfer
    const zahlVorher = fbArbeiten().length, fremd = fbArbeiten().find(a => !a.Rechnung);
    await anmelden("Erna Test", "Hafer-Ente-Brot-31");
    pruef("Erntehelfer angemeldet: eintragen, nur ansehen, keine Rechnungen", hsZugang.konto && hsZugang.rechte.feld === "eintragen" && !darf("zucht") && !hsZugang.rechnung.priv, JSON.stringify(hsZugang.rechte));
    pruef("Erntehelfer: Feldbuch geladen, Rechnungen nur verschlossen", fbArbeiten().length === zahlVorher && fbDaten.rechnungen.length === reVorher && fbDaten.rechnungen.every(r => r._box));
    pruef("Erntehelfer: auf dem Gerät kein Rechnungsbetrag", !/"Brutto"/.test(localStorage.getItem("poolehof-feldbuch-daten-v2") || ""));
    pruef("Erntehelfer: Reiter Rechnung/Stammdaten weg, Admin-Karte weg, Technik weg",
      weg($fb("fbTabRechnung")) && weg($fb("fbTabStamm")) && document.getElementById("einstTeamKarte").hidden && weg(document.getElementById("einstSicherung")));
    const ok = await fbAendern({typ: "neu", eintrag: {ID: "ERNA-1", Datum: fbHeuteIso(), Mandant: "Eigen", "Tätigkeit": "Mähen", Menge: "2", Einheit: "ha", "Erfasst von": "Erna Test"}});
    pruef("Erntehelfer: Feldarbeit eintragen geht", ok && fbArbeiten().some(a => a.ID === "ERNA-1"), fbStatus.text);
    pruef("Erntehelfer: eigenen Eintrag korrigieren ja, fremden nein", fbDarfOp({typ: "aendern", id: "ERNA-1"}) && !fbDarfOp({typ: "aendern", id: fremd.ID}));
    window.__alerts = [];
    const nein = await fbAendern({typ: "loeschen", id: fremd.ID});
    pruef("Erntehelfer: fremden Eintrag löschen abgelehnt", nein === false && fbArbeiten().some(a => a.ID === fremd.ID) && window.__alerts.length === 1);
    fbBearbeiten(fremd.ID);
    pruef("Erntehelfer: fremder Eintrag öffnet gar nicht", !$fb("fbDialog").open);
    // Liste: Erntehelfer sieht nur die eigenen Einträge – nirgends die der anderen
    {
      const liste = () => [...$fb("fbListeBody").querySelectorAll("[data-id]")].map(x => x.dataset.id);
      const alleJahre = () => { $fb("fbFilterJahr").value = ""; $fb("fbSuche").value = ""; fbListeFilter = "alle"; fbRenderListe(); };
      navigiere("feld-liste"); await warte(200); alleJahre();
      pruef("Erntehelfer: Liste zeigt nur den eigenen Eintrag", liste().join() === "ERNA-1" && fbArbeiten().length > 5, liste().slice(0, 6).join());
      pruef("Erntehelfer: Zähler, Mandanten und Tätigkeiten im Filter nur aus eigenen", /^Nur deine Einträge · 1 Eintrag/.test($fb("fbListeInfo").textContent) && $fb("fbChips").querySelector("small").textContent === "1"
        && $fb("fbFilterMandant").options.length === 2 && $fb("fbFilterTaetigkeit").options.length === 2 && !$fb("fbAltNotizen").children.length, $fb("fbListeInfo").textContent);
      $fb("fbSuche").value = fremd["Tätigkeit"] === "Mähen" ? fremd.ID : fremd["Tätigkeit"]; fbRenderListe();
      pruef("Erntehelfer: Suche findet keine fremden", !liste().length);
      alleJahre();
      pruef("Erntehelfer: Doku-Reiter weg, auch nicht über die Adresse", weg($fb("fbTabDoku")) && (fbZeigeTab("doku"), fbTab !== "doku"), fbTab);
      fbZeigeTab("auswertung"); $fb("fbAwWer").value = "alle"; fbRenderAuswertung();
      const aw = $fb("fbAwInhalt").innerText;
      pruef("Erntehelfer: Auswahl zeigt „meine Arbeiten“, keine fremden Namen, Kachel „Arbeiten eingetragen“", [...$fb("fbAwPerson").options].map(o => o.textContent).join() === "meine Arbeiten" && /Arbeiten eingetragen/.test($fb("fbAwInhalt").innerText) && !/nicht abgerechnet/.test($fb("fbAwInhalt").querySelector(".fb-kacheln").innerText));
      pruef("Erntehelfer: Auswertung nur mit eigenen Arbeiten", /Mähen/.test(aw) && !fbArbeiten().some(a => a["Tätigkeit"] && a["Tätigkeit"] !== "Mähen" && !fbIstNotiz(a) && new RegExp("^" + a["Tätigkeit"] + "\\b", "m").test(aw.replace(/Mais gesät|z\. B\..*/g, ""))), aw.slice(0, 300));
      fbRenderStartKarte();
      pruef("Erntehelfer: Startseite nennt nur eigene", /^1 eigene/.test(document.querySelector('.home-card[href="#feld"] small').textContent), document.querySelector('.home-card[href="#feld"] small').textContent);
      // über das Formular eingetragen: gehört fest zum Zugang, auch wenn der Name später geändert wird
      fbZeigeTab("eintragen"); fbFormularLeeren(); const f = $fb("fbForm").elements;
      f["Datum"].value = fbHeuteIso(); f["Mandant"].value = "Eigen"; f["Tätigkeit"].value = "Schwadern"; f["Menge"].value = "3"; f["Einheit"].value = "ha";
      $fb("fbForm").requestSubmit(); await bis(() => fbArbeiten().some(a => a["Tätigkeit"] === "Schwadern" && a["Erfasst von"] === "Erna Test") && !fbOps.length);
      const neu = fbArbeiten().find(a => a["Tätigkeit"] === "Schwadern" && a["Erfasst von"] === "Erna Test");
      pruef("Eintrag trägt Name und feste Nummer des Zugangs", neu && neu["Erfasst von ID"] === hsZugang.nutzer.id, JSON.stringify(neu));
      const name = hsZugang.nutzer.name; hsZugang.nutzer.name = "Erna Neuname";
      pruef("Umbenannt: eigener Eintrag bleibt sichtbar und änderbar", fbSichtbar().some(a => a.ID === neu.ID) && fbDarfEintrag(neu));
      hsZugang.nutzer.name = name;
      pruef("Gleicher Name, anderer Zugang: zählt nicht als eigener", !fbEigenerEintrag({...neu, "Erfasst von ID": "jemand-anders"}));
      fbZeigeTab("liste"); alleJahre();
      pruef("Neuer eigener Eintrag steht in der Liste", liste().includes(neu.ID) && liste().length === 2, liste().join());
      // Rolle, die nur ansehen darf: auch nicht die ganze Liste
      const echt = hsZugang.rechte; hsZugang.rechte = {...echt, feld: "ansehen"};
      pruef("Nur „ansehen“: keine fremden Einträge", fbSichtbar().length === 2 && !darf("feldAlles"));
      hsZugang.rechte = {...echt, reErstellen: true}; rechteAnwenden();
      pruef("Wer Rechnungen macht, sieht alle; fremde Einträge nur zum Ansehen", fbSichtbar().length === fbArbeiten().length && (fbBearbeiten(fremd.ID), /ansehen/.test(document.getElementById("fbDialogTitel").textContent) && document.querySelector("#fbDialog input").disabled));
      $fb("fbDialog").close(); hsZugang.rechte = echt; rechteAnwenden();
      await fbAendern({typ: "loeschen", id: neu.ID});
    }
    fehler = ""; try { await fbSofort({typ: "rechnung", firma: "Testhof", mandant: "Muster", datum: fbHeuteIso(), positionen: [{frei: true, text: "x", menge: 1, preis: 1}]}); } catch(e) { fehler = e.message; }
    pruef("Erntehelfer: Rechnung erstellen abgelehnt", /darf deine Rolle nicht/.test(fehler), fehler);
    const g = await ghAnfrage({aktion: "speichern", fach: "herde", daten: {x: 1}});
    pruef("Erntehelfer: Kuhliste schreiben – Konten-Dienst lehnt ab", g.keinRecht && !g.ok, JSON.stringify(g));
    pruef("Erntehelfer: Anleitungen nur lesen", anlAngemeldet() && !anlKannBearbeiten());
    // Zuchtplanung gesperrt: Schloss, Hinweis, keine Kuhliste auf dem Gerät
    {
      pruef("Erntehelfer: Zuchtplanung gesperrt, Kuhliste vom Gerät gelöscht", hsZugang.rechte.zucht === "gesperrt" && !darf("zuchtSehen") && !herde && !localStorage.getItem(HERDE_KEY));
      const g = await ghAnfrage({aktion: "laden", fach: "herde"});
      pruef("Erntehelfer: Konten-Dienst gibt die Kuhliste nicht heraus", !g.ok && g.keinRecht, JSON.stringify(g));
      navigiere("start"); history.replaceState(null, "", "#start");
      const link = document.querySelector('.appnav-item[data-view="zucht"]');
      pruef("Erntehelfer: Menüpunkt Zuchtplanung bleibt sichtbar, mit Schloss", !weg(link) && getComputedStyle(link, "::after").content.includes("🔒") && getComputedStyle(document.querySelector('.home-card[href="#besamung"] .home-card-pfeil'), "::after").content.includes("🔒"));
      document.querySelectorAll(".kurz-meldung").forEach(e => e.remove());
      link.click(); await warte(100);
      const m = document.querySelector(".kurz-meldung");
      pruef("Erntehelfer: Antippen → nur „nicht verfügbar“ (ohne „noch“), bleibt auf der Startseite", m && /Zuchtplanung ist nicht verfügbar/.test(m.textContent) && !/noch/.test(m.textContent) && !/Berechtigung|darf/.test(m.textContent) && location.hash === "#start" && document.getElementById("viewZucht").hidden, m && m.textContent);
      document.querySelector('.home-card[href="#bullen"]').click(); await warte(100);
      pruef("Erntehelfer: Karte Bullensuche ebenso", location.hash === "#start" && document.getElementById("viewZucht").hidden);
      location.hash = "#besamung"; await warte(300);
      pruef("Erntehelfer: direkte Adresse #besamung führt zur Startseite", location.hash === "#start" && document.getElementById("viewZucht").hidden, location.hash);
      pruef("Erntehelfer: Startseite ohne „Kuhliste verbinden“", !/Kuhliste verbinden/.test(document.getElementById("homeHinweise").innerText));
    }
    window.__alerts = []; const selbstVorher = JSON.stringify(bsSettings.selbst || {});
    if (herde){ const k = [...einteilen().map.keys()][0]; recUmstellen(k); }
    pruef("Erntehelfer: Holstein/Fleischrasse umstellen abgelehnt", JSON.stringify(bsSettings.selbst || {}) === selbstVorher && (!herde || window.__alerts.length === 1));
    const ernaToken = hsZugang.gh;
    // Konten-Dienst verlangt eine neuere App → großer Hinweis, niemand wird abgemeldet, nichts geht verloren
    {
      await fetch("http://127.0.0.1:8782/__min/99");
      await fbAendern({typ: "neu", eintrag: {ID: "ALT-1", Datum: fbHeuteIso(), Mandant: "Eigen", "Tätigkeit": "Mähen", ...fbErfasser()}});
      const h = document.getElementById("neustartHinweis");
      pruef("Zu alte App: „Bitte App neu starten“ erscheint", h && /Bitte App neu starten/.test(h.innerText) && !!h.querySelector("[data-neustart]") && document.querySelectorAll("#neustartHinweis").length === 1);
      pruef("Zu alte App: weiter angemeldet, Eintrag wartet auf dem Gerät", !!hsZugang && hsZugang.gh === ernaToken && fbOps.some(o => o.eintrag && o.eintrag.ID === "ALT-1") && /ALT-1/.test(localStorage.getItem(FB_OPS_KEY) || ""));
      if (h) h.remove();
      $fb("fbText").value = "angefangen"; appVeraltet(426);
      pruef("Mit angefangenem Text: „Erst fertig eintragen“ möglich", !!document.querySelector("[data-neustart-zu]"));
      document.querySelector("[data-neustart-zu]").click(); pruef("Hinweis lässt sich dann schließen", !document.getElementById("neustartHinweis") && $fb("fbText").value === "angefangen");
      $fb("fbText").value = "";
      await fetch("http://127.0.0.1:8782/__min/3"); clearTimeout(fbSync.nochmal);
      await fbSync();
      pruef("Nach dem Update: wartender Eintrag wird übertragen", !fbOps.length && fbArbeiten().some(a => a.ID === "ALT-1" && !a.__wartet) && !document.getElementById("neustartHinweis"), fbStatus.text);
      await fbAendern({typ: "loeschen", id: "ALT-1"});
    }
    // 5) Feldmanager: Rechnung erstellen, aber alte nicht sehen
    await anmelden("Felix Feld", "Rose-Turm-Kohl-55");
    pruef("Feldmanager: Zuchtplanung ansehen (kein Schloss), Kuhliste kommt", darf("zuchtSehen") && !darf("zucht") && (await ghAnfrage({aktion: "laden", fach: "herde"})).ok);
    fbZeigeTab("liste"); $fb("fbFilterJahr").value = ""; $fb("fbSuche").value = ""; fbListeFilter = "alle"; fbRenderListe();
    pruef("Feldmanager: sieht die ganze Liste mit allen Einträgen", $fb("fbListeBody").querySelectorAll("[data-id]").length === fbArbeiten().length && fbArbeiten().length > 5 && !weg($fb("fbTabDoku")) && !/Nur deine/.test($fb("fbListeInfo").textContent), $fb("fbListeInfo").textContent);
    {
      pruef("Stammdaten: mit „Rechnung erstellen“ sichtbar und änderbar", !weg($fb("fbTabStamm")) && fbTabErlaubt("stamm") && fbDarfOp({typ: "firma"}) && fbDarfOp({typ: "mandant"}));
      const echt = hsZugang.rechte; hsZugang.rechte = {...echt, feld: "aendern", reErstellen: false}; rechteAnwenden();
      pruef("Stammdaten: Feld „ändern“ OHNE „Rechnung erstellen“ → Reiter weg, nichts änderbar", weg($fb("fbTabStamm")) && !fbTabErlaubt("stamm") && !fbDarfOp({typ: "firma"}) && !fbDarfOp({typ: "mandant"}) && !fbDarfOp({typ: "standardpreise"}) && fbDarfOp({typ: "neu"}));
      hsZugang.rechte = echt; rechteAnwenden();
    }
    const erg = await fbSofort({typ: "rechnung", firma: "Testhof", mandant: "Muster", datum: fbHeuteIso(), positionen: [{frei: true, text: "Kalb Testverkauf", menge: 1, preis: 300, mwst: 7}]});
    pruef("Feldmanager: Rechnung erstellt (für PDF vollständig da)", erg && erg.nr && erg.brutto === 321, JSON.stringify(erg).slice(0, 200));
    pruef("Feldmanager: neue Rechnung danach verschlossen, nichts lesbar auf dem Gerät",
      fbDaten.rechnungen.length === reVorher + 1 && fbDaten.rechnungen.every(r => r._box) && !/Kalb Testverkauf/.test(localStorage.getItem("poolehof-feldbuch-daten-v2") || ""));
    const nummern = fbDaten.rechnungen.filter(r => r.Firma === "Testhof").map(r => r["Rechnungs-Nr."]);
    pruef("Feldmanager: Nummer fortlaufend, nicht doppelt", new Set(nummern).size === nummern.length && nummern.includes(erg.nr));
    window.__alerts = []; fbGespeicherteRechnungZeigen(erg.nr, "Testhof");
    pruef("Feldmanager: gespeicherte Rechnung öffnen abgelehnt", /ansehen darf deine Rolle nicht/.test(window.__alerts.join()), window.__alerts.join());
    fehler = ""; try { await fbSofort({typ: "storno", nr: erg.nr, firma: "Testhof"}); } catch(e) { fehler = e.message; }
    pruef("Feldmanager: Storno abgelehnt", /darf deine Rolle nicht/.test(fehler), fehler);
    // 6) Betriebsleiter: sieht alle Rechnungen, keine Technik, keine Verwaltung
    await anmelden("Berta Leitung", "Igel-Hase-Reh-23");
    const neuR = fbDaten.rechnungen.find(r => r["Rechnungs-Nr."] === erg.nr && r.Firma === "Testhof");
    pruef("Betriebsleiter: sieht alle Rechnungen inkl. der neuen", fbDaten.rechnungen.every(r => !r._box) && neuR && neuR.Brutto === 321 && /Kalb/.test(JSON.stringify(neuR.Positionen)), JSON.stringify(neuR || {}).slice(0, 150));
    pruef("Betriebsleiter: keine Technik, keine Mitarbeiter-Verwaltung", !darf("technik") && !darf("verwalten") && weg(document.getElementById("einstSicherung")) && document.getElementById("einstTeamKarte").hidden
      && weg(document.querySelector("#viewEinstellungen .nur-technik")));
    await fbSofort({typ: "bezahlt", nr: erg.nr, firma: "Testhof", datum: fbHeuteIso()});
    pruef("Betriebsleiter: Rechnung als bezahlt markieren", fbDaten.rechnungen.find(r => r["Rechnungs-Nr."] === erg.nr).Bezahlt === fbHeuteIso());
    // 7) Admin schaltet Erntehelfer ab → sofort raus
    await anmelden("Julian Test", "Traktor-Wiese-Kalb-42");
    await bis(() => teamDaten);
    const e2 = teamDaten.nutzer.find(n => n.name === "Erna Test");
    const ab = await kontoAbruf("/verwaltung/nutzer", {methode: "POST", token: hsZugang.gh, daten: {id: e2.id, name: e2.name, rolle: e2.rolle, aktiv: false}});
    const ich = await kontoAbruf("/ich", {token: ernaToken});
    pruef("Abgeschalteter Erntehelfer ist sofort abgemeldet", ab.j.ok && ich.status === 401);
    // 8) Gerät mit Hof-Passwort bekommt die Rechnungs-Schlüssel
    hsAbmelden(); await hsAnmelden("test-4711");
    await bis(() => fertig() && hsZugang.rechnung && fbDaten && fbDaten.rechnungen.every(r => !r._box));
    pruef("Hof-Passwort: Rechnungen weiter lesbar (Schlüssel vom Konten-Dienst)", !hsZugang.konto && fbDaten.rechnungen.length === reVorher + 1 && fbDaten.rechnungen.every(r => !r._box));
    navigiere("einstellungen"); teamEingerichtet = null; renderEinstellungen();
    await bis(() => document.getElementById("teamWechsel"));
    pruef("Hof-Passwort nach Einrichtung: Hinweis „Zu meinem Zugang wechseln“", !!document.getElementById("teamWechsel"));
    fehler = ""; try { await hsAnmelden("falsch", "Felix Feld"); } catch(e) { fehler = e.message; }
    pruef("Falsches Passwort mit Namen → klare Meldung", /falsch/.test(fehler) && !hsZugang.konto, fehler);
  });
  await schritt("Hof-Passwort abgeschafft", async () => {
    // Gerät noch mit dem alten Hof-Passwort angemeldet, mit einem noch nicht übertragenen Eintrag
    const bis = async (bed, n = 100) => { for (let i = 0; i < n && !bed(); i++) await warte(150); return bed(); };
    if (!hsZugang || hsZugang.konto){ hsAbmelden(); await hsAnmelden("test-4711"); }
    await bis(() => fbStatus.zustand === "ok" && !fbSyncLaeuft);
    fbOps.push({typ: "neu", zeit: fbJetztText(), eintrag: {ID: "HOF-RETTUNG-1", Datum: fbHeuteIso(), Mandant: "Eigen", "Tätigkeit": "Walzen", Menge: "4", Einheit: "ha"}});
    lsSchreiben(FB_OPS_KEY, fbOps);
    hsZugang = {...hsZugang, gh: "alter-widerrufener-schluessel"}; hsSpeichereZugang();   // Schlüssel inzwischen gelöscht
    hofPwAn = false;
    await hofAbloesen();
    pruef("Altes Hof-Passwort-Gerät wird abgemeldet, mit Hinweis", !hsZugang && /Hof-Passwort gilt nicht mehr/.test(hsStatus.text || ""), hsStatus.text);
    pruef("Nicht übertragener Eintrag gerettet", /HOF-RETTUNG-1/.test(lsLesen(FB_GERETTET_KEY) || ""));
    let fehler = ""; try { await hsAnmelden("test-4711", ""); } catch(e) { fehler = e.message; }
    pruef("Anmelden mit Hof-Passwort (Name leer) → klare Meldung", /Namen eintragen/.test(fehler) && !hsZugang, fehler);
    fehler = ""; try { await hsAnmelden("test-4711", "Poolehof"); } catch(e) { fehler = e.message; }
    pruef("Name „Poolehof“ → klare Meldung", /gibt es als Namen nicht mehr/.test(fehler) && !hsZugang, fehler);
    navigiere("einstellungen"); renderEinstellungen();
    pruef("Anmeldeseite erwähnt das Hof-Passwort nicht mehr", !/Hof-Passwort: Name leer/.test(document.getElementById("einstZugang").innerText));
    await hsAnmelden("Traktor-Wiese-Kalb-42", "Julian Test");
    await bis(() => fbArbeiten().some(a => a.ID === "HOF-RETTUNG-1") && !fbOps.length && !fbSyncLaeuft);
    pruef("Nach Anmeldung mit eigenem Namen: geretteter Eintrag nachgetragen und gespeichert", fbArbeiten().some(a => a.ID === "HOF-RETTUNG-1") && !fbOps.length && !lsLesen(FB_GERETTET_KEY));
    // Admin: Sicherung + neuer GitHub-Schlüssel direkt eingeben
    navigiere("einstellungen"); teamDaten = null; renderEinstellungen();
    await bis(() => document.getElementById("teamSichern"));
    document.getElementById("teamSichern").click();
    await bis(() => /✓/.test(document.getElementById("teamSichernMeldung").textContent));
    pruef("„Jetzt sichern“ klappt", /✓/.test(document.getElementById("teamSichernMeldung").textContent), document.getElementById("teamSichernMeldung").textContent);
    document.getElementById("teamGhPw").value = "test-schluessel";
    document.getElementById("teamGithub").requestSubmit();
    await bis(() => /✓|Nicht/.test(document.getElementById("teamGhMeldung").textContent));
    pruef("Neuen GitHub-Schlüssel direkt eingeben", /✓/.test(document.getElementById("teamGhMeldung").textContent), document.getElementById("teamGhMeldung").textContent);
    hofPwAn = true;
  });
  return erg;
})()
