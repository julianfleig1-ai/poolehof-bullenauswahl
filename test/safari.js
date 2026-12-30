// iPhone-Test: die App mit Safaris Browser-Kern (WebKit) wie auf einem iPhone 13 bedienen.
// Nur erfundene Daten, lokaler Nachbau von GitHub (test/github_attrappe.js). Aufruf: zsh test/safari.sh
const path = require("path");
const { webkit, devices } = require(path.join(__dirname, ".werkzeuge", "pw", "node_modules", "playwright"));
const URL = "http://127.0.0.1:8777/index.html?github=http://127.0.0.1:8781&githubzugang=http://127.0.0.1:8781/zugang.json&anlrepo=test/anleitungen&konten=http://127.0.0.1:8782";
const erg = [];
const pruef = (name, ok, info = "") => erg.push({ name, ok: !!ok, info: ok ? "" : String(info).slice(0, 200) });
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await webkit.launch();
  const fehler = [];
  for (const [geraet, opt] of [["iPhone", devices["iPhone 13"]], ["Mac-Safari", { viewport: { width: 1280, height: 860 } }]]) {
    const ctx = await browser.newContext({ ...opt, locale: "de-DE", timezoneId: "Europe/Berlin" });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => fehler.push(geraet + ": " + e.message));
    page.on("dialog", (d) => d.accept());
    const js = (f, ...a) => page.evaluate(f, ...a);
    const breitOk = async (wo) => { const w = await js(() => [document.documentElement.scrollWidth, innerWidth]); pruef(`${geraet}: ${wo} ragt nicht über den Rand`, w[0] <= w[1] + 1, w.join(" > ")); };

    await page.goto(URL + "#start", { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => typeof navigiere === "function" && typeof fbSofort === "function", null, { timeout: 30000 }); await warte(1500);
    pruef(`${geraet}: Startseite`, await js(() => !document.getElementById("viewStart").hidden));
    await breitOk("Start");
    if (geraet === "iPhone") {
      const abgeschnitten = await js(() => [...document.querySelectorAll(".appnav-item span")].filter((s) => s.scrollWidth > s.clientWidth + 1).map((s) => s.textContent));
      pruef("iPhone: Leiste unten vollständig lesbar", !abgeschnitten.length, abgeschnitten.join(","));
      await js(() => { location.hash = "#anleitungen"; }); await warte(800);
      pruef("iPhone: Anleitungen ohne Anmeldung nur Hinweis", /nur für Mitarbeiter/.test(await js(() => document.getElementById("anlInhalt").innerText)));
      // Anmelden über das Formular (Test-Passwort nur für den Nachbau)
      await js(() => { location.hash = "#einstellungen"; }); await warte(500);
      await page.fill("#einstPasswort", "test-4711");
      await page.click('#einstForm button[type="submit"]');
      await page.waitForFunction(() => hsZugang && fbStatus.zustand === "ok", null, { timeout: 30000 }).catch(() => {});
      pruef("iPhone: Anmelden (kein Fehler bei fehlendem Passwort-Speicher)", await js(() => !!hsZugang && fbStatus.zustand === "ok"));
      // erfundene Feldbuch-Daten
      await js(async () => {
        await fbSofort({ typ: "import", daten: { ...fbLeer(), firmen: [{ Firma: "Testhof", Inhaber: "Max Muster", "Straße": "Weg 1", "PLZ Ort": "12345 Testdorf", Steuernummer: "12/345/67890", IBAN: "DE02120300000000202051", Telefon: "0700 1", "E-Mail": "hof@example.com", "Letzte Rechnungs-Nr.": "" }],
          mandanten: [...fbLeer().mandanten, { Kurzname: "Muster", Name: "Hof Muster", "Straße": "Feldweg 2", "PLZ Ort": "12345 Testdorf", "E-Mail": "m@example.com" }],
          standardpreise: [{ "Tätigkeit": "Zuchtkalb", Einheit: "Stk", "Preis (€)": 350, "MwSt (%)": 7 }],
          feldarbeiten: [{ ID: "S-1", Datum: "2026-05-02", Mandant: "Muster", "Tätigkeit": "Mähen", Menge: "3", Einheit: "ha", Rechnung: "", "Prüfen": "" }] } });
      });
    }
    for (const tab of ["eintragen", "liste", "rechnung", "auswertung", "doku", "stamm"]) {
      await js((t) => { location.hash = "#feld-" + t; }, tab); await warte(500);
      if (geraet === "iPhone") await breitOk("Feldbuch " + tab);
    }
    if (geraet === "iPhone") {
      pruef("iPhone: Liste zeigt die Feldarbeit", /Mähen/.test(await js(() => { fbZeigeTab("liste"); return document.getElementById("fbListeBody").innerText; })));
      // Rechnung aus Feldarbeiten: Zeitraum, Diesel, eigene Position, langer Text
      await js(() => { location.hash = "#feld-rechnung"; fbZeigeTab("rechnung"); }); await warte(400);
      await page.click('[data-remodus="feld"]'); await page.click('#fbRePositionen [data-zr="an"]'); await page.click('#fbRePositionen [data-diesel="an"]'); await page.click("#fbReEigen"); await warte(300);
      pruef("iPhone: eigene Position zeigt Vorschläge", await js(() => !!document.querySelector("#fbRePositionen .fb-eigen .fb-vorschlag button")));
      await page.click('#fbRePositionen .fb-eigen .fb-vorschlag button:has-text("Anfahrt")');
      pruef("iPhone: Vorschlag angetippt", (await page.inputValue("#fbRePositionen .fb-eigen textarea")) === "Anfahrt");
      await page.fill("#fbRePositionen tr[data-id] textarea", "Mähen Grünland mit Frontmähwerk und Heckmähwerk einschließlich Aufbereiter, Schlag Hinterfeld beim Aussiedlerhof"); await warte(200);
      pruef("iPhone: langer Name ganz zu sehen", await js(() => { const t = document.querySelector("#fbRePositionen tr[data-id] textarea"); return t.offsetHeight > 60 && t.scrollHeight <= t.offsetHeight + 1; }));
      pruef("iPhone: keine Eingabe überlappt", await js(() => { const f = [...document.querySelectorAll("#fbRePositionen .table-scroll input:not([type=checkbox]), #fbRePositionen .table-scroll textarea, #fbRePositionen .table-scroll button")].map((e) => e.getBoundingClientRect()).filter((r) => r.width); return !f.some((a, i) => f.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)); }));
      await breitOk("Rechnung mit Zeitraum und Diesel");
      await js(() => { const tr = document.querySelector("#fbRePositionen tr[data-id]"); [["menge", "1200"], ["preis", "12,5"]].forEach(([k, v]) => { const f = tr.querySelector(`[data-k="${k}"]`); f.value = v; f.dispatchEvent(new Event("input", { bubbles: true })); }); });
      pruef("iPhone: Betrag 15.000,00 € ganz zu sehen", await js(() => { const b = document.querySelector("#fbRePositionen [data-betrag]"), k = document.querySelector("#fbRePositionen .table-scroll"); return /15\.000,00/.test(b.textContent) && b.scrollWidth <= b.clientWidth + 1 && k.scrollWidth <= k.clientWidth + 1; }));
      await js(() => { fbRe.positionen = {}; fbRe.eigene = []; fbRenderRechnung(); });
      // freie Rechnung mit PDF
      await js(() => { location.hash = "#feld-rechnung"; fbZeigeTab("rechnung"); }); await warte(400);
      await page.click('[data-remodus="frei"]');
      await page.selectOption("#fbFrKunde", "Muster"); await warte(300);
      await page.fill('#fbFrPositionen tr[data-i="0"] [data-k="text"]', "Zuchtkalb"); await warte(200);
      pruef("iPhone: Artikel füllt Preis aus", (await page.inputValue('#fbFrPositionen tr[data-i="0"] [data-k="preis"]')) === "350");
      await breitOk("freie Rechnung");
      await page.click("#fbFrErstellen");
      await page.waitForFunction(() => !document.getElementById("rechnungDruck").hidden, null, { timeout: 20000 }).catch(() => {});
      pruef("iPhone: Rechnung erstellt und angezeigt", await js(() => !document.getElementById("rechnungDruck").hidden && fbDaten.rechnungen.length === 1));
      await breitOk("Rechnungsansicht");
      const t0 = Date.now();
      await page.waitForFunction(() => !/vorbereitet/.test(document.querySelector("[data-re-pdf]").textContent), null, { timeout: 120000 }).catch(() => {});
      console.log("  (PDF in Safari: " + Math.round((Date.now() - t0) / 1000) + " s)");
      const pdfKnopf = await js(() => document.querySelector("[data-re-pdf]").textContent);
      pruef("iPhone: PDF wird erzeugt (Safari)", !/nochmal|vorbereitet/.test(pdfKnopf), pdfKnopf + " " + (await js(() => document.getElementById("rePdfHinweis").innerText)));
      await js(() => document.getElementById("reZu").click());
      // Anleitungen mit Fotos
      await js(() => { location.hash = "#anleitung-guelle-kanal"; }); await warte(2500);
      pruef("iPhone: Anleitung mit Schritten", (await js(() => document.querySelectorAll(".anl-schritt").length)) > 0);
      const foto = await js(() => { const i = document.querySelector("#anlInhalt img[data-anlbild]"); return i ? [i.src.slice(0, 5), i.naturalWidth] : null; });
      pruef("iPhone: Foto aus privatem Fach geladen", foto && foto[0] === "blob:" && foto[1] > 0, JSON.stringify(foto));
      await breitOk("Anleitung");
      await page.click(".anl-schritt"); await warte(100);
      pruef("iPhone: Abhaken per Antippen", (await js(() => document.querySelectorAll(".anl-schritt.erledigt").length)) === 1);
      await js(() => { location.hash = "#besamung"; }); await warte(600);
      await breitOk("Holstein/Fleischrasse");
      await js(() => { location.hash = "#bullen"; }); await warte(800);
      await breitOk("Bullensuche");
      // Neustart der App: Bullen im Tank müssen sofort angezeigt werden (Fehler 14.12.: „Im Tank: 0“)
      await js(() => { const e = ladeBsSettings(); e.tank = [{id: "h-TESTBULLE", name: "Testbulle", firma: "von Hand", werte: {ptam: 1200, scs: 2.8, dpr: 0.5, ptat: 1}, sce: null, vater: "", mv: ""}]; e.stand = new Date().toISOString();
        localStorage.setItem(BS_SETTINGS_KEY, JSON.stringify(e)); });
      await js(() => { location.hash = "#besamung"; }); await page.reload({ waitUntil: "domcontentloaded" }); await page.waitForFunction(() => typeof tank === "function", null, { timeout: 30000 }); await warte(800);
      const imTank = await js(() => [document.getElementById("tankAnzahl").textContent, document.getElementById("tankKurz").textContent, tank().length]);
      pruef("iPhone: nach Neustart zeigt der Tank seine Bullen", imTank[0] === String(imTank[2]) && imTank[2] >= 1 && /Testbulle/.test(imTank[1]), JSON.stringify(imTank));
      // Bullennamen antippen → Passungs-Fenster passt aufs Handy und rollt
      // erst den Abgleich nach dem Neustart abwarten – sonst kann er die Testliste mitten im Antippen ersetzen
      await page.waitForFunction(() => /^(ok|fehler|getrennt)$/.test(hsStatus.zustand), null, { timeout: 30000 }).catch(() => {}); await warte(300);
      const kuhDa = await js(() => {
        // erfundene Kuhliste (20 Tiere), zwei erfundene Bullen
        const header = ["Ohrmarke", "Stall", "Lakt", "Vater", "MV", "PTAM", "SCS", "DPR", "PTAT"];
        const rows = Array.from({length: 20}, (_, i) => ["DE08123" + (45600 + i), String(100 + i), String(i % 4), "VaterX", "VaterY", String(400 + i * 70), String(2.7 + (i % 5) * 0.08), String(-1.5 + (i % 6) * 0.5), String(0.2 + (i % 4) * 0.4)]);
        herde = {datei: "Test", hochgeladen: new Date().toISOString(), header, rows, mapping: {ohr: 0, stall: 1, lakt: 2, vater: 3, mv: 4, ptam: 5, scs: 6, dpr: 7, ptat: 8}};
        const b = tank()[0]; bsSettings.tank = [b, {...b, id: "h-ZWEITER", name: "Zweiter Testbulle", werte: {ptam: 2200, scs: 3.1, dpr: -1.5, ptat: 0.2}}];
        werteAus(); const k = document.querySelector("[data-paar-kuh]"); if (!k) return false; k.scrollIntoView({block: "center", inline: "center"}); return true; });
      if (kuhDa){
        await page.click("[data-paar-kuh]"); await warte(300);
        const f = await js(() => { const d = document.getElementById("bullDialog"), r = d.getBoundingClientRect(); return {offen: d.open, breit: r.width > 250 && r.height > 200 && r.left >= 0 && r.right <= innerWidth + 1, quer: d.scrollWidth <= d.clientWidth + 1, alt: !!d.querySelector(".paar-alt"), n: d.querySelectorAll(".crit-check").length}; });
        pruef("iPhone: Bullenname antippen → Passung mit Alternative, nichts abgeschnitten", f.offen && f.breit && f.quer && f.alt && f.n >= 1, JSON.stringify(f));
        await js(() => { document.getElementById("bullDialog").close(); document.querySelector("[data-hl-umstellen]").scrollIntoView({block: "center", inline: "center"}); });
        const hoVor = await js(() => einteilen().st.ho);
        await page.click("[data-hl-umstellen]"); await warte(300);
        const u = await js(() => { const k = document.querySelector("[data-hl-umstellen]"); return {ho: einteilen().st.ho, strich: !!k.querySelector("s"), text: k.innerText, gespeichert: Object.keys(ladeBsSettings().selbst).length, breit: document.documentElement.scrollWidth <= innerWidth + 1}; });
        pruef("iPhone: Holstein antippen → umgestellt, Quote bleibt, gespeichert", u.ho === hoVor && u.strich && /selbst gewählt/.test(u.text) && u.gespeichert === 1 && u.breit, JSON.stringify(u));
      } else pruef("iPhone: Bullenname antippen → Passung mit Alternative, nichts abgeschnitten", false, "keine Bullenempfehlung in der Testliste");
      // Persönliche Zugänge (erfundene Namen/Passwörter, nur Nachbau)
      await js(() => fetch("http://127.0.0.1:8782/__zuruecksetzen"));
      await js(() => teamEinrichten("Chef Test", "Traktor-Wiese-Kalb-42"));
      await page.waitForFunction(() => hsZugang && hsZugang.konto && fbStatus.zustand === "ok" && !fbSyncLaeuft, null, { timeout: 30000 }).catch(() => {});
      pruef("iPhone: Mitarbeiter-Zugänge eingerichtet (Admin)", await js(() => !!(hsZugang.konto && darf("verwalten") && hsZugang.rechnung.priv && fbDaten.rechnungen.every(r => !r._box))));
      await js(() => { location.hash = "#einstellungen"; }); await page.waitForSelector("#teamNeu", { timeout: 15000 }).catch(() => {});
      await breitOk("Mitarbeiter-Menü");
      await page.click("#teamNeu"); await page.fill('#teamForm [name="name"]', "Ernte Test"); await page.selectOption('#teamForm [name="rolle"]', "erntehelfer");
      await page.fill('#teamForm [name="pw"]', "Hafer-Ente-Brot-31"); await page.selectOption('#teamForm [name="anstellung"]', "kurzfristig");
      await breitOk("Mitarbeiter bearbeiten");
      await page.click('#teamForm button[type="submit"]');
      await page.waitForFunction(() => teamDaten && teamDaten.nutzer.length === 2, null, { timeout: 15000 }).catch(() => {});
      pruef("iPhone: Mitarbeiter angelegt", await js(() => !!(teamDaten && teamDaten.nutzer.some(n => n.name === "Ernte Test" && n.akteKlar.anstellung === "kurzfristig"))));
      await js(() => { hsAbmelden(); location.hash = "#einstellungen"; }); await warte(500);
      await page.fill("#einstName", "Ernte Test"); await page.fill("#einstPasswort", "Hafer-Ente-Brot-31");
      await page.click('#einstForm button[type="submit"]');
      await page.waitForFunction(() => hsZugang && hsZugang.konto && fbStatus.zustand === "ok" && !fbSyncLaeuft, null, { timeout: 30000 }).catch(() => {});
      const eh = await js(() => ({konto: !!(hsZugang && hsZugang.konto), feld: rechte().feld, zu: fbDaten.rechnungen.length > 0 && fbDaten.rechnungen.every(r => r._box),
        klar: /"Brutto"/.test(localStorage.getItem("poolehof-feldbuch-daten-v2") || ""), tabRe: getComputedStyle(document.getElementById("fbTabRechnung")).display}));
      pruef("iPhone: Erntehelfer meldet sich mit Name + Passwort an, Rechnungen verschlossen", eh.konto && eh.feld === "eintragen" && eh.zu && !eh.klar && eh.tabRe === "none", JSON.stringify(eh));
      await breitOk("Einstellungen als Erntehelfer");
    }
    await ctx.close();
  }
  pruef("Keine versteckten Fehler in Safari", !fehler.length, fehler.join(" | "));
  await browser.close();
  const nok = erg.filter((e) => !e.ok);
  nok.forEach((e) => console.log("  ✗", e.name, "→", e.info));
  console.log(`Safari: ${erg.length - nok.length} bestanden, ${nok.length} fehlgeschlagen`);
  process.exit(nok.length ? 1 : 0);
})().catch((e) => { console.log("Safari: ABSTURZ", e.message); process.exit(1); });
