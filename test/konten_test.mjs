// Prüft den Konten-Dienst (cloudflare/konten.js) direkt – mit nachgebautem D1 und nachgebautem GitHub (Port 8781 muss laufen).
// Nur erfundene Testdaten. Ausgabe: "Konten-Prüfungen: x/y bestanden"
import crypto from "node:crypto";
import worker from "../cloudflare/konten.js";
import {testUmgebung} from "./konten_server.mjs";

const env = testUmgebung();
const HER = "http://127.0.0.1:8777";
let ok = 0, alle = 0;
const pruefe = (name, bed, info) => { alle++; if (bed) ok++; console.log(`${bed ? "✓" : "✗"} ${name}${bed ? "" : "  → " + JSON.stringify(info ?? "").slice(0, 300)}`); };
const hex = () => crypto.randomBytes(32).toString("hex");
const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");
async function rufe(pfad, {methode = "GET", daten, token, kopf = {}} = {}){
  const h = {Origin: HER, "X-App-Stufe": "3", ...kopf};
  if (token) h.Authorization = "Bearer " + token;
  if (daten !== undefined) h["Content-Type"] = "application/json";
  const r = await worker.fetch(new Request("https://konten.test" + pfad, {method: methode, headers: h, body: daten === undefined ? undefined : JSON.stringify(daten)}), env);
  let j = null; const t = await r.text(); try { j = JSON.parse(t); } catch(e) { j = t; }
  return {status: r.status, j, kopf: r.headers};
}
const b64 = (t) => Buffer.from(t).toString("base64");

await fetch("http://127.0.0.1:8781/?leeren=1");
let r = await rufe("/status");
pruefe("Anfangs nicht eingerichtet", r.status === 200 && r.j.eingerichtet === false, r);
pruefe("CORS: erlaubte Herkunft", r.kopf.get("access-control-allow-origin") === HER);
r = await rufe("/status", {kopf: {Origin: "https://boese.example"}});
pruefe("CORS: fremde Seite bekommt keine Freigabe", !r.kopf.get("access-control-allow-origin"));

const adminAuth = hex(), aes = Buffer.alloc(32, 3).toString("base64");
const einr = {github: "test-schluessel", name: "Julian Test", pruefwert: sha(adminAuth), aes, rechnung: {pub: "PUB-TEST", priv: "PRIV-TEST"}};
r = await rufe("/einrichten", {methode: "POST", daten: {...einr, github: "falsch"}});
pruefe("Einrichten mit falschem Hof-Schlüssel abgelehnt", r.status === 403, r);
r = await rufe("/einrichten", {methode: "POST", daten: einr});
pruefe("Einrichten klappt, Admin angemeldet", r.status === 200 && r.j.token && r.j.rechte.verwalten && r.j.aes === aes && r.j.rechnung.priv === "PRIV-TEST", r);
const admin = r.j.token;
r = await rufe("/einrichten", {methode: "POST", daten: einr});
pruefe("Zweites Einrichten geht nicht", r.status === 409, r);
r = await rufe("/status");
pruefe("Jetzt eingerichtet", r.j.eingerichtet === true);

r = await rufe("/anmelden", {methode: "POST", daten: {name: "  julian   test ", auth: adminAuth}});
pruefe("Anmelden (Groß/klein, Leerzeichen egal)", r.status === 200 && r.j.nutzer.name === "Julian Test", r);
r = await rufe("/anmelden", {methode: "POST", daten: {name: "Julian Test", auth: hex()}});
pruefe("Falsches Passwort → 401", r.status === 401 && /falsch/.test(r.j.fehler), r);

// Alte App-Versionen bekommen nichts mehr, nur „Bitte App neu starten“ – werden aber NICHT abgemeldet
for (const [was, stufe] of [["ohne Angabe", ""], ["Stufe 2", "2"], ["Unsinn", "abc"]]){
  for (const pfad of ["/ich", "/gh/repos/test/daten/contents/feldbuch.json", "/verwaltung"]){
    r = await rufe(pfad, {token: admin, kopf: {"X-App-Stufe": stufe}});
    pruefe(`Alte App (${was}) ${pfad}: 426, keine Daten`, r.status === 426 && /Bitte App neu starten/.test(r.j.message) && r.j.fehler === r.j.message && !r.j.aes && !r.j.content, r);
  }
}
r = await rufe("/anmelden", {methode: "POST", daten: {name: "Julian Test", auth: adminAuth}, kopf: {"X-App-Stufe": ""}});
pruefe("Alte App: Anmelden bringt die Meldung", r.status === 426 && /neu starten/.test(r.j.fehler) && !r.j.token, r);
r = await rufe("/status", {kopf: {"X-App-Stufe": ""}});
pruefe("Alte App: /status geht weiter", r.status === 200);
r = await rufe("/ich", {token: admin});
pruefe("Danach mit neuer App: noch angemeldet", r.status === 200 && r.j.ok, r);
r = await worker.fetch(new Request("https://konten.test/ich", {method: "OPTIONS", headers: {Origin: HER}}), env);
pruefe("CORS erlaubt X-App-Stufe", /X-App-Stufe/.test(r.headers.get("access-control-allow-headers")));
r = await worker.fetch(new Request("https://konten.test/ich", {headers: {Origin: HER, Authorization: "Bearer " + admin}}), {...env, MIN_APP: undefined});
pruefe("Ohne MIN_APP bleibt alles wie bisher", r.status === 200);

// Mitarbeiter anlegen
const ernaAuth = hex(), fmAuth = hex(), blAuth = hex();
r = await rufe("/verwaltung/nutzer", {methode: "POST", token: admin, daten: {name: "Erna Test", rolle: "erntehelfer", pruefwert: sha(ernaAuth), akte: "VERSCHLUESSELT"}});
pruefe("Erntehelfer angelegt", r.status === 200 && r.j.id, r);
const ernaId = r.j.id;
r = await rufe("/verwaltung/nutzer", {methode: "POST", token: admin, daten: {name: "erna test", rolle: "aushilfe", pruefwert: sha(hex())}});
pruefe("Doppelter Name abgelehnt", r.status === 409, r);
r = await rufe("/verwaltung/nutzer", {methode: "POST", token: admin, daten: {name: "Ohne Passwort", rolle: "aushilfe"}});
pruefe("Neuer Mitarbeiter ohne Passwort abgelehnt", r.status === 400, r);
r = await rufe("/verwaltung/nutzer", {methode: "POST", token: admin, daten: {name: "Poolehof", rolle: "aushilfe", pruefwert: sha(hex())}});
pruefe("Name „Poolehof“ reserviert", r.status === 400, r);
r = await rufe("/verwaltung/nutzer", {methode: "POST", token: admin, daten: {name: "Felix Feld", rolle: "feldmanager", pruefwert: sha(fmAuth)}});
pruefe("Feldmanager angelegt", r.status === 200, r);
r = await rufe("/verwaltung/nutzer", {methode: "POST", token: admin, daten: {name: "Berta Leitung", rolle: "betriebsleiter", pruefwert: sha(blAuth)}});
pruefe("Betriebsleiter angelegt", r.status === 200, r);

r = await rufe("/anmelden", {methode: "POST", daten: {name: "Erna Test", auth: ernaAuth}});
pruefe("Erntehelfer: Rechte + Datenschlüssel, aber KEIN privater Rechnungsschlüssel",
  r.status === 200 && r.j.rechte.feld === "eintragen" && r.j.rechte.zucht === "gesperrt" && r.j.rechte.anl === "ansehen" && !r.j.rechte.verwalten
  && r.j.aes === aes && r.j.rechnung.pub === "PUB-TEST" && r.j.rechnung.priv === null && r.j.repo === "test/daten", r);
let erna = r.j.token;
r = await rufe("/anmelden", {methode: "POST", daten: {name: "Felix Feld", auth: fmAuth}});
const fm = r.j.token;
pruefe("Feldmanager: Rechnung erstellen ja, ansehen nein", r.j.rechte.reErstellen && !r.j.rechte.reAnsehen && r.j.rechnung.priv === null && r.j.rechte.zucht === "ansehen", r);
r = await rufe("/anmelden", {methode: "POST", daten: {name: "Berta Leitung", auth: blAuth}});
const bl = r.j.token;
pruefe("Betriebsleiter: sieht Rechnungen, keine Verwaltung, keine Technik", r.j.rechte.reAnsehen && r.j.rechnung.priv === "PRIV-TEST" && !r.j.rechte.verwalten && !r.j.rechte.technik, r);

// Torwächter vor GitHub
const put = (datei, token, sha, inhalt = "{}") => rufe("/gh/repos/test/daten/contents/" + datei, {methode: "PUT", token, daten: {message: "Test", content: b64(inhalt), ...(sha ? {sha} : {})}});
r = await rufe("/gh/repos/test/daten/contents/herde.json", {token: erna});
pruefe("Erntehelfer (Zuchtplanung gesperrt) bekommt die Kuhliste nicht", r.status === 403 && r.j.keinRecht && r.j.gesperrt && !/Berechtigung/.test(r.j.fehler), r);
pruefe("Erntehelfer: Rolle hat Zuchtplanung „gesperrt“", (await rufe("/ich", {token: erna})).j.rechte.zucht === "gesperrt");
r = await put("herde.json", erna);
pruefe("Erntehelfer darf Kuhliste NICHT schreiben", r.status === 403 && r.j.keinRecht, r);
r = await put("feldbuch.json", erna);
pruefe("Erntehelfer darf Feldbuch schreiben (eintragen) – Name im Verlauf", (r.status === 201 || r.status === 200) && /– Erna Test$/.test(r.j.commit.message), r);
const fbSha = r.j.content && r.j.content.sha;
r = await put("herde.json", fm);
pruefe("Feldmanager darf Kuhliste nicht schreiben", r.status === 403, r);
r = await put("herde.json", bl, undefined, '{"kuehe":1}');
pruefe("Betriebsleiter darf Kuhliste schreiben", r.status === 201 || r.status === 200, r);
const herdeSha = r.j.content && r.j.content.sha;
r = await rufe("/gh/repos/test/daten/git/blobs/" + herdeSha, {token: erna});
pruefe("Erntehelfer: Kuhliste auch nicht über den Umweg „blob“", r.status === 403, r);
r = await rufe("/gh/repos/test/daten/git/blobs/" + herdeSha, {token: fm});
pruefe("Feldmanager (ansehen) bekommt die Kuhliste", r.status === 200, r);
r = await rufe("/gh/repos/test/anleitungen/contents/daten.json", {methode: "PUT", token: erna, daten: {message: "x", content: b64("{}")}});
pruefe("Erntehelfer darf Anleitungen nicht ändern", r.status === 403, r);
r = await rufe("/gh/repos/test/anleitungen/contents/daten.json", {token: erna});
pruefe("Erntehelfer darf Anleitungen lesen", r.status === 200, r);
r = await rufe("/gh/repos/test/daten/contents/README.md", {token: admin});
pruefe("Andere Dateien gesperrt (auch für Admin)", r.status === 404 && r.j.keinRecht, r);
r = await rufe("/gh/repos/test/anleitungen/contents/bilder/x%2F..%2F..%2Fdaten.json", {token: admin});
pruefe("Versteckter Pfad (%2F) gesperrt", r.status === 404 && r.j.keinRecht, r);
r = await rufe("/gh/../verwaltung", {token: erna});
pruefe("Umweg über .. landet nicht in der Verwaltung", r.status === 403, r);
r = await rufe("/gh/repos/test/daten/contents/herde.json", {methode: "DELETE", token: admin});
pruefe("Löschen über den Dienst geht nicht", r.status === 405 || r.status === 404, r);
r = await rufe("/gh/repos/test/daten/git/blobs/" + "a".repeat(40), {token: admin});
pruefe("Alter/fremder Stand (blob) gesperrt", r.status === 403, r);
r = await rufe("/gh/repos/test/daten/git/blobs/" + fbSha, {token: erna});
pruefe("Aktueller Stand (blob) erlaubt", r.status === 200, r);
r = await rufe("/gh/repos/test/daten/contents/herde.json");
pruefe("Ohne Anmeldung → 401", r.status === 401 && r.j.sitzungUngueltig, r);
r = await rufe("/gh/repos/test/daten/contents/herde.json", {token: "erfunden"});
pruefe("Erfundene Sitzung → 401", r.status === 401, r);
await fetch("http://127.0.0.1:8781/?schluesselweg=1");
r = await rufe("/gh/repos/test/daten/contents/feldbuch.json", {token: erna});
await fetch("http://127.0.0.1:8781/?schluesselweg=0");
pruefe("Abgelaufener GitHub-Schlüssel → klare Meldung", r.status === 502 && r.j.schluesselUngueltig, r);

// Verwaltung nur für Admin
r = await rufe("/verwaltung", {token: bl});
pruefe("Betriebsleiter: keine Mitarbeiter-Verwaltung", r.status === 403, r);
r = await rufe("/verwaltung", {token: admin});
pruefe("Admin sieht Mitarbeiter + Rollen", r.status === 200 && r.j.nutzer.length === 4 && r.j.rollen.length === 7 && r.j.nutzer.find(x => x.name === "Erna Test").akte === "VERSCHLUESSELT", r);
const rollen = r.j.rollen;

// Rechte ändern
const neu = rollen.map(x => x.id === "erntehelfer" ? {...x, rechte: {...x.rechte, anl: "aendern"}} : x.id === "betriebsleiter" ? {...x, rechte: {...x.rechte, verwalten: true}} : x);
r = await rufe("/verwaltung/rollen", {methode: "POST", token: admin, daten: {rollen: neu}});
pruefe("Rechte geändert", r.status === 200, r);
r = await rufe("/ich", {token: erna});
pruefe("Neue Rechte gelten sofort", r.j.rechte.anl === "aendern", r);
r = await rufe("/ich", {token: bl});
pruefe("Verwalten bleibt nur beim Admin", r.j.rechte.verwalten === false, r);
r = await rufe("/verwaltung/rollen", {methode: "POST", token: admin, daten: {rollen: neu.filter(x => x.id !== "erntehelfer")}});
pruefe("Rolle, die noch jemand hat, nicht löschbar", r.status === 409, r);
r = await rufe("/verwaltung/rollen", {methode: "POST", token: admin, daten: {rollen: [...neu, {name: "Praktikant", rechte: {feld: "ansehen"}}]}});
pruefe("Neue Rolle angelegt", r.status === 200 && r.j.rollen.some(x => x.name === "Praktikant" && x.rechte.feld === "ansehen"), r);

// Abschalten / Passwort neu
r = await rufe("/verwaltung/nutzer", {methode: "POST", token: admin, daten: {id: ernaId, name: "Erna Test", rolle: "erntehelfer", aktiv: false}});
pruefe("Erntehelfer abgeschaltet", r.status === 200, r);
r = await rufe("/ich", {token: erna});
pruefe("Abgeschaltet → sofort abgemeldet", r.status === 401 && r.j.sitzungUngueltig, r);
r = await rufe("/anmelden", {methode: "POST", daten: {name: "Erna Test", auth: ernaAuth}});
pruefe("Abgeschaltet → Anmelden mit Hinweis abgelehnt", r.status === 401 && /abgeschaltet/.test(r.j.fehler), r);
r = await rufe("/verwaltung/nutzer", {methode: "POST", token: admin, daten: {id: ernaId, name: "Erna Test", rolle: "erntehelfer", aktiv: true}});
r = await rufe("/anmelden", {methode: "POST", daten: {name: "Erna Test", auth: ernaAuth}});
pruefe("Wieder eingeschaltet → Anmelden geht", r.status === 200, r);
erna = r.j.token;
const ernaNeu = hex();
r = await rufe("/verwaltung/nutzer", {methode: "POST", token: admin, daten: {id: ernaId, name: "Erna Test", rolle: "erntehelfer", pruefwert: sha(ernaNeu)}});
r = await rufe("/ich", {token: erna});
pruefe("Neues Passwort → alte Geräte abgemeldet", r.status === 401, r);
r = await rufe("/anmelden", {methode: "POST", daten: {name: "Erna Test", auth: ernaNeu}});
pruefe("Mit neuem Passwort anmelden", r.status === 200, r);
erna = r.j.token;
r = await rufe("/verwaltung/nutzer", {methode: "POST", token: admin, daten: {id: ernaId, name: "Erna Neu", rolle: "erntehelfer"}});
pruefe("Umbenennen ohne neues Passwort abgelehnt", r.status === 400, r);
const meinId = (await rufe("/verwaltung", {token: admin})).j.ich;
r = await rufe("/verwaltung/nutzer", {methode: "POST", token: admin, daten: {id: meinId, name: "Julian Test", rolle: "betriebsleiter"}});
pruefe("Letzter Admin kann sich nicht selbst herabstufen", r.status === 400, r);
r = await rufe("/verwaltung/loeschen", {methode: "POST", token: admin, daten: {id: meinId}});
pruefe("Eigenen Zugang löschen geht nicht", r.status === 400, r);

// eigenes Passwort ändern
const ernaDritt = hex();
r = await rufe("/passwort", {methode: "POST", token: erna, daten: {auth: hex(), pruefwert: sha(ernaDritt)}});
pruefe("Eigenes Passwort: falsches altes abgelehnt", r.status === 400, r);
r = await rufe("/passwort", {methode: "POST", token: erna, daten: {auth: ernaNeu, pruefwert: sha(ernaDritt)}});
pruefe("Eigenes Passwort geändert", r.status === 200, r);
r = await rufe("/ich", {token: erna});
pruefe("Eigenes Gerät bleibt angemeldet", r.status === 200, r);

// Hof-Passwort-Geräte
r = await rufe("/hof", {methode: "POST", daten: {github: "test-schluessel"}});
pruefe("Hof-Passwort-Gerät bekommt Rechnungsschlüssel", r.status === 200 && r.j.rechnung.priv === "PRIV-TEST", r);
r = await rufe("/hof", {methode: "POST", daten: {github: "falsch"}});
pruefe("Ohne gültigen Hof-Schlüssel nichts", r.status === 403, r);

// Sperre nach vielen Fehlversuchen
for (let i = 0; i < 10; i++) r = await rufe("/anmelden", {methode: "POST", daten: {name: "Felix Feld", auth: hex()}});
r = await rufe("/anmelden", {methode: "POST", daten: {name: "Felix Feld", auth: fmAuth}});
pruefe("Nach 10 Fehlversuchen 15 Minuten gesperrt (auch mit richtigem Passwort)", r.status === 429, r);
r = await rufe("/anmelden", {methode: "POST", daten: {name: "Berta Leitung", auth: blAuth}});
pruefe("Andere sind nicht gesperrt", r.status === 200, r);

// Löschen + Abmelden
r = await rufe("/abmelden", {methode: "POST", token: bl});
r = await rufe("/ich", {token: bl});
pruefe("Abmelden beendet die Sitzung", r.status === 401, r);
r = await rufe("/verwaltung/loeschen", {methode: "POST", token: admin, daten: {id: ernaId}});
r = await rufe("/ich", {token: erna});
pruefe("Gelöschter Mitarbeiter abgemeldet", r.status === 401, r);
// Passwort-Kopie zum Nachschauen (für den Admin; nie bei Admins)
r = await rufe("/anmelden", {methode: "POST", daten: {name: "Julian Test", auth: adminAuth}}); const ad2 = r.j.token;
const pwAuth = hex();
r = await rufe("/verwaltung/nutzer", {methode: "POST", token: ad2, daten: {name: "Paula Pw", rolle: "aushilfe", pruefwert: sha(pwAuth), pw: "KOPIE-1"}});
const paula = r.j.id;
r = await rufe("/verwaltung", {token: ad2});
pruefe("Passwort-Kopie wird dem Admin ausgeliefert", r.j.nutzer.find(n => n.id === paula).pw === "KOPIE-1", r.j.nutzer);
r = await rufe("/verwaltung/nutzer", {methode: "POST", token: ad2, daten: {id: paula, name: "Paula Pw", rolle: "aushilfe", aktiv: true}});
r = await rufe("/verwaltung", {token: ad2});
pruefe("Speichern ohne neues Passwort lässt die Kopie stehen", r.j.nutzer.find(n => n.id === paula).pw === "KOPIE-1");
r = await rufe("/anmelden", {methode: "POST", daten: {name: "Paula Pw", auth: pwAuth}}); const paulaTok = r.j.token;
const pwAuth2 = hex();
r = await rufe("/passwort", {methode: "POST", token: paulaTok, daten: {auth: pwAuth, pruefwert: sha(pwAuth2), pw: "KOPIE-2"}});
r = await rufe("/verwaltung", {token: ad2});
pruefe("Eigenes Passwort geändert → Kopie aktuell", r.j.nutzer.find(n => n.id === paula).pw === "KOPIE-2", r.j.nutzer);
r = await rufe("/verwaltung", {token: paulaTok});
pruefe("Mitarbeiter sehen keine Passwörter (keine Verwaltung)", r.status === 403, r.status);
r = await rufe("/verwaltung/nutzer", {methode: "POST", token: ad2, daten: {id: paula, name: "Paula Pw", rolle: "aushilfe", aktiv: true, pruefwert: sha(hex())}});
r = await rufe("/verwaltung", {token: ad2});
pruefe("Neues Passwort ohne Kopie → alte Kopie gelöscht", r.j.nutzer.find(n => n.id === paula).pw === null);
r = await rufe("/verwaltung/nutzer", {methode: "POST", token: ad2, daten: {id: paula, name: "Paula Pw", rolle: "admin", aktiv: true, pruefwert: sha(hex()), pw: "KOPIE-3"}});
r = await rufe("/verwaltung", {token: ad2});
pruefe("Admins: nie eine Passwort-Kopie", r.j.nutzer.find(n => n.id === paula).pw === null && r.j.nutzer.filter(n => n.rolle === "admin").every(n => !n.pw));
await rufe("/verwaltung/loeschen", {methode: "POST", token: ad2, daten: {id: paula}});

// Nächtliche Konten-Sicherung ins Daten-Fach (verschlüsselt mit dem Hof-Datenschlüssel)
const ghHole = async (f) => { const r = await fetch("http://127.0.0.1:8781/repos/test/daten/contents/" + f, {headers: {Authorization: "Bearer test-schluessel"}}); return r.status === 200 ? r.json() : null; };
const oeffne = async (umschlag) => {
  const key = await crypto.webcrypto.subtle.importKey("raw", Buffer.from(aes, "base64"), "AES-GCM", false, ["decrypt"]);
  const gz = Buffer.from(await crypto.webcrypto.subtle.decrypt({name: "AES-GCM", iv: Buffer.from(umschlag.iv, "base64")}, key, Buffer.from(umschlag.daten, "base64")));
  return JSON.parse((await import("node:zlib")).gunzipSync(gz).toString());
};
r = await rufe("/verwaltung/sichern", {methode: "POST", token: ad2});
let datei = await ghHole("kontensicherung.json");
let umschl = datei && JSON.parse(Buffer.from(datei.content, "base64").toString());
let inh = umschl && await oeffne(umschl).catch(e => ({fehler: e.message}));
pruefe("Konten-Sicherung im Daten-Fach, mit Hof-Schlüssel lesbar (Nutzer, Rollen, Rechnungs-Schlüssel)",
  r.status === 200 && r.j.ok && inh && inh.nutzer.some(n => n.name === "Julian Test") && inh.rollen.length >= 7 && inh.rechnung.priv === "PRIV-TEST", {r: r.j, inh});
pruefe("Sicherung: nichts im Klartext", datei && !Buffer.from(datei.content, "base64").toString().includes("Julian") && !Buffer.from(datei.content, "base64").toString().includes("PRIV-TEST"));
r = await rufe("/verwaltung/sichern", {methode: "POST", token: ad2});
pruefe("Unverändert → keine neue Sicherung", r.j.ok && r.j.unveraendert, r.j);
r = await rufe("/verwaltung", {token: ad2});
pruefe("Verwaltung zeigt Stand der Sicherung", !!r.j.sicherungStand);
await rufe("/verwaltung/nutzer", {methode: "POST", token: ad2, daten: {name: "Neu Nachts", rolle: "erntehelfer", pruefwert: sha(hex())}});
let warte = []; await worker.scheduled({}, env, {waitUntil: p => warte.push(p)}); await Promise.all(warte);
inh = await oeffne(JSON.parse(Buffer.from((await ghHole("kontensicherung.json")).content, "base64").toString()));
pruefe("Zeitplan (nachts) sichert Änderungen", inh.nutzer.some(n => n.name === "Neu Nachts"));
r = await rufe("/verwaltung/sichern", {methode: "POST", token: paulaTok});
pruefe("Sichern nur für den Admin", r.status === 401 || r.status === 403, r.status);

// Neuer GitHub-Schlüssel muss in beide Fächer schreiben dürfen
r = await rufe("/verwaltung/github", {methode: "POST", token: ad2, daten: {github: "falsch"}});
pruefe("Ungültiger neuer GitHub-Schlüssel abgelehnt", r.status === 400, r);
r = await rufe("/verwaltung/github", {methode: "POST", token: ad2, daten: {github: "test-schluessel"}});
pruefe("Gültiger GitHub-Schlüssel angenommen", r.status === 200 && r.j.ok, r);

// Sitzung, die ein halbes Jahr nicht benutzt wurde, gilt nicht mehr
r = await rufe("/anmelden", {methode: "POST", daten: {name: "Julian Test", auth: adminAuth}}); const altTok = r.j.token;
env.DB._db.prepare("UPDATE sitzungen SET zuletzt = ? WHERE hash = ?").run(new Date(Date.now() - 200 * 86400000).toISOString(), sha(altTok));
r = await rufe("/ich", {token: altTok});
pruefe("Sitzung nach 180 Tagen ohne Nutzung abgelaufen", r.status === 401, r.status);

// Durchprobieren vieler Namen von einer Adresse → Adresse gesperrt
let letzte;
for (let i = 0; i < 31; i++) letzte = await rufe("/anmelden", {methode: "POST", kopf: {"CF-Connecting-IP": "203.0.113.9"}, daten: {name: "Rater " + i, auth: hex()}});
pruefe("Viele Fehlversuche von einer Adresse → gesperrt", letzte.status === 429 && /diesem Netz/.test(letzte.j.fehler), letzte);
r = await rufe("/anmelden", {methode: "POST", kopf: {"CF-Connecting-IP": "203.0.113.9"}, daten: {name: "Julian Test", auth: adminAuth}});
pruefe("Gesperrte Adresse: auch richtiges Passwort wartet", r.status === 429);
r = await rufe("/anmelden", {methode: "POST", kopf: {"CF-Connecting-IP": "198.51.100.7"}, daten: {name: "Julian Test", auth: adminAuth}});
pruefe("Andere Adresse nicht betroffen", r.status === 200);

// Im Speicher steht kein Passwort, kein Schlüssel im Klartext
const roh = JSON.stringify(env.DB._db.prepare("SELECT * FROM einstellungen").all()) + JSON.stringify(env.DB._db.prepare("SELECT * FROM nutzer").all());
pruefe("D1: GitHub-Schlüssel, Datenschlüssel, privater Rechnungsschlüssel nur verschlüsselt", !roh.includes("test-schluessel") && !roh.includes(aes) && !roh.includes("PRIV-TEST") && !roh.includes(adminAuth), roh.slice(0, 200));

await fetch("http://127.0.0.1:8781/?leeren=1");
console.log(`Konten-Prüfungen: ${ok}/${alle} bestanden`);
process.exit(ok === alle ? 0 : 1);
