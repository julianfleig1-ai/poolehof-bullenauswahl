// Erzeugt erfundene Rechnungen über die App (lokale Attrappe) und gibt die E-Rechnungen (XML) zurück
(async () => {
  const warte = ms => new Promise(r => setTimeout(r, ms));
  localStorage.clear();
  await hsAnmelden("test-4711");
  for (let i = 0; i < 40 && fbStatus.zustand !== "ok"; i++) await warte(200);
  await fbSofort({typ: "import", daten: fbLeer()});
  const firma = {Firma: "Testhof Muster GbR", Inhaber: "Max Mustermann", "Straße": "Hofweg 2", "PLZ Ort": "12345 Testdorf", Steuernummer: "12345/67890", "USt-IdNr.": "",
                 Bank: "Testbank", IBAN: "DE02120300000000202051", BIC: "BYLADEM1001", Telefon: "+49 7000 12345", "E-Mail": "hof@example.com", "Hinweis auf Rechnung": "", "Grund Steuerbefreiung": "Steuerfreie Leistung (Testgrund)", "Letzte Rechnungs-Nr.": ""};
  await fbAendern({typ: "firma", felder: firma});
  await fbAendern({typ: "firma", felder: {...firma, Firma: "Pauschal Hof", "USt-IdNr.": "DE123456789", "Hinweis auf Rechnung": "Durchschnittssatz für land- und forstwirtschaftliche Betriebe nach § 24 UStG"}});
  await fbAendern({typ: "mandant", mandant: {Kurzname: "Nagel", Name: "Klaus Nagel & Söhne <Test>", "Andere Namen": "", "Straße": "Weg 1", "PLZ Ort": "11111 Ort", "E-Mail": "nagel@example.com", Notiz: ""}});
  const neu = (ID, Datum, T, Kultur, Menge, Einheit) => fbAendern({typ: "neu", eintrag: {ID, Datum, Mandant: "Nagel", "Tätigkeit": T, Kultur, Menge, Einheit, Stunden: "", Rechnung: "", "Prüfen": ""}});
  await neu("E1", "2026-05-02", "Säen", "Mais", "10", "ha"); await neu("E2", "2026-05-09", "Düngen", "Mais", "10", "ha");
  await neu("E3", "2026-06-01", "Mähen", "Grünland", "3,5", "h"); await neu("E4", "2026-06-01", "Gülle fahren", "", "60", "m³");
  await neu("E5", "2026-07-01", "Pressen", "Stroh", "44", "Ballen"); await neu("E6", "2026-07-02", "Beratung", "", "1", "pauschal");
  const xmls = [];
  const re = async (firmaName, positionen, name) => {
    const r = await fbSofort({typ: "rechnung", firma: firmaName, mandant: "Nagel", datum: "2026-10-26", positionen});
    xmls.push({name, fehlt: fbERechnungFehlt(r.firma, r.mandant, r.positionen), xml: fbXRechnungXml(r), brutto: r.brutto});
  };
  await re("Testhof Muster GbR", [{id: "E1", datum: "2026-05-02", text: "Säen Mais", menge: 10, einheit: "ha", preis: 60, mwst: 7},
                                  {id: "E2", datum: "2026-05-09", text: "Düngen Mais (KAS 2 dt/ha)", menge: 10, einheit: "ha", preis: 25.5, mwst: 19}], "1-gemischt-7-19");
  await re("Pauschal Hof", [{id: "E3", datum: "2026-06-01", text: "Mähen Grünland", menge: 3.5, einheit: "h", preis: 70, mwst: 7.8},
                            {id: "E4", datum: "2026-06-01", text: "Gülle fahren", menge: 60, einheit: "m³", preis: 2.15, mwst: 7.8}], "2-pauschal-7,8");
  await re("Testhof Muster GbR", [{id: "E5", datum: "2026-07-01", text: "Pressen Stroh <Rundballen> & Netz", menge: 44, einheit: "Ballen", preis: 6.333, mwst: 19},
                                  {id: "E6", datum: "2026-07-02", text: "Beratung", menge: 1, einheit: "pauschal", preis: 50, mwst: 0}], "3-mit-0-prozent");
  // Zeitraum, mehrzeiliger Text, Diesel einzeln, Einheiten ohne amtlichen Code, Einzelpreis mit 3 Stellen, Text wie aus dem Formular
  await neu("E7", "2026-08-05", "Mähen", "Grünland", "12,5", "ha");
  await re("Testhof Muster GbR", [{id: "E7", datum: "2026-08-01", bis: "2026-08-31", text: "Mähen Grünland, Hinterfeld mit Frontmähwerk und Heckmähwerk einschließlich Aufbereiter, drei Schnitte\nDritter Schnitt mit <Zusatz> & Schwaden", menge: 12.5, einheit: "ha", preis: 48, mwst: 19},
                                  {id: "diesel-E7", frei: true, datum: "2026-08-01", bis: "2026-08-31", text: "Dieselkraftstoff für Mähen Grünland, Hinterfeld", menge: 62.5, einheit: "l", preis: 1.459, mwst: 19},
                                  {id: "eigen-1", frei: true, datum: "2026-09-02", text: "Mist streuen\nDieselverbrauch: 18 l (im Preis enthalten)", menge: 7, einheit: "Wagen", preis: 35, mwst: 19},
                                  {id: "eigen-2", frei: true, datum: "2026-09-02", text: "Netzbindung für Rundballen", menge: 1200, einheit: "Ballen", preis: 0.85, mwst: 19}], "10-zeitraum-diesel-eigene");
  // KG mit USt-IdNr. und Handelsregister-Hinweis; große Menge, Einzelpreis mit 6 Stellen, Zeitraum, Zusatzzeilen
  await fbAendern({typ: "firma", felder: {...firma, Firma: "Prüf Energie KG", Steuernummer: "", "USt-IdNr.": "DE 123 456 789", "Hinweis auf Rechnung": "Sitz Testdorf, Amtsgericht Teststadt, HRA 00000"}});
  // Einzelfirma: der Inhaber gehört zum vollen Namen
  await fbAendern({typ: "firma", felder: {...firma, Firma: "Prüfhof", BIC: ""}});
  for (const [fa, nr, preis] of [["Prüf Energie KG", "11-kg-ust-id-biogas", 0.4], ["Prüfhof", "12-einzelfirma-preis-6-stellen", 0.123456]]){
    const r = await fbSofort({typ: "rechnung", firma: fa, mandant: "Nagel", datum: "2026-10-31", quelle: "frei",
      positionen: [{id: "frei-0", frei: true, datum: "2026-10-01", bis: "2026-10-31", text: "Biogas Oktober 2026\nZertifiziert nach: TEST-EU/DE-000/Z00000001\nab 27.09.2026: TEST-EU/DE-000/Z00000002", menge: 60000, einheit: "cbm", preis, mwst: 19},
                   {id: "frei-1", frei: true, datum: "2026-10-01", bis: "2026-10-31", text: "Güllenutzung, 34 cbm/Tag", menge: 1020, einheit: "cbm", preis: 4, mwst: 19}]});
    xmls.push({name: nr, fehlt: fbERechnungFehlt(r.firma, r.mandant, r.positionen), xml: fbXRechnungXml(r), brutto: r.brutto});
  }
  // Freie Rechnung (Tierverkauf, ohne Feldbuch)
  {
    const r = await fbSofort({typ: "rechnung", firma: "Pauschal Hof", mandant: "Nagel", datum: "2026-10-27", quelle: "frei",
      positionen: [{id: "frei-0", frei: true, datum: "2026-10-20", text: "Zuchtkalb weiblich (DE 08 000 00000)", menge: 2, einheit: "Stk", preis: 350, mwst: 7.8},
                   {id: "frei-1", frei: true, datum: "2026-10-20", text: "Transport", menge: 1, einheit: "pauschal", preis: 40, mwst: 7.8}]});
    xmls.push({name: "5-freie-rechnung", fehlt: fbERechnungFehlt(r.firma, r.mandant, r.positionen), xml: fbXRechnungXml(r), brutto: r.brutto});
  }
  // Storno der ersten Rechnung → Stornorechnung (Belegart 381) mit Verweis auf die Originalrechnung
  const st = await fbSofort({typ: "storno", nr: "2026-001", firma: "Testhof Muster GbR", datum: "2026-10-27"});
  const beleg = fbBelegAusSpeicher(fbDaten.rechnungen.find(x => x["Rechnungs-Nr."] === st.nr && x.Firma === st.firma));
  xmls.push({name: "4-stornorechnung", fehlt: fbERechnungFehlt(beleg.firma, beleg.mandant, beleg.positionen), xml: fbXRechnungXml(beleg), brutto: -beleg.brutto});
  // Lieferant (erfunden) für Gutschriften: wir kaufen bei ihm ein
  await fbAendern({typ: "mandant", mandant: {Kurzname: "Huber", Name: "Hans Huber", "Andere Namen": "", "Straße": "Feldweg 9", "PLZ Ort": "22222 Anderort", "E-Mail": "huber@example.com", Telefon: "+49 7000 999", Steuernummer: "99999/11111", Notiz: ""}});
  // Gutschrift (Belegart 389): Lieferant pauschalierender Landwirt, 7,8 %
  {
    const r = await fbSofort({typ: "rechnung", art: "gutschrift", lieferant: {steuer: "99999/11111", iban: "DE89 3704 0044 0532 0130 00"}, firma: "Testhof Muster GbR", mandant: "Huber", datum: "2026-10-28", quelle: "frei",
      positionen: [{id: "frei-0", frei: true, datum: "2026-09-15", text: "Silomais ab Feld", menge: 4.2, einheit: "ha", preis: 1450, mwst: 7.8},
                   {id: "frei-1", frei: true, datum: "2026-09-15", text: "Häckseln", menge: 4.2, einheit: "ha", preis: 180, mwst: 7.8}]});
    xmls.push({name: "6-gutschrift-389", fehlt: fbEGutschriftFehlt(r.firma, r.mandant), xml: fbXRechnungXml(r), brutto: r.brutto, nr: r.nr});
  }
  // Gutschrift mit USt-IdNr. und 19 % – danach storniert (Storno-Gutschrift 381)
  {
    const r = await fbSofort({typ: "rechnung", art: "gutschrift", lieferant: {steuer: "DE 987 654 321", iban: "DE02120300000000202051"}, firma: "Testhof Muster GbR", mandant: "Huber", datum: "2026-10-29", quelle: "frei",
      positionen: [{id: "frei-0", frei: true, datum: "2026-10-01", text: "Lohnarbeit Grubbern", menge: 6, einheit: "ha", preis: 40, mwst: 19}]});
    xmls.push({name: "7-gutschrift-ust-id", fehlt: fbEGutschriftFehlt(r.firma, r.mandant), xml: fbXRechnungXml(r), brutto: r.brutto, nr: r.nr});
    const st2 = await fbSofort({typ: "storno", nr: r.nr, firma: "Testhof Muster GbR", datum: "2026-10-30"});
    const b2 = fbBelegAusSpeicher(fbDaten.rechnungen.find(x => x["Rechnungs-Nr."] === st2.nr && x.Firma === st2.firma));
    xmls.push({name: "8-storno-gutschrift", fehlt: fbEGutschriftFehlt(b2.firma, b2.mandant), xml: fbXRechnungXml(b2), brutto: -b2.brutto, nr: st2.nr});
  }
  // Rechnungskorrektur (381) zu einer Rechnung: ein Teil zurück
  {
    const r = await fbSofort({typ: "rechnung", art: "korrektur", bezug: "2026-002", firma: "Pauschal Hof", mandant: "Nagel", datum: "2026-10-30", quelle: "frei",
      positionen: [{id: "frei-0", frei: true, datum: "2026-06-01", text: "Mähen Grünland – 0,5 h zu viel berechnet", menge: 0.5, einheit: "h", preis: 70, mwst: 7.8}]});
    xmls.push({name: "9-rechnungskorrektur-381", fehlt: fbERechnungFehlt(r.firma, r.mandant, r.positionen), xml: fbXRechnungXml(r), brutto: -r.brutto, nr: r.nr});
  }
  return xmls;
})()
