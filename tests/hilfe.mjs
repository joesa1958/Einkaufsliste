// Hilfen für die Abgleich-Tests: kleiner Webserver, nachgebildete Dropbox (mit Verzögerung und longpoll), simulierte iPhones.
// Es wird KEINE echte Dropbox angesprochen.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
export const NEU = fileURLToPath(new URL('../', import.meta.url));
export const ALT = process.env.ALT_ORDNER; // Ordner mit dem alten Stand (für Vergleichsmessungen)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
export const schlaf = ms => new Promise(r => setTimeout(r, ms));
export async function warteBis(fn, ms = 8000, was = 'Bedingung') {
  const t = Date.now();
  while (Date.now() - t < ms) { if (await fn()) return Date.now() - t; await schlaf(25); }
  throw new Error('Zeit abgelaufen: ' + was);
}

export async function umgebung() {
  const server = createServer(async (req, res) => { // /neu/, /alt/ und /test/ liegen wie auf GitHub Pages unter einer Adresse
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname), m = p.match(/^\/(neu|alt|test)\/(.*)$/);
    try {
      const f = path.join(m[1] === 'alt' ? ALT : NEU, m[2] || 'index.html');
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }).end(await readFile(f));
    } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
  }).listen(0);
  const browser = await chromium.launch();
  return { browser, adresse: `http://localhost:${server.address().port}/`, ende: async () => { await browser.close(); server.close(); } };
}

/* Verzögerungen in ms: api = kleine Anfrage, load = Laden, save = Speichern */
export function fakeDropbox({ api = 150, load = 250, save = 450, longpoll = true } = {}) {
  const files = new Map(), log = []; let rev = 0, change = 0, waiting = [];
  const changes = []; // { path, rev, deleted }
  const note = e => { changes.push(e); change++; waiting.forEach(f => f()); };
  const put = (p, body) => { const k = p.toLowerCase(), f = { body, rev: 'r' + (++rev), name: p.split('/').pop() }; files.set(k, f); note({ path: k, rev: f.rev, name: f.name }); return f; };
  const del = p => { const k = p.toLowerCase(); if (files.delete(k)) note({ path: k, deleted: true }); };
  const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Expose-Headers': 'Dropbox-API-Result' };
  let schreibt = 0;
  async function handle(r, geraet) {
    const send = (o, status = 200, headers = {}) => r.fulfill({ status, headers: { ...CORS, 'Content-Type': 'application/json', ...headers }, body: typeof o === 'string' ? o : JSON.stringify(o) }).catch(() => {});
    const req = r.request(); if (req.method() === 'OPTIONS') return send('', 204);
    const ep = new URL(req.url()).pathname.replace('/2/', ''), h = req.headers()['dropbox-api-arg'], arg = h ? JSON.parse(h) : null;
    const body = () => { try { return JSON.parse(req.postData() || '{}'); } catch { return {}; } };
    log.push({ t: Date.now(), ep, geraet: geraet.name, path: arg?.path });
    if (geraet.haengt) return; // Verbindung hängt: nie eine Antwort
    if (geraet.offline) return r.abort('internetdisconnected').catch(() => {});
    if (ep === '/oauth2/token') { await schlaf(api); return send({ access_token: 'zugang', expires_in: 14400 }); }
    if (ep === 'files/list_folder/longpoll') {
      if (!longpoll) return r.abort('failed').catch(() => {});
      const c = +body().cursor.slice(1), relevant = () => changes.slice(c).some(x => !x.path.slice(1).includes('/'));
      if (!relevant()) await new Promise(ok => { const f = () => { if (relevant()) { waiting = waiting.filter(x => x !== f); ok(); } }; waiting.push(f); setTimeout(ok, 30000); });
      await schlaf(api); return send({ changes: relevant() });
    }
    const schreiben = ['files/upload', 'files/move_v2', 'files/delete_v2'].includes(ep);
    if (schreiben && schreibt > 1) { await schlaf(50); return send({ error_summary: 'too_many_write_operations/' }, 429); }
    if (schreiben) schreibt++;
    try {
      await schlaf((ep === 'files/upload' ? save : ep === 'files/download' ? load : api) * (0.7 + Math.random() * 0.6));
      if (geraet.offline) return r.abort('internetdisconnected').catch(() => {});
      if (ep === 'files/download') { const f = files.get(arg.path.toLowerCase()); return f ? send(f.body, 200, { 'Dropbox-API-Result': JSON.stringify({ rev: f.rev }) }) : send({ error_summary: 'path/not_found/' }, 409); }
      if (ep === 'files/upload') {
        const cur = files.get(arg.path.toLowerCase()), tag = arg.mode?.['.tag'] || arg.mode;
        if ((tag === 'update' && cur?.rev !== arg.mode.update) || (tag === 'add' && cur)) return send({ error_summary: 'path/conflict/' }, 409);
        const f = put(arg.path, req.postDataBuffer()?.toString('utf8') || '');
        if (geraet.antwortVerlieren && arg.path.endsWith('.json')) { geraet.antwortVerlieren = false; return r.abort('connectionreset').catch(() => {}); }
        return send({ rev: f.rev, name: f.name });
      }
      const b = body();
      if (ep === 'files/get_metadata') { const f = files.get(b.path.toLowerCase()); return f ? send({ rev: f.rev }) : send({ error_summary: 'path/not_found/' }, 409); }
      if (ep === 'files/list_folder/get_latest_cursor') return send({ cursor: 'c' + change });
      if (ep === 'files/list_folder/continue') {
        const m = new Map(); changes.slice(+b.cursor.slice(1)).filter(x => !x.path.slice(1).includes('/')).forEach(x => m.set(x.path, x));
        return send({ entries: [...m.values()].map(x => ({ '.tag': x.deleted ? 'deleted' : 'file', path_lower: x.path, name: x.name, rev: x.rev })), cursor: 'c' + change, has_more: false });
      }
      if (ep === 'files/list_folder') {
        const d = b.path.toLowerCase() + '/', e = [...files].filter(([k]) => k.startsWith(d) && !k.slice(d.length).includes('/')).map(([k, f]) => ({ '.tag': 'file', name: f.name, path_lower: k }));
        return e.length ? send({ entries: e, has_more: false }) : send({ error_summary: 'path/not_found/' }, 409);
      }
      if (ep === 'files/move_v2') { const f = files.get(b.from_path); if (!f) return send({}, 409); del(b.from_path); put(b.to_path, f.body); return send({ metadata: { path_lower: b.to_path.toLowerCase() } }); }
      if (ep === 'files/delete_v2') { del(b.path); return send({ metadata: {} }); }
      return send({ error: 'nicht nachgebildet: ' + ep }, 400);
    } finally { if (schreiben) schreibt--; }
  }
  return { files, log, put, del, handle, doc: () => JSON.parse(files.get('/einkauf.json').body),
    namen: () => Object.values(JSON.parse(files.get('/einkauf.json')?.body || '{}').items || {}).map(i => i.name).sort() };
}

export async function iphone(env, dbx, name, { stand = 'neu', hash = '#/liste/einkauf', ls = 'einkauf.' } = {}) {
  const ctx = await env.browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await ctx.addInitScript(({ name, ls }) => {
    localStorage.setItem(ls + 'refresh', '"schluessel"'); localStorage.setItem(ls + 'who', JSON.stringify(name));
    let v = 'visible'; Object.defineProperty(document, 'visibilityState', { get: () => v });
    window.sichtbar = on => { v = on ? 'visible' : 'hidden'; document.dispatchEvent(new Event('visibilitychange')); };
  }, { name, ls });
  const g = { name, ctx, fehler: [] };
  await ctx.route(/dropbox(api)?\.com/, r => dbx.handle(r, g));
  g.page = await ctx.newPage(); g.page.on('pageerror', e => g.fehler.push(e.message));
  await g.page.goto(env.adresse + stand + '/' + hash);
  await g.page.waitForFunction(() => typeof store !== 'undefined' && store.status === 'ok');
  Object.assign(g, {
    add: t => g.page.evaluate(t => { addItems('einkauf', t, who()); view = computeView(); render(); }, t),
    op: (n, op) => g.page.evaluate(([n, op]) => { const it = Object.values(view.items).find(i => i.name === n); if (it) commit({ ...op, id: it.id }); return !!it; }, [n, op]),
    zeilen: () => g.page.locator('.row.item .label').allTextContents(),
    namen: () => g.page.evaluate(() => Object.values(view.items).map(i => i.name).sort()),
    ruhig: () => g.page.evaluate(() => !store.pending.length && !syncing)
  });
  return g;
}
export const start = (items = []) => JSON.stringify({ v: 1, items: Object.fromEntries(items.map((n, i) => ['s' + i, { id: 's' + i, list: 'einkauf', name: n, qty: '', area: 'sonst', by: 'Anne', added: '2026-12-01T10:00:0' + i + 'Z' }])) });
