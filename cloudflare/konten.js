// ======================================================================
// Poolehof-Konten (Cloudflare Worker + D1)
//
// Persönliche Zugänge für Mitarbeiter: Name + Passwort, Rolle, Rechte.
// Der Worker ist der Torwächter vor dem privaten GitHub-Fach: Er hält den
// GitHub-Schlüssel des Hofs (verschlüsselt in D1), prüft bei jeder Anfrage,
// ob der angemeldete Mitarbeiter die Datei lesen bzw. schreiben darf, und
// reicht sie erst dann an GitHub weiter. Mitarbeiter bekommen den
// GitHub-Schlüssel nie zu sehen.
//
// Passwörter: Der Browser leitet aus Name + Passwort per PBKDF2 (600.000
// Runden) einen Anmelde-Wert ab. Hier liegt davon nur die SHA-256-Prüfsumme –
// das Passwort selbst kommt nie hier an.
//
// Die Daten selbst (Kuhliste, Feldbuch) sind im Browser verschlüsselt; der
// Worker sieht nie Klartext. Rechnungen sind zusätzlich einzeln mit einem
// Rechnungs-Schlüsselpaar verschlüsselt: Wer Rechnungen erstellen darf,
// bekommt nur den öffentlichen Teil, wer sie ansehen darf, auch den privaten.
//
// Passwort zum Nachschauen: Für Mitarbeiter (nie für Admins) legt der Browser zusätzlich eine mit dem
// Hof-Datenschlüssel verschlüsselte Kopie ab (Spalte pw). Der Worker kann sie nicht lesen; nur die
// Verwaltung (Admin) bekommt sie ausgeliefert.
//
// Umgebung: DB (D1), GEHEIM (Secret, 32 Byte base64), DATEN_REPO, ANL_REPO,
// GITHUB_API (Standard https://api.github.com), ORIGINS (Komma-Liste),
// MIN_APP (Zahl): ältere App-Versionen bekommen keine Daten mehr, sondern „Bitte App neu starten“.
// Kein Geheimnis steht in diesem Code.
// ======================================================================

export const ROLLEN_STANDARD = [
  {id: "admin", name: "Admin", rechte: {feld: "aendern", zucht: "aendern", anl: "aendern", reErstellen: true, reAnsehen: true, technik: true, verwalten: true}},
  {id: "betriebsleiter", name: "Betriebsleiter", rechte: {feld: "aendern", zucht: "aendern", anl: "aendern", reErstellen: true, reAnsehen: true, technik: false, verwalten: false}},
  {id: "herdenmanager", name: "Herdenmanager", rechte: {feld: "aendern", zucht: "aendern", anl: "aendern", reErstellen: true, reAnsehen: false, technik: false, verwalten: false}},
  {id: "feldmanager", name: "Feldmanager", rechte: {feld: "aendern", zucht: "ansehen", anl: "aendern", reErstellen: true, reAnsehen: false, technik: false, verwalten: false}},
  {id: "aushilfe", name: "Aushilfe", rechte: {feld: "eintragen", zucht: "gesperrt", anl: "aendern", reErstellen: false, reAnsehen: false, technik: false, verwalten: false}},
  {id: "festangestellt", name: "Festangestellt", rechte: {feld: "eintragen", zucht: "gesperrt", anl: "aendern", reErstellen: false, reAnsehen: false, technik: false, verwalten: false}},
  {id: "erntehelfer", name: "Erntehelfer", rechte: {feld: "eintragen", zucht: "gesperrt", anl: "ansehen", reErstellen: false, reAnsehen: false, technik: false, verwalten: false}},
];
// zucht „gesperrt“: Zuchtplanung erscheint mit Schloss, die Kuhliste wird gar nicht erst ausgeliefert
const STUFEN = {feld: ["ansehen", "eintragen", "aendern"], zucht: ["gesperrt", "ansehen", "aendern"], anl: ["ansehen", "aendern"]};
const SPERRE_VERSUCHE = 10, SPERRE_MINUTEN = 15;          // je Name
const IP_VERSUCHE = 30, IP_MINUTEN = 60;                   // je Internet-Adresse (gegen Durchprobieren vieler Namen)
// 426 ist wichtig: 401 würde alte Apps abmelden (nicht gesendete Einträge wären weg), 404 hieße „Speicher leer“.
// „message“ zeigen alte Versionen als Meldung im Feldbuch und bei der Kuhliste an, „fehler“ beim Anmelden.
const NEUSTART_TEXT = "Bitte App neu starten: einmal ganz schließen und wieder öffnen, es gibt eine neue Version";
const SITZUNG_TAGE = 180;                                  // so lange ungenutzt → Gerät muss sich neu anmelden

const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS einstellungen (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS rollen (id TEXT PRIMARY KEY, name TEXT NOT NULL, rechte TEXT NOT NULL, reihe INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS nutzer (id TEXT PRIMARY KEY, name TEXT NOT NULL, login TEXT NOT NULL UNIQUE, rolle TEXT NOT NULL, aktiv INTEGER NOT NULL DEFAULT 1, pruefwert TEXT NOT NULL, akte TEXT, erstellt TEXT, geaendert TEXT)",
  "CREATE TABLE IF NOT EXISTS sitzungen (hash TEXT PRIMARY KEY, nutzer TEXT NOT NULL, erstellt TEXT, zuletzt TEXT, geraet TEXT)",
  "CREATE TABLE IF NOT EXISTS sperren (login TEXT PRIMARY KEY, fehl INTEGER NOT NULL, bis INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS ipsperren (ip TEXT PRIMARY KEY, fehl INTEGER NOT NULL, seit INTEGER NOT NULL, bis INTEGER NOT NULL DEFAULT 0)",
];
const bereit = new WeakMap();   // je Datenbank einmal die Tabellen anlegen
function vorbereiten(env){
  if (!bereit.has(env.DB)) bereit.set(env.DB, env.DB.batch(SCHEMA.map(s => env.DB.prepare(s)))
    // Nachgerüstet 17.12.: verschlüsselte Passwort-Kopie zum Nachschauen für den Admin (gibt es die Spalte schon → Fehler egal)
    .then(() => env.DB.prepare("ALTER TABLE nutzer ADD COLUMN pw TEXT").run().catch(() => {}))
    .catch(e => { bereit.delete(env.DB); throw e; }));
  return bereit.get(env.DB);
}

// --- Hilfen ---------------------------------------------------------------------
const enc = new TextEncoder(), dec = new TextDecoder();
function b64aus(buf){ const b = new Uint8Array(buf); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
function b64ein(t){ const s = atob(t); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
async function sha256hex(t){ return [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(t)))].map(x => x.toString(16).padStart(2, "0")).join(""); }
function zufall(n = 32){ return b64aus(crypto.getRandomValues(new Uint8Array(n))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function gleich(a, b){ a = String(a); b = String(b); if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; }
const jetzt = () => new Date().toISOString();
export function loginName(n){ return String(n || "").trim().toLowerCase().replace(/\s+/g, " "); }

async function geheimKey(env){ return crypto.subtle.importKey("raw", b64ein(env.GEHEIM), "AES-GCM", false, ["encrypt", "decrypt"]); }
async function verschluesseln(env, text){
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({name: "AES-GCM", iv}, await geheimKey(env), enc.encode(text));
  return b64aus(iv) + "." + b64aus(ct);
}
async function entschluesseln(env, wert){
  const [iv, ct] = String(wert).split(".");
  return dec.decode(await crypto.subtle.decrypt({name: "AES-GCM", iv: b64ein(iv)}, await geheimKey(env), b64ein(ct)));
}
async function einstLesen(env, k, geheim){
  const r = await env.DB.prepare("SELECT v FROM einstellungen WHERE k = ?").bind(k).first();
  if (!r) return null;
  return geheim ? entschluesseln(env, r.v) : r.v;
}
async function einstSchreiben(env, k, v, geheim){
  await env.DB.prepare("INSERT INTO einstellungen (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(k, geheim ? await verschluesseln(env, v) : v).run();
}

function rechteSauber(r, admin){
  if (admin) return {...ROLLEN_STANDARD[0].rechte};
  r = r || {};
  const stufe = (k) => STUFEN[k].includes(r[k]) ? r[k] : "ansehen";
  return {feld: stufe("feld"), zucht: stufe("zucht"), anl: stufe("anl"), reErstellen: !!r.reErstellen, reAnsehen: !!r.reAnsehen, technik: !!r.technik, verwalten: false};
}
async function rollenLesen(env){
  const {results} = await env.DB.prepare("SELECT id, name, rechte, reihe FROM rollen ORDER BY reihe, name").all();
  return (results || []).map(r => ({id: r.id, name: r.name, reihe: r.reihe, rechte: rechteSauber(JSON.parse(r.rechte || "{}"), r.id === "admin")}));
}

// --- Antworten / CORS -----------------------------------------------------------------
function corsKopf(req, env){
  const herkunft = req.headers.get("Origin") || "";
  const erlaubt = String(env.ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  const h = {"Vary": "Origin"};
  if (erlaubt.includes(herkunft)){
    h["Access-Control-Allow-Origin"] = herkunft;
    h["Access-Control-Allow-Headers"] = "Authorization, Content-Type, Accept, X-GitHub-Api-Version, X-App-Stufe";
    h["Access-Control-Allow-Methods"] = "GET, PUT, POST, OPTIONS";
    h["Access-Control-Max-Age"] = "86400";
  }
  return h;
}
function json(cors, status, obj){ return new Response(JSON.stringify(obj), {status, headers: {...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store"}}); }
async function koerper(req){ try { return await req.json(); } catch(e) { return {}; } }

// --- Sitzungen --------------------------------------------------------------------------
async function sitzungAnlegen(env, nutzerId, geraet){
  const token = zufall(32);
  await env.DB.prepare("INSERT INTO sitzungen (hash, nutzer, erstellt, zuletzt, geraet) VALUES (?, ?, ?, ?, ?)")
    .bind(await sha256hex(token), nutzerId, jetzt(), jetzt(), String(geraet || "").slice(0, 120)).run();
  return token;
}
async function angemeldet(req, env){
  const m = /^Bearer\s+(\S+)$/.exec(req.headers.get("Authorization") || "");
  if (!m) return null;
  const hash = await sha256hex(m[1]);
  const n = await env.DB.prepare("SELECT n.id, n.name, n.rolle, s.zuletzt, s.hash FROM sitzungen s JOIN nutzer n ON n.id = s.nutzer WHERE s.hash = ? AND n.aktiv = 1").bind(hash).first();
  if (!n) return null;
  if (n.zuletzt && Date.now() - Date.parse(n.zuletzt) > SITZUNG_TAGE * 86400000){
    await env.DB.prepare("DELETE FROM sitzungen WHERE hash = ?").bind(hash).run();
    return null;
  }
  const rolle = await env.DB.prepare("SELECT name, rechte FROM rollen WHERE id = ?").bind(n.rolle).first();
  n.rolleName = rolle ? rolle.name : n.rolle;
  n.rechte = rechteSauber(rolle ? JSON.parse(rolle.rechte) : {}, n.rolle === "admin");
  // „zuletzt benutzt“ höchstens stündlich schreiben (spart Schreibvorgänge)
  if (!n.zuletzt || Date.now() - Date.parse(n.zuletzt) > 3600000)
    await env.DB.prepare("UPDATE sitzungen SET zuletzt = ? WHERE hash = ?").bind(jetzt(), hash).run();
  return n;
}
// Was ein angemeldetes Gerät bekommt: wer bin ich, was darf ich, Schlüssel für die Daten
async function anmeldeAntwort(env, n, token){
  const pub = await einstLesen(env, "rechnungPub");
  const priv = n.rechte.reAnsehen ? await einstLesen(env, "rechnungPriv", true) : null;
  const a = {ok: true, nutzer: {id: n.id, name: n.name, rolle: n.rolle, rolleName: n.rolleName}, rechte: n.rechte,
    aes: await einstLesen(env, "aes", true), repo: env.DATEN_REPO, anlRepo: env.ANL_REPO,
    rechnung: {pub, priv}};
  if (token) a.token = token;
  if (n.rechte.verwalten) a.githubAblauf = await einstLesen(env, "githubAblauf");
  return a;
}

// --- GitHub ---------------------------------------------------------------------------
function ghApi(env){ return env.GITHUB_API || "https://api.github.com"; }
function ghKopf(token, extra = {}){ return {Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "poolehof-konten", ...extra}; }
// Darf dieser Schlüssel ins Daten-Fach schreiben? (Nachweis bei Einrichtung und für Geräte mit Hof-Passwort)
async function ghSchluesselPruefen(env, token){
  if (!token || typeof token !== "string" || token.length > 400) return {ok: false};
  let ablauf = null;
  for (const repo of [env.DATEN_REPO, env.ANL_REPO]){   // muss in beide Fächer schreiben dürfen
    const r = await fetch(`${ghApi(env)}/repos/${repo}`, {headers: ghKopf(token)});
    let j = null; try { j = await r.json(); } catch(e) {}
    if (!(r.status === 200 && j && j.permissions && j.permissions.push)) return {ok: false, repo};
    ablauf = ablauf || r.headers.get("github-authentication-token-expiration") || null;
  }
  return {ok: true, ablauf};
}
// Welche Datei ist das, und welches Recht braucht man zum Schreiben?
function pfadPruefen(env, pfad){
  const D = env.DATEN_REPO, A = env.ANL_REPO, esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let m;
  if ((m = new RegExp(`^/repos/${esc(D)}/contents/(herde|feldbuch|fehlerprotokoll)\\.json$`).exec(pfad)))
    return {datei: m[1], bereich: {herde: "zucht", feldbuch: "feld", fehlerprotokoll: "alle"}[m[1]]};
  if ((m = new RegExp(`^/repos/${esc(D)}/git/blobs/([0-9a-f]{40})$`).exec(pfad))) return {blob: m[1], repo: D, dateien: ["herde.json", "feldbuch.json"], nurLesen: true};
  if (new RegExp(`^/repos/${esc(A)}/contents/daten\\.json$`).test(pfad)) return {datei: "anleitungen", bereich: "anl"};
  if ((m = new RegExp(`^/repos/${esc(A)}/contents/bilder/(.+)$`).exec(pfad)) && !m[1].split("/").some(s => !s || s === "." || s === ".." || /%2e%2e|%2f/i.test(s)))
    return {datei: "bild", bereich: "anl"};
  if ((m = new RegExp(`^/repos/${esc(A)}/git/blobs/([0-9a-f]{40})$`).exec(pfad))) return {blob: m[1], repo: A, dateien: ["daten.json"], nurLesen: true};
  return null;
}
function darfSchreiben(rechte, bereich){
  if (bereich === "alle") return true;
  if (bereich === "zucht") return rechte.zucht === "aendern";
  if (bereich === "anl") return rechte.anl === "aendern";
  if (bereich === "feld") return rechte.feld !== "ansehen" || rechte.reErstellen;   // Rechnung erstellen schreibt ins Feldbuch
  return false;
}
async function weiterleiten(req, env, n, url){
  const pfad = url.pathname.slice(3);   // ohne "/gh"
  const ziel = pfadPruefen(env, pfad);
  const cors = corsKopf(req, env);
  if (!ziel) return json(cors, 404, {message: "Not Found", keinRecht: true, fehler: "Diese Datei gibt es für die App nicht"});
  if (req.method !== "GET" && req.method !== "PUT") return json(cors, 405, {message: "Method not allowed"});
  if (req.method === "PUT" && (ziel.nurLesen || !darfSchreiben(n.rechte, ziel.bereich)))
    return json(cors, 403, {keinRecht: true, fehler: "Keine Berechtigung – das darf deine Rolle nur ansehen"});
  const zuchtZu = n.rechte.zucht === "gesperrt";
  if (zuchtZu && ziel.datei === "herde") return json(cors, 403, {keinRecht: true, gesperrt: true, fehler: "Die Zuchtplanung ist noch nicht verfügbar"});
  if (zuchtZu && ziel.dateien) ziel.dateien = ziel.dateien.filter(d => d !== "herde.json");
  const gh = await einstLesen(env, "github", true);
  if (!gh) return json(cors, 503, {fehler: "Noch nicht eingerichtet"});
  if (ziel.blob){
    // Große Dateien: nur den Stand herausgeben, der gerade wirklich in einer erlaubten Datei liegt (keine alten Stände)
    let passt = false;
    for (const d of ziel.dateien){
      const r = await fetch(`${ghApi(env)}/repos/${ziel.repo}/contents/${d}`, {method: "GET", headers: ghKopf(gh)});
      let j = null; try { j = await r.json(); } catch(e) {}
      if (j && j.sha === ziel.blob){ passt = true; break; }
    }
    if (!passt) return json(cors, 403, {keinRecht: true, fehler: "Dieser Stand ist nicht freigegeben"});
  }
  let body = undefined;
  if (req.method === "PUT"){
    body = await req.text();
    // Im GitHub-Verlauf festhalten, wer gespeichert hat (nur bei kleinen Anfragen – große Fotos unverändert)
    if (body.length < 300000){ try { const j = JSON.parse(body); if (j && typeof j.message === "string"){ j.message = (j.message + " – " + n.name).slice(0, 300); body = JSON.stringify(j); } } catch(e) {} }
  }
  const accept = /raw/.test(req.headers.get("Accept") || "") ? "application/vnd.github.raw" : "application/vnd.github+json";
  const r = await fetch(ghApi(env) + pfad + url.search, {method: req.method, body, headers: ghKopf(gh, {Accept: accept, ...(body ? {"Content-Type": "application/json"} : {})})});
  if (r.status === 401) return json(cors, 502, {schluesselUngueltig: true, fehler: "Der GitHub-Schlüssel des Hofs gilt nicht mehr – bitte Julian Bescheid geben"});
  const ablauf = r.headers.get("github-authentication-token-expiration");
  if (ablauf && ablauf !== await einstLesen(env, "githubAblauf")) await einstSchreiben(env, "githubAblauf", ablauf);
  return new Response(r.body, {status: r.status, headers: {...cors, "Content-Type": r.headers.get("Content-Type") || "application/json", "Cache-Control": "no-store"}});
}

// --- Nächtliche Sicherung der Konten ins private Daten-Fach --------------------------------
// Fällt Cloudflare aus, lassen sich damit alle Zugänge, Rollen und der Rechnungs-Schlüssel wiederherstellen.
// Verschlüsselt mit dem Hof-Datenschlüssel (gleiches Format wie Kuhliste/Feldbuch) – der Schlüssel lässt sich
// aus dem alten Hof-Passwort ableiten (= Notfall-Passwort, nur auf Papier). Landet über die nächtliche
// Google-Sicherung auch in Google Drive. Geschrieben wird nur, wenn sich etwas geändert hat.
async function umschlag(aesB64, obj){
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const gz = new Uint8Array(await new Response(new Blob([enc.encode(JSON.stringify(obj))]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  const key = await crypto.subtle.importKey("raw", b64ein(aesB64), "AES-GCM", false, ["encrypt"]);
  return {v: 1, iv: b64aus(iv), daten: b64aus(await crypto.subtle.encrypt({name: "AES-GCM", iv}, key, gz)), z: "gz"};
}
export async function kontenSichern(env){
  await vorbereiten(env);
  const gh = await einstLesen(env, "github", true), aes = await einstLesen(env, "aes", true);
  if (!gh || !aes) return {ok: false, fehler: "Noch nicht eingerichtet"};
  const {results} = await env.DB.prepare("SELECT id, name, login, rolle, aktiv, pruefwert, akte, pw, erstellt, geaendert FROM nutzer ORDER BY id").all();
  const inhalt = {art: "poolehof-konten-sicherung", v: 1, nutzer: results || [], rollen: await rollenLesen(env),
    rechnung: {pub: await einstLesen(env, "rechnungPub"), priv: await einstLesen(env, "rechnungPriv", true)}};
  const hash = await sha256hex(JSON.stringify(inhalt));
  if (hash === await einstLesen(env, "sicherungHash")) return {ok: true, unveraendert: true, stand: await einstLesen(env, "sicherungStand")};
  const pfad = `${ghApi(env)}/repos/${env.DATEN_REPO}/contents/kontensicherung.json`;
  const alt = await fetch(pfad, {headers: ghKopf(gh)});
  let sha; if (alt.status === 200){ try { sha = (await alt.json()).sha; } catch(e) {} }
  const stand = jetzt();
  const r = await fetch(pfad, {method: "PUT", headers: ghKopf(gh, {"Content-Type": "application/json"}),
    body: JSON.stringify({message: "Konten-Sicherung (automatisch)", content: b64aus(enc.encode(JSON.stringify({...await umschlag(aes, {...inhalt, stand}), stand}))), ...(sha ? {sha} : {})})});
  if (!r.ok) return {ok: false, fehler: "GitHub HTTP " + r.status};
  await einstSchreiben(env, "sicherungHash", hash);
  await einstSchreiben(env, "sicherungStand", stand);
  return {ok: true, stand};
}

// --- Verwaltung (nur Admin) -------------------------------------------------------------
async function adminZahl(env, ohneId){
  const r = await env.DB.prepare("SELECT COUNT(*) AS z FROM nutzer WHERE rolle = 'admin' AND aktiv = 1 AND id != ?").bind(ohneId || "").first();
  return r ? Number(r.z) : 0;
}
async function nutzerSpeichern(env, ich, d, cors){
  const name = String(d.name || "").trim().replace(/\s+/g, " ");
  if (!name || name.length > 60) return json(cors, 400, {fehler: "Bitte einen Namen eintragen"});
  if (loginName(name) === "poolehof") return json(cors, 400, {fehler: "„Poolehof“ ist für das Hof-Passwort reserviert – bitte einen anderen Namen"});
  const rolle = await env.DB.prepare("SELECT id FROM rollen WHERE id = ?").bind(String(d.rolle || "")).first();
  if (!rolle) return json(cors, 400, {fehler: "Unbekannte Rolle"});
  if (d.pruefwert !== undefined && d.pruefwert !== null && !/^[0-9a-f]{64}$/.test(d.pruefwert)) return json(cors, 400, {fehler: "Passwort ungültig"});
  const aktiv = d.aktiv === false || d.aktiv === 0 ? 0 : 1;
  const akte = d.akte === undefined || d.akte === null ? null : String(d.akte).slice(0, 20000);
  const login = loginName(name);
  // verschlüsselte Passwort-Kopie: undefined = unverändert, "" = löschen; Admins nie
  let pw = d.pw === undefined || d.pw === null ? undefined : (String(d.pw) || null);
  if (pw && pw.length > 2000) return json(cors, 400, {fehler: "Passwort-Kopie zu lang"});
  if (rolle.id === "admin") pw = null;
  const doppelt = await env.DB.prepare("SELECT id FROM nutzer WHERE login = ? AND id != ?").bind(login, String(d.id || "")).first();
  if (doppelt) return json(cors, 409, {fehler: "Diesen Namen gibt es schon – bitte z. B. mit Nachnamen-Anfang unterscheiden"});
  if (!d.id){
    if (!d.pruefwert) return json(cors, 400, {fehler: "Bitte ein Passwort vergeben"});
    const id = "n" + zufall(9);
    await env.DB.prepare("INSERT INTO nutzer (id, name, login, rolle, aktiv, pruefwert, akte, pw, erstellt, geaendert) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, name, login, rolle.id, aktiv, d.pruefwert, akte, pw || null, jetzt(), jetzt()).run();
    return json(cors, 200, {ok: true, id});
  }
  const alt = await env.DB.prepare("SELECT * FROM nutzer WHERE id = ?").bind(String(d.id)).first();
  if (!alt) return json(cors, 404, {fehler: "Mitarbeiter nicht gefunden"});
  // Der Name steckt im Passwort-Prüfwert – neuer Name nur zusammen mit neuem Passwort
  if (login !== alt.login && !d.pruefwert) return json(cors, 400, {fehler: "Beim Umbenennen bitte auch ein neues Passwort vergeben"});
  if (alt.rolle === "admin" && alt.aktiv && (rolle.id !== "admin" || !aktiv) && await adminZahl(env, alt.id) < 1)
    return json(cors, 400, {fehler: "Es muss immer mindestens ein Admin übrig bleiben"});
  // Neues Passwort ohne Kopie → alte Kopie stimmt nicht mehr, also weg
  const pwNeu = pw !== undefined ? pw : (d.pruefwert ? null : alt.pw);
  await env.DB.prepare("UPDATE nutzer SET name = ?, login = ?, rolle = ?, aktiv = ?, pruefwert = ?, akte = COALESCE(?, akte), pw = ?, geaendert = ? WHERE id = ?")
    .bind(name, login, rolle.id, aktiv, d.pruefwert || alt.pruefwert, akte, pwNeu || null, jetzt(), alt.id).run();
  // Abgeschaltet oder neues Passwort → überall abmelden (außer dem eigenen Gerät beim eigenen Passwortwechsel)
  if (!aktiv || d.pruefwert){
    if (alt.id === ich.id && aktiv) await env.DB.prepare("DELETE FROM sitzungen WHERE nutzer = ? AND hash != ?").bind(alt.id, ich.hash).run();
    else await env.DB.prepare("DELETE FROM sitzungen WHERE nutzer = ?").bind(alt.id).run();
  }
  return json(cors, 200, {ok: true, id: alt.id});
}
async function rollenSpeichern(env, d, cors){
  const liste = Array.isArray(d.rollen) ? d.rollen : null;
  if (!liste || liste.length > 30) return json(cors, 400, {fehler: "Rollen fehlen"});
  const ids = new Set();
  const neu = [];
  for (const [i, r] of liste.entries()){
    const name = String(r.name || "").trim().slice(0, 40);
    if (!name) return json(cors, 400, {fehler: "Jede Rolle braucht einen Namen"});
    let id = String(r.id || "").trim();
    if (!/^[a-z0-9_-]{1,40}$/.test(id)) id = "r" + zufall(6).toLowerCase().replace(/[^a-z0-9]/g, "x");
    if (ids.has(id)) return json(cors, 400, {fehler: "Rolle doppelt"});
    ids.add(id);
    neu.push({id, name: id === "admin" ? "Admin" : name, rechte: rechteSauber(r.rechte, id === "admin"), reihe: i});
  }
  if (!ids.has("admin")) neu.unshift({id: "admin", name: "Admin", rechte: rechteSauber(null, true), reihe: -1});
  const {results} = await env.DB.prepare("SELECT DISTINCT rolle FROM nutzer").all();
  const weg = (results || []).map(x => x.rolle).filter(x => !ids.has(x) && x !== "admin");
  if (weg.length) return json(cors, 409, {fehler: "Eine Rolle, die noch jemand hat, kann nicht gelöscht werden – erst den Mitarbeitern eine andere Rolle geben"});
  await env.DB.batch([env.DB.prepare("DELETE FROM rollen"),
    ...neu.map(r => env.DB.prepare("INSERT INTO rollen (id, name, rechte, reihe) VALUES (?, ?, ?, ?)").bind(r.id, r.name, JSON.stringify(r.rechte), r.reihe))]);
  return json(cors, 200, {ok: true, rollen: await rollenLesen(env)});
}

// --- Einstieg ---------------------------------------------------------------------------
export default {
  // Zeitplan (Cloudflare-Cron, nachts vor der Google-Sicherung): Konten sichern
  async scheduled(ereignis, env, ctx){ ctx.waitUntil(kontenSichern(env).then(e => { if (!e.ok) console.error("Konten-Sicherung", e.fehler); })); },
  async fetch(req, env){
    const url = new URL(req.url);
    const cors = corsKopf(req, env);
    if (req.method === "OPTIONS") return new Response(null, {status: 204, headers: cors});
    try {
      await vorbereiten(env);
      const p = url.pathname;
      if (p === "/" || p === "/status"){
        const n = await env.DB.prepare("SELECT COUNT(*) AS z FROM nutzer").first();
        return json(cors, 200, {ok: true, dienst: "poolehof-konten", eingerichtet: Number(n && n.z) > 0});
      }
      if (p !== "/abmelden" && !(Number(req.headers.get("X-App-Stufe") || 0) >= Number(env.MIN_APP || 0)))   // so fallen auch unsinnige Angaben (NaN) durch
        return json(cors, 426, {appVeraltet: true, fehler: NEUSTART_TEXT, message: NEUSTART_TEXT});
      // Erste Einrichtung: nur solange es noch niemanden gibt. Nachweis = gültiger GitHub-Schlüssel des Hofs
      if (p === "/einrichten" && req.method === "POST"){
        const d = await koerper(req);
        const schon = await env.DB.prepare("SELECT COUNT(*) AS z FROM nutzer").first();
        if (Number(schon && schon.z) > 0) return json(cors, 409, {fehler: "Schon eingerichtet"});
        if (!/^[0-9a-f]{64}$/.test(d.pruefwert || "") || !d.aes || !d.rechnung || !d.rechnung.pub || !d.rechnung.priv) return json(cors, 400, {fehler: "Angaben unvollständig"});
        const name = String(d.name || "").trim().replace(/\s+/g, " ");
        if (!name || loginName(name) === "poolehof") return json(cors, 400, {fehler: "Bitte deinen Namen eintragen"});
        const g = await ghSchluesselPruefen(env, d.github);
        if (!g.ok) return json(cors, 403, {fehler: "Der Hof-Schlüssel wurde nicht akzeptiert"});
        await einstSchreiben(env, "github", d.github, true);
        if (g.ablauf) await einstSchreiben(env, "githubAblauf", g.ablauf);
        await einstSchreiben(env, "aes", String(d.aes), true);
        await einstSchreiben(env, "rechnungPub", String(d.rechnung.pub));
        await einstSchreiben(env, "rechnungPriv", String(d.rechnung.priv), true);
        await env.DB.batch(ROLLEN_STANDARD.map((r, i) => env.DB.prepare("INSERT OR REPLACE INTO rollen (id, name, rechte, reihe) VALUES (?, ?, ?, ?)").bind(r.id, r.name, JSON.stringify(r.rechte), i)));
        const id = "n" + zufall(9);
        await env.DB.prepare("INSERT INTO nutzer (id, name, login, rolle, aktiv, pruefwert, akte, erstellt, geaendert) VALUES (?, ?, ?, 'admin', 1, ?, NULL, ?, ?)")
          .bind(id, name, loginName(name), d.pruefwert, jetzt(), jetzt()).run();
        const n = {id, name, rolle: "admin", rolleName: "Admin", rechte: rechteSauber(null, true)};
        return json(cors, 200, await anmeldeAntwort(env, n, await sitzungAnlegen(env, id, d.geraet)));
      }
      // Geräte, die noch mit dem Hof-Passwort (= GitHub-Schlüssel) arbeiten, bekommen die Rechnungs-Schlüssel
      if (p === "/hof" && req.method === "POST"){
        const d = await koerper(req);
        const pub = await einstLesen(env, "rechnungPub");
        if (!pub) return json(cors, 200, {ok: true, eingerichtet: false});
        const g = await ghSchluesselPruefen(env, d.github);
        if (!g.ok) return json(cors, 403, {fehler: "Hof-Schlüssel nicht akzeptiert"});
        // Neuer, gültiger GitHub-Schlüssel (nach dem Erneuern)? Dann ab jetzt diesen verwenden
        if (d.github !== await einstLesen(env, "github", true)){ await einstSchreiben(env, "github", d.github, true); if (g.ablauf) await einstSchreiben(env, "githubAblauf", g.ablauf); }
        return json(cors, 200, {ok: true, eingerichtet: true, rechnung: {pub, priv: await einstLesen(env, "rechnungPriv", true)}});
      }
      if (p === "/anmelden" && req.method === "POST"){
        const d = await koerper(req);
        const login = loginName(d.name);
        if (!login || !/^[0-9a-f]{64}$/.test(d.auth || "")) return json(cors, 400, {fehler: "Name und Passwort eingeben"});
        const ip = req.headers.get("CF-Connecting-IP") || "unbekannt";
        const ips = await env.DB.prepare("SELECT fehl, seit, bis FROM ipsperren WHERE ip = ?").bind(ip).first();
        if (ips && ips.bis > Date.now()) return json(cors, 429, {fehler: `Zu viele falsche Versuche von diesem Netz – bitte in ${Math.ceil((ips.bis - Date.now()) / 60000)} Minuten nochmal`});
        const sp = await env.DB.prepare("SELECT fehl, bis FROM sperren WHERE login = ?").bind(login).first();
        if (sp && sp.bis > Date.now()) return json(cors, 429, {fehler: `Zu viele falsche Versuche – bitte in ${Math.ceil((sp.bis - Date.now()) / 60000)} Minuten nochmal`});
        const n = await env.DB.prepare("SELECT id, name, rolle, aktiv, pruefwert FROM nutzer WHERE login = ?").bind(login).first();
        if (!n || !n.aktiv || !gleich(await sha256hex(d.auth), n.pruefwert)){
          const fehl = (sp && sp.bis <= Date.now() && sp.bis > 0 ? 0 : (sp ? sp.fehl : 0)) + 1;
          await env.DB.prepare("INSERT INTO sperren (login, fehl, bis) VALUES (?, ?, ?) ON CONFLICT(login) DO UPDATE SET fehl = excluded.fehl, bis = excluded.bis")
            .bind(login, fehl >= SPERRE_VERSUCHE ? 0 : fehl, fehl >= SPERRE_VERSUCHE ? Date.now() + SPERRE_MINUTEN * 60000 : 0).run();
          // je Adresse: Fehlversuche einer Stunde zählen
          const neuFenster = !ips || Date.now() - ips.seit > IP_MINUTEN * 60000;
          const ipFehl = (neuFenster ? 0 : ips.fehl) + 1;
          await env.DB.prepare("INSERT INTO ipsperren (ip, fehl, seit, bis) VALUES (?, ?, ?, ?) ON CONFLICT(ip) DO UPDATE SET fehl = excluded.fehl, seit = excluded.seit, bis = excluded.bis")
            .bind(ip, ipFehl >= IP_VERSUCHE ? 0 : ipFehl, neuFenster ? Date.now() : ips.seit, ipFehl >= IP_VERSUCHE ? Date.now() + IP_MINUTEN * 60000 : 0).run();
          return json(cors, 401, {fehler: n && !n.aktiv && gleich(await sha256hex(d.auth), n.pruefwert) ? "Dieser Zugang ist abgeschaltet – bitte bei Julian melden." : "Name oder Passwort falsch."});
        }
        await env.DB.prepare("DELETE FROM sperren WHERE login = ?").bind(login).run();
        const rolle = await env.DB.prepare("SELECT name, rechte FROM rollen WHERE id = ?").bind(n.rolle).first();
        n.rolleName = rolle ? rolle.name : n.rolle;
        n.rechte = rechteSauber(rolle ? JSON.parse(rolle.rechte) : {}, n.rolle === "admin");
        return json(cors, 200, await anmeldeAntwort(env, n, await sitzungAnlegen(env, n.id, d.geraet)));
      }
      // Ab hier nur angemeldet
      const n = await angemeldet(req, env);
      if (!n) return json(cors, 401, {sitzungUngueltig: true, fehler: "Abgemeldet – dein Zugang wurde geändert oder abgeschaltet. Bitte neu anmelden."});
      if (p.startsWith("/gh/")) return weiterleiten(req, env, n, url);
      if (p === "/ich") return json(cors, 200, await anmeldeAntwort(env, n));
      if (p === "/abmelden" && req.method === "POST"){ await env.DB.prepare("DELETE FROM sitzungen WHERE hash = ?").bind(n.hash).run(); return json(cors, 200, {ok: true}); }
      if (p === "/passwort" && req.method === "POST"){
        // eigenes Passwort ändern (Name bleibt)
        const d = await koerper(req);
        const alt = await env.DB.prepare("SELECT pruefwert FROM nutzer WHERE id = ?").bind(n.id).first();
        if (!alt || !/^[0-9a-f]{64}$/.test(d.auth || "") || !gleich(await sha256hex(d.auth), alt.pruefwert)) return json(cors, 400, {fehler: "Das bisherige Passwort stimmt nicht"});
        if (!/^[0-9a-f]{64}$/.test(d.pruefwert || "")) return json(cors, 400, {fehler: "Neues Passwort ungültig"});
        const pw = n.rolle !== "admin" && typeof d.pw === "string" && d.pw.length <= 2000 ? d.pw || null : null;
        await env.DB.prepare("UPDATE nutzer SET pruefwert = ?, pw = ?, geaendert = ? WHERE id = ?").bind(d.pruefwert, pw, jetzt(), n.id).run();
        await env.DB.prepare("DELETE FROM sitzungen WHERE nutzer = ? AND hash != ?").bind(n.id, n.hash).run();
        return json(cors, 200, {ok: true});
      }
      if (p.startsWith("/verwaltung")){
        if (!n.rechte.verwalten) return json(cors, 403, {keinRecht: true, fehler: "Nur für den Admin"});
        if (p === "/verwaltung" && req.method === "GET"){
          const {results} = await env.DB.prepare("SELECT n.id, n.name, n.rolle, n.aktiv, n.akte, n.pw, n.erstellt, n.geaendert, (SELECT MAX(zuletzt) FROM sitzungen s WHERE s.nutzer = n.id) AS zuletzt, (SELECT COUNT(*) FROM sitzungen s WHERE s.nutzer = n.id) AS geraete FROM nutzer n ORDER BY n.name").all();
          return json(cors, 200, {ok: true, nutzer: (results || []).map(x => ({...x, aktiv: !!x.aktiv})), rollen: await rollenLesen(env), ich: n.id, githubAblauf: await einstLesen(env, "githubAblauf"), sicherungStand: await einstLesen(env, "sicherungStand")});
        }
        if (p === "/verwaltung/nutzer" && req.method === "POST") return nutzerSpeichern(env, n, await koerper(req), cors);
        if (p === "/verwaltung/loeschen" && req.method === "POST"){
          const d = await koerper(req);
          if (d.id === n.id) return json(cors, 400, {fehler: "Den eigenen Zugang kann man nicht löschen"});
          const alt = await env.DB.prepare("SELECT rolle, aktiv FROM nutzer WHERE id = ?").bind(String(d.id || "")).first();
          if (!alt) return json(cors, 404, {fehler: "Mitarbeiter nicht gefunden"});
          await env.DB.batch([env.DB.prepare("DELETE FROM sitzungen WHERE nutzer = ?").bind(String(d.id)), env.DB.prepare("DELETE FROM nutzer WHERE id = ?").bind(String(d.id))]);
          return json(cors, 200, {ok: true});
        }
        if (p === "/verwaltung/rollen" && req.method === "POST") return rollenSpeichern(env, await koerper(req), cors);
        if (p === "/verwaltung/sichern" && req.method === "POST"){ const e = await kontenSichern(env); return json(cors, e.ok ? 200 : 502, e); }
        if (p === "/verwaltung/github" && req.method === "POST"){
          const d = await koerper(req);
          const g = await ghSchluesselPruefen(env, d.github);
          if (!g.ok) return json(cors, 400, {fehler: g.repo ? `Der neue GitHub-Schlüssel darf nicht in „${g.repo.split("/")[1]}“ schreiben – beim Anlegen beide Fächer (poolehof-daten, poolehof-anleitungen) mit „Contents: Read and write“ wählen` : "Das ist kein gültiger GitHub-Schlüssel"});
          await einstSchreiben(env, "github", d.github, true);
          if (g.ablauf) await einstSchreiben(env, "githubAblauf", g.ablauf);
          return json(cors, 200, {ok: true, githubAblauf: g.ablauf});
        }
      }
      return json(cors, 404, {fehler: "Unbekannt"});
    } catch(e) {
      console.error("Konten-Dienst", url.pathname, e && e.stack || e);
      return json(cors, 500, {fehler: "Interner Fehler im Konten-Dienst", detail: String(e && e.message || e).slice(0, 200)});
    }
  }
};
