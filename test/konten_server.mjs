// Lokaler Nachbau des Cloudflare-Konten-Dienstes für Tests – Port 8782.
// Führt genau den echten Worker-Code (cloudflare/konten.js) aus; D1 wird mit node:sqlite (im Speicher) nachgebaut.
// Er spricht mit dem nachgebauten GitHub (test/github_attrappe.js, Port 8781). Nur erfundene Testdaten.
//   GET /__min/3 → Mindest-Stufe der App setzen („Bitte App neu starten“)
//   GET /__zuruecksetzen → alle Konten weg (frischer Start)
import http from "node:http";
import {DatabaseSync} from "node:sqlite";
import worker from "../cloudflare/konten.js";

export function d1Attrappe(){
  const db = new DatabaseSync(":memory:");
  const stmt = (sql, args = []) => ({
    sql, args,
    bind: (...a) => stmt(sql, a),
    first: async () => { const r = db.prepare(sql).get(...args); return r ? {...r} : null; },
    all: async () => ({results: db.prepare(sql).all(...args).map(r => ({...r}))}),
    run: async () => { const r = db.prepare(sql).run(...args); return {meta: {changes: r.changes}}; },
  });
  return {prepare: sql => stmt(sql), batch: async (liste) => { const out = []; for (const s of liste) out.push(await s.run()); return out; }, _db: db};
}
export function testUmgebung(){
  return {DB: d1Attrappe(), GEHEIM: Buffer.alloc(32, 7).toString("base64"), DATEN_REPO: "test/daten", ANL_REPO: "test/anleitungen",
          GITHUB_API: process.env.KONTEN_GITHUB || "http://127.0.0.1:8781", MIN_APP: "2", ORIGINS: "http://127.0.0.1:8777,http://localhost:8777"};
}

if (process.argv[1] && process.argv[1].endsWith("konten_server.mjs")){
  let env = testUmgebung();
  http.createServer(async (req, res) => {
    if (req.url === "/__zuruecksetzen"){ env = testUmgebung(); res.writeHead(200, {"Access-Control-Allow-Origin": "*"}); return res.end("ok"); }
    if (req.url.startsWith("/__min/")){ env.MIN_APP = req.url.slice(7); res.writeHead(200, {"Access-Control-Allow-Origin": "*"}); return res.end("ok"); }
    const teile = []; for await (const c of req) teile.push(c);
    const body = teile.length && !["GET", "HEAD"].includes(req.method) ? Buffer.concat(teile) : undefined;
    const kopf = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") kopf.set(k, v);
    const antwort = await worker.fetch(new Request("http://127.0.0.1:8782" + req.url, {method: req.method, headers: kopf, body}), env);
    const h = {}; antwort.headers.forEach((v, k) => { h[k] = v; });
    res.writeHead(antwort.status, h);
    res.end(Buffer.from(await antwort.arrayBuffer()));
  }).listen(Number(process.env.KONTEN_PORT || 8782), "127.0.0.1");
}
