/* Einkauf – Daten in Dropbox (App-Ordner der Wohnmobil-Checkliste), Seite auf GitHub Pages.
   Aufbau wie die Rezepte-App (Repo Rezepte) und die Reisen-App „Unterwegs“ (Repo Urlaubspackliste). */
'use strict';

const DROPBOX_APP_KEY = '9wwhq5jwa3tjcf4';
// Testversion (Ordner /test/): gleicher Programmcode, aber eigene Dateien in der Dropbox und eigener Speicher auf dem Gerät
const TEST = /\/test\//.test(location.pathname);
const DATA_PATH = TEST ? '/einkauf-test.json' : '/einkauf.json';
const LS = TEST ? 'einkauf-test.' : 'einkauf.';
const APP_VERSION = 16;

/* ---------- Hilfen ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = o => JSON.parse(JSON.stringify(o));
function lsGet(k, d) { try { const v = localStorage.getItem(LS + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) {} }
function lsDel(k) { try { localStorage.removeItem(LS + k); } catch (e) {} }
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}
const fmtTime = ts => new Date(ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/\s+/g, ' ').trim();

/* ---------- Symbole ---------- */
const I = {
  grip: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  back: '<svg width="12" height="20" viewBox="0 0 12 20" aria-hidden="true"><path d="M10 2 2 10l8 8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chev: '<svg width="8" height="14" viewBox="0 0 8 14" aria-hidden="true"><path d="M1.5 1.5 6.5 7l-5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  pen: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  refresh: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  up: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  down: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  mic: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  tick: (s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`
};

const FARBEN = {
  grau: ['#ECEBE7', '#6B6A65', '#45443F'], gruen: ['#E4F2D8', '#3F8A1F', '#2B6413'], petrol: ['#DBF2EF', '#0E8C82', '#086159'],
  blau: ['#E1ECFB', '#1F6FD1', '#134E99'], violett: ['#ECE8FD', '#6B52D6', '#4A35A8'], rosa: ['#FCE5EE', '#D23F7E', '#9C2A5C'],
  rot: ['#FCE4E1', '#D63A2F', '#9E2419'], orange: ['#FDEBDB', '#E07415', '#A65208'], gelb: ['#FBF1CF', '#C29200', '#8A6700']
};
const FARB_NAMEN = Object.keys(FARBEN);

/* ---------- Bereiche im Laden ----------
   Reihenfolge = Weg durch den Laden. Stichworte werden im Artikelnamen gesucht (ohne Umlaute, klein);
   das längste passende Stichwort gewinnt („Kokosmilch“ → Vorrat, nicht Kühlregal).
   „=wort“ passt nur als ganzes Wort (sonst stünde „Reis“ unter „Eis“). */
const DEFAULT_AREAS = [
  ['obst', 'Obst und Gemüse', 'gruen', 'obst gemuse apfel birne banane orange mandarine clementine zitrone limette traube beere erdbeer himbeer heidelbeer kiwi mango ananas melone pfirsich nektarine pflaume kirsche avocado tomate gurke paprika zucchini aubergine salat rucola spinat kohl brokkoli karotte mohre zwiebel knoblauch lauch porree sellerie kartoffel pilz champignon radieschen rettich kurbis fenchel spargel ingwer petersilie schnittlauch basilikum dill krauter rote bete feldsalat chicoree'],
  ['brot', 'Brot und Backwaren', 'orange', 'brot brotchen toast baguette croissant laugen brezel kuchen semmel ciabatta knackebrot zwieback'],
  ['kuehl', 'Kühlregal', 'blau', 'milch butter joghurt jogurt quark sahne schmand creme fraiche kase gouda mozzarella feta parmesan =ei eier margarine pudding skyr kefir hefe tofu frischkase blatterteig pizzateig'],
  ['fleisch', 'Fleisch, Wurst und Fisch', 'rot', 'fleisch hack wurst schinken salami speck bacon hahnchen huhn pute steak schnitzel braten gulasch kotelett filet lachs fisch garnele wiener aufschnitt frikadelle ente gans lamm rind schwein pancetta keule'],
  ['vorrat', 'Vorrat und Backzutaten', 'gelb', 'nudel spaghetti penne fusilli lasagne reis mehl zucker salz pfeffer gewurz =ol olivenol rapsol sonnenblumenol essig bruhe fond dose konserve tomatenmark passierte ketchup senf mayo linsen bohnen kichererbsen mais backpulver vanillezucker natron trockenhefe couscous sosse sauce kokosmilch thunfisch sauerkraut backpapier puderzucker speisestarke gelatine'],
  ['fruehstueck', 'Kaffee, Tee und Frühstück', 'violett', 'kaffee =tee kakao musli cornflakes haferflocken marmelade konfiture honig nutella aufstrich'],
  ['suess', 'Süßes und Knabbereien', 'rosa', 'schokolade keks chips gummibarchen bonbon praline nusse erdnuss salzstangen knabber'],
  ['getraenke', 'Getränke', 'petrol', 'wasser sprudel saft cola limo bier wein sekt prosecco schorle getrank'],
  ['drogerie', 'Drogerie und Haushalt', 'violett', 'spulmittel waschmittel klopapier toilettenpapier kuchenrolle zahnpasta zahnburste shampoo duschgel seife deo taschentuch tempo mullbeutel alufolie frischhaltefolie schwamm reiniger putzmittel spulmaschine tabs batterie watte pflaster rasier sonnencreme handcreme weichspuler'],
  ['tier', 'Für Lina', 'orange', 'hund hundefutter hundesnack hundeleckerli futter leckerli kauknochen kaustange kaurolle knabberstange good boy dentastix kotbeutel'],
  ['tk', 'Tiefkühl', 'blau', 'tiefkuhl =tk pizza =eis pommes fischstabchen eiswurfel kroketten rahmspinat'],
  ['sonst', 'Sonstiges', 'grau', '']
].map(([id, name, color, words]) => ({ id, name, color, words }));
const KEYS = DEFAULT_AREAS.flatMap(a => a.words.split(' ').filter(Boolean).map(w => ({ w: w.replace(/^=/, ''), whole: w[0] === '=', area: a.id })));

/* Artikel aus Text: „2 Milch“, „500 g Hack“, „Milch 2x“ */
const UNITS = 'g|kg|ml|l|Liter|Pck\\.?|Packung(?:en)?|Päckchen|Dose[n]?|Flasche[n]?|Glas|Gläser|Becher|Bund|Stück|Stk\\.?|Netz|Beutel|Tüte[n]?|Kiste[n]?|Sixpack|Rolle[n]?|Tafel[n]?|x';
const QTY_FRONT = new RegExp(`^((?:ca\\.\\s*)?\\d+(?:[.,]\\d+)?\\s*(?:(?:${UNITS})\\b\\.?)?)\\s+(.+)$`, 'i');
const QTY_BACK = new RegExp(`^(.+?)\\s+(\\d+(?:[.,]\\d+)?\\s*(?:(?:${UNITS})\\b\\.?)?)$`, 'i');
const ZAHLWORT = { ein: 1, eine: 1, einen: 1, zwei: 2, drei: 3, vier: 4, 'fünf': 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, zwoelf: 12, 'zwölf': 12 };
function parseItem(text) {
  let t = String(text || '').replace(/\s+/g, ' ').trim().replace(/[.!]+$/, '');
  if (!t) return null;
  t = t.replace(/^(ein|eine|einen|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|zwölf)\s+/i, (m, w) => { const n = ZAHLWORT[w.toLowerCase()]; return n > 1 ? n + ' ' : ''; });
  let qty = '', name = t, m;
  if ((m = t.match(QTY_FRONT))) { qty = m[1]; name = m[2]; }
  else if ((m = t.match(QTY_BACK))) { name = m[1]; qty = m[2]; }
  qty = qty.replace(/^(\d+)\s*x$/i, '$1');
  name = name.replace(/[\s,;]+$/, '');
  name = name.charAt(0).toUpperCase() + name.slice(1);
  return { name: name.trim(), qty: qty.trim() };
}
function splitInput(text, voice) { // Komma, Zeilenumbruch; gesprochen auch „und“
  // „Zewa, 45 Blatt“: Teil nach dem Komma, der nur Zahl + Einheit ist, gehört zum Artikel davor
  const UNIT = /^\s*\d+([.,]\d+)?\s*(blatt|g|gr|gramm|kg|ml|l|liter|cl|stück|stk|st|rollen?|lagen?|packungen?|pack|pck|dosen?|flaschen?|beutel|tabs|x|%|cm|m|meter|watt|w)?\.?\s*$/i;
  let parts = String(text || '').split(/\n+/).flatMap(line => line.split(/[,;]+/).reduce((acc, p) => {
    if (acc.length && UNIT.test(p)) acc[acc.length - 1] = acc[acc.length - 1].trimEnd() + ', ' + p.trim(); else acc.push(p); return acc; }, []));
  if (voice) parts = parts.flatMap(p => p.split(/\s+(?:und|sowie|plus)\s+/i));
  return parts.map(parseItem).filter(Boolean);
}
const itemKey = name => norm(name);
const itemLine = it => (it.qty ? it.qty + ' ' : '') + it.name;

/* ---------- Daten ---------- */
function ensureDoc(doc) {
  doc = doc && typeof doc === 'object' ? doc : {};
  doc.v = 1;
  if (!Array.isArray(doc.lists) || !doc.lists.length) doc.lists = [{ id: 'einkauf', name: 'Einkauf', color: 'blau', main: true }];
  if (!doc.lists.some(l => l.main)) doc.lists[0].main = true;
  if (!Array.isArray(doc.areas) || !doc.areas.length) doc.areas = DEFAULT_AREAS.map(({ id, name, color }) => ({ id, name, color }));
  if (!doc.areas.some(a => a.id === 'sonst')) doc.areas.push({ id: 'sonst', name: 'Sonstiges', color: 'grau' });
  if (!doc.items || typeof doc.items !== 'object') doc.items = {};
  if (!doc.learned || typeof doc.learned !== 'object') doc.learned = {};
  if (!doc.history || typeof doc.history !== 'object') doc.history = {};
  if (!doc.seen || typeof doc.seen !== 'object') doc.seen = {}; // je Absender die letzte schon eingearbeitete Änderung
  return doc;
}
const emptyDoc = () => ensureDoc({});
const mainList = () => view.lists.find(l => l.main) || view.lists[0];
const listById = id => view.lists.find(l => l.id === id);
const area = id => view.areas.find(a => a.id === id) || view.areas.find(a => a.id === 'sonst');
const color = c => FARBEN[c] || FARBEN.grau;

function guessArea(name, doc = view) {
  const k = itemKey(name);
  if (doc.learned[k] && doc.areas.some(a => a.id === doc.learned[k])) return doc.learned[k];
  const words = k.split(/[^a-z0-9]+/).filter(Boolean);
  let best = null;
  for (const x of KEYS) {
    const hit = x.whole ? words.includes(x.w) : k.includes(x.w);
    if (hit && (!best || x.w.length > best.w.length)) best = x;
  }
  if (/\bhund|good boy|leckerli|kau(knochen|stange|rolle)|knabberstange|dentastix/.test(k)) best = { area: 'tier' }; // Hundesnacks gehören zu Lina, auch mit „Hähnchen“ im Namen
  const id = best ? best.area : 'sonst';
  return doc.areas.some(a => a.id === id) ? id : 'sonst';
}

const findTwin = (doc, op) => Object.values(doc.items).find(it => it.list === op.list && itemKey(it.name) === itemKey(op.name));
const isSeen = (doc, op) => !!op.src && doc.seen[op.src] >= op.n;
/* Änderungen der Reihe nach einarbeiten, jede genau einmal – auch wenn sie nach einer abgerissenen Verbindung
   erneut gesendet wird (sonst käme ein inzwischen gelöschter Artikel zurück).
   Ergebnis: Kennungen zusammengelegter Artikel { alt: neu } */
function applyOps(doc, ops) {
  const alias = {};
  ops.forEach(op => {
    if (isSeen(doc, op)) {
      if (op.t === 'add' && !doc.items[op.id]) { const x = findTwin(doc, op); if (x) alias[op.id] = x.id; }
      return;
    }
    const twin = applyOp(doc, alias[op.id] ? { ...op, id: alias[op.id] } : op);
    if (twin) alias[op.id] = twin;
    if (op.src) doc.seen[op.src] = op.n;
  });
  return alias;
}
function applyOp(doc, op) {
  switch (op.t) {
    case 'add': {
      if (!doc.lists.some(l => l.id === op.list)) op.list = (doc.lists.find(l => l.main) || doc.lists[0]).id;
      if (doc.items[op.id]) break; // steht schon drauf
      const twin = findTwin(doc, op); // beide iPhones haben gleichzeitig dasselbe eingetragen → ein Eintrag
      if (twin) { delete twin.done; delete twin.doneAt; delete twin.doneBy; if (op.qty) twin.qty = op.qty; }
      else doc.items[op.id] = { id: op.id, list: op.list, name: op.name, qty: op.qty || '', area: op.area, by: op.by || '', added: op.at };
      const k = itemKey(op.name), h = doc.history[k] || (doc.history[k] = { name: op.name, n: 0 });
      h.name = op.name; h.n++; h.last = op.at; return twin && twin.id;
    }
    case 'set': {
      const it = doc.items[op.id]; if (!it) break;
      Object.assign(it, op.patch);
      if (op.patch.area) doc.learned[itemKey(it.name)] = op.patch.area; // merken: so wird es künftig einsortiert
      break;
    }
    case 'check': { const it = doc.items[op.id]; if (it) { it.done = !!op.on; if (op.on) { it.doneAt = op.at; it.doneBy = op.by || ''; } else { delete it.doneAt; delete it.doneBy; } } break; }
    case 'del': delete doc.items[op.id]; break;
    case 'finish': Object.values(doc.items).forEach(it => { if (it.list === op.list && it.done) delete doc.items[it.id]; }); break;
    case 'forget': delete doc.history[op.key]; break;
    case 'addList': if (!doc.lists.some(l => l.id === op.id)) doc.lists.push({ id: op.id, name: op.name, color: op.color }); break;
    case 'setList': { const l = doc.lists.find(x => x.id === op.id); if (l) Object.assign(l, op.patch); break; }
    case 'delList': { const l = doc.lists.find(x => x.id === op.id); if (!l || l.main) break; doc.lists = doc.lists.filter(x => x.id !== op.id); Object.values(doc.items).forEach(it => { if (it.list === op.id) delete doc.items[it.id]; }); break; }
    case 'orderLists': case 'orderAreas': {
      const k = op.t === 'orderLists' ? 'lists' : 'areas', by = Object.fromEntries(doc[k].map(x => [x.id, x]));
      doc[k] = [...op.ids.filter(id => by[id]).map(id => by[id]), ...doc[k].filter(x => !op.ids.includes(x.id))]; break;
    }
    case 'moveList': case 'moveArea': {
      const arr = op.t === 'moveList' ? doc.lists : doc.areas;
      const i = arr.findIndex(x => x.id === op.id), j = i + op.dir;
      if (i < 0 || j < 0 || j >= arr.length) break;
      const [x] = arr.splice(i, 1); arr.splice(j, 0, x); break;
    }
    case 'addArea': if (!doc.areas.some(a => a.id === op.id)) { const s = doc.areas.findIndex(a => a.id === 'sonst'); doc.areas.splice(s < 0 ? doc.areas.length : s, 0, { id: op.id, name: op.name, color: op.color }); } break;
    case 'setArea': { const a = doc.areas.find(x => x.id === op.id); if (a) Object.assign(a, op.patch); break; }
    case 'delArea': {
      if (op.id === 'sonst') break;
      doc.areas = doc.areas.filter(a => a.id !== op.id);
      Object.values(doc.items).forEach(it => { if (it.area === op.id) it.area = 'sonst'; });
      Object.keys(doc.learned).forEach(k => { if (doc.learned[k] === op.id) delete doc.learned[k]; }); break;
    }
    case 'replaceAll': { const d = ensureDoc(clone(op.doc)); Object.keys(doc).forEach(k => delete doc[k]); Object.assign(doc, d); break; }
  }
}

const store = {
  base: ensureDoc(lsGet('base', null) || emptyDoc()),
  rev: lsGet('rev', null),
  pending: lsGet('pending', []),
  lastSync: lsGet('lastSync', 0),
  status: 'idle', error: ''
};
let view = computeView();
function computeView() { const d = ensureDoc(clone(store.base)); applyOps(d, store.pending); return d; }
function persist() { lsSet('base', store.base); lsSet('rev', store.rev); lsSet('pending', store.pending); lsSet('lastSync', store.lastSync); }
const SRC = uid(); // Absender: jeder Start der App zählt eigene Änderungen (n steigt immer)
let opN = 0;
function commit(op, noRender) {
  op.at = op.at || new Date().toISOString();
  op.src = SRC; op.n = opN = Math.max(opN + 1, Date.now());
  store.pending.push(op); persist(); view = computeView(); if (!noRender) render(); scheduleSync();
}
const who = () => lsGet('who', '');
const showAreas = () => lsGet('areas', true);

/* Listen-Inhalt in Laden-Reihenfolge */
function itemsOf(listId) {
  const pos = new Map(view.areas.map((a, i) => [a.id, i]));
  const all = Object.values(view.items).filter(it => it.list === listId);
  const open = all.filter(it => !it.done).sort((a, b) => (pos.get(area(a.area).id) - pos.get(area(b.area).id)) || String(a.added).localeCompare(String(b.added)));
  const done = all.filter(it => it.done).sort((a, b) => String(b.doneAt).localeCompare(String(a.doneAt)));
  return { open, done };
}
function addItems(listId, text, by, voice) {
  const parts = splitInput(text, voice), added = [], dup = [];
  parts.forEach(p => {
    const k = itemKey(p.name);
    const ex = Object.values(view.items).find(it => it.list === listId && itemKey(it.name) === k);
    if (ex && !ex.done) { if (p.qty && p.qty !== ex.qty) commit({ t: 'set', id: ex.id, patch: { qty: p.qty } }, true); dup.push(p.name); return; }
    if (ex && ex.done) { commit({ t: 'check', id: ex.id, on: false }, true); if (p.qty) commit({ t: 'set', id: ex.id, patch: { qty: p.qty } }, true); added.push(p.name); return; }
    commit({ t: 'add', id: uid(), list: listId, name: p.name, qty: p.qty, area: guessArea(p.name), by }, true);
    added.push(p.name);
  });
  return { added, dup };
}

/* ---------- Dropbox ---------- */
const auth = { refresh: lsGet('refresh', null), access: null, exp: 0 };
const connected = () => !!auth.refresh;
const redirectUri = () => location.origin + location.pathname;
const isStandalone = () => window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const codeLogin = () => TEST || isStandalone(); // Anmeldung mit Code statt Rücksprung
function b64url(buf) { return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function pkce() {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  return { verifier, challenge };
}
// PKCE vorab erzeugen; der Anmelde-Knopf ist ein echter Link, weil iOS (Home-Bildschirm) per Script geöffnete Fenster blockiert
let prepared = null;
function preparePkce() {
  prepared = null;
  pkce().then(x => { prepared = x; if (route().v === 'settings' || !connected()) render(); }).catch(err => toast('Anmeldung nicht möglich: ' + err.message));
}
preparePkce();
function loginHref(withRedirect) {
  if (!prepared) return '';
  const p = new URLSearchParams({ client_id: DROPBOX_APP_KEY, response_type: 'code', code_challenge: prepared.challenge, code_challenge_method: 'S256', token_access_type: 'offline' });
  if (withRedirect) p.set('redirect_uri', redirectUri());
  return 'https://www.dropbox.com/oauth2/authorize?' + p;
}
function rememberLogin(withRedirect) {
  if (!prepared) return false;
  lsSet('verifier', prepared.verifier); lsSet('withRedirect', withRedirect);
  return true;
}
/* fetch mit Zeitgrenze: Nach dem Aufwecken des iPhones hängen alte Verbindungen sonst und blockieren den Abgleich */
function net(url, opts, ms = 45000, outer) {
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  if (outer) { if (outer.aborted) c.abort(); else outer.addEventListener('abort', () => c.abort(), { once: true }); }
  return fetch(url, { ...opts, signal: c.signal });
}
function httpError(r, text) {
  const e = new Error(text || 'Dropbox HTTP ' + r.status); e.status = r.status;
  if (r.status === 401) auth.exp = 0; // Zugang abgelaufen: beim nächsten Versuch neu holen
  return e;
}
/* Schreibzugriffe nacheinander – gleichzeitige lehnt Dropbox ab (429) */
let writeChain = Promise.resolve();
function exclusive(fn) { const p = writeChain.then(fn); writeChain = p.catch(() => {}); return p; }

async function tokenRequest(params) {
  const r = await net('https://api.dropboxapi.com/oauth2/token', { method: 'POST', body: new URLSearchParams({ client_id: DROPBOX_APP_KEY, ...params }) }, 20000);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error_description || j.error || ('HTTP ' + r.status)); e.code = j.error; throw e; }
  return j;
}
async function finishLogin(code) {
  const verifier = lsGet('verifier', null);
  if (!verifier) throw new Error('Anmeldung bitte neu starten.');
  const params = { grant_type: 'authorization_code', code: code.trim(), code_verifier: verifier };
  if (lsGet('withRedirect', false)) params.redirect_uri = redirectUri();
  const j = await tokenRequest(params);
  auth.refresh = j.refresh_token; auth.access = j.access_token; auth.exp = Date.now() + (j.expires_in - 60) * 1000;
  lsSet('refresh', auth.refresh); lsDel('verifier'); lsDel('withRedirect');
}
function logout() {
  auth.refresh = null; auth.access = null; lsDel('refresh'); store.status = 'off';
  stopWatch(); if (syncCtl) syncCtl.abort(); cursor = null; needPull = true;
  ['base', 'rev', 'pending', 'lastSync'].forEach(lsDel); // nichts von eurer Liste auf dem Gerät zurücklassen
  store.base = emptyDoc(); store.rev = null; store.pending = [];
  view = computeView(); render();
}
let tokenBusy = null;
async function accessToken() {
  if (auth.access && Date.now() < auth.exp) return auth.access;
  if (!tokenBusy) tokenBusy = fetchToken().finally(() => { tokenBusy = null; });
  return tokenBusy;
}
async function fetchToken() {
  try {
    const j = await tokenRequest({ grant_type: 'refresh_token', refresh_token: auth.refresh });
    auth.access = j.access_token; auth.exp = Date.now() + (j.expires_in - 60) * 1000; return auth.access;
  } catch (e) {
    if (e.code === 'invalid_grant') { logout(); throw new Error('Dropbox-Anmeldung abgelaufen – bitte neu verbinden.'); }
    throw e;
  }
}
const dbxArg = o => JSON.stringify(o).replace(/[\u007f-￿]/g, c => '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4));
async function dbxDownload(path = DATA_PATH, signal) {
  const r = await net('https://content.dropboxapi.com/2/files/download', {
    method: 'POST', headers: { Authorization: 'Bearer ' + await accessToken(), 'Dropbox-API-Arg': dbxArg({ path }) }
  }, 45000, signal);
  if (r.status === 409) { const t = await r.text(); if (t.includes('not_found')) return null; throw new Error('Dropbox: ' + t.slice(0, 120)); }
  if (!r.ok) throw httpError(r);
  const metaHdr = r.headers.get('Dropbox-API-Result');
  const data = await r.json();
  let rev = metaHdr ? JSON.parse(metaHdr).rev : null;
  if (!rev) { const m = await dbxApi('files/get_metadata', { path }).catch(() => null); if (m) rev = m.rev; }
  return { data, rev };
}
async function dbxApi(ep, body, signal) {
  const r = await net('https://api.dropboxapi.com/2/' + ep, { method: 'POST', headers: { Authorization: 'Bearer ' + await accessToken(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 20000, signal);
  if (!r.ok) throw httpError(r); return r.json();
}
async function dbxPutFile(path, blob) {
  const r = await fetch('https://content.dropboxapi.com/2/files/upload', { method: 'POST',
    headers: { Authorization: 'Bearer ' + await accessToken(), 'Content-Type': 'application/octet-stream', 'Dropbox-API-Arg': dbxArg({ path, mode: 'add', autorename: true, mute: true }) }, body: blob });
  if (!r.ok) throw new Error('Hochladen fehlgeschlagen (' + r.status + ')'); return r.json();
}
async function dbxUpload(doc, rev, signal) {
  const mode = rev ? { '.tag': 'update', update: rev } : { '.tag': 'add' };
  const r = await net('https://content.dropboxapi.com/2/files/upload', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + await accessToken(), 'Content-Type': 'application/octet-stream',
      'Dropbox-API-Arg': dbxArg({ path: DATA_PATH, mode, autorename: false, mute: true, strict_conflict: true }) },
    body: new Blob([JSON.stringify(doc, null, 1)], { type: 'application/octet-stream' })
  }, 45000, signal);
  if (r.status === 409) return { conflict: true };
  if (!r.ok) throw httpError(r);
  const j = await r.json(); return { rev: j.rev };
}

/* ---------- Abgleich ----------
   Senden:    kurz nach jeder Änderung (PUSH_DELAY).
   Empfangen: Solange die App sichtbar ist, hält sie eine wartende Anfrage bei Dropbox offen (list_folder/longpoll);
              Dropbox antwortet, sobald sich im App-Ordner etwas ändert. Erst dann wird geladen – und nur, wenn
              wirklich einkauf.json neu ist. Klappt das Warten nicht, fragt die App alle FALLBACK ms nach. */
const PUSH_DELAY = 200, CYCLE = 20000, FALLBACK = 3000;
let syncTimer = null, syncing = null, syncAgain = false, syncCtl = null, syncFails = 0;
let needPull = true; // die Datei in der Dropbox ist (vielleicht) neuer als unser Stand
function scheduleSync(ms = PUSH_DELAY) { if (!connected()) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => sync(), ms); }
const pause = (ms, signal) => new Promise(ok => { setTimeout(ok, ms); if (signal) signal.addEventListener('abort', ok, { once: true }); });

/* Zusammengelegte Artikel: wartende Änderungen und die offene Seite auf die gemeinsame Kennung umstellen */
function settle(alias) {
  if (!Object.keys(alias).length) return;
  store.pending = store.pending.map(op => alias[op.id] ? { ...op, id: alias[op.id] } : op);
  document.querySelectorAll('[data-id]').forEach(el => { const to = alias[el.dataset.id]; if (to) el.dataset.id = to; });
  const m = location.hash.match(/^#\/artikel\/(.+)$/), to = m && alias[decodeURIComponent(m[1])];
  if (to) history.replaceState(null, '', location.pathname + '#/artikel/' + encodeURIComponent(to));
}
function adopt(remote) {
  if (remote.rev && remote.rev === store.rev) return;
  store.base = ensureDoc(remote.data); store.rev = remote.rev;
  const alias = applyOps(clone(store.base), store.pending.filter(op => isSeen(store.base, op)));
  store.pending = store.pending.filter(op => !isSeen(store.base, op)); // war trotz Abbruch schon angekommen
  settle(alias);
}
async function sync(manual) {
  if (!connected()) { if (manual) { toast('Noch nicht mit Dropbox verbunden'); location.hash = '#/einstellungen'; } return; }
  if (manual) needPull = true;
  if (syncing) { syncAgain = true; return syncing; }
  if (!needPull && !store.pending.length) return;
  clearTimeout(syncTimer);
  store.status = 'busy'; renderStatus();
  const ctl = syncCtl = new AbortController();
  syncing = (async () => {
    let retry = 0;
    try {
      for (let attempt = 0; attempt < 6; attempt++) {
        if (attempt > 1) await pause(Math.random() * 400, ctl.signal); // beide iPhones speichern gerade: etwas versetzen
        if (needPull) {
          needPull = false;
          let remote;
          try { remote = await dbxDownload(DATA_PATH, ctl.signal); } catch (e) { needPull = true; throw e; }
          if (ctl.signal.aborted) { needPull = true; throw new Error('abgebrochen'); }
          if (remote) adopt(remote); else store.rev = null; // Datei fehlt: unten neu anlegen
        }
        const sent = store.pending.length;
        if (!sent && store.rev) break;
        const doc = clone(store.base), alias = applyOps(doc, store.pending.slice(0, sent));
        Object.entries(doc.seen).sort((a, b) => b[1] - a[1]).forEach(([k, n], i) => { if (i >= 60 || n < Date.now() - 30 * 864e5) delete doc.seen[k]; });
        const up = await exclusive(() => dbxUpload(doc, store.rev, ctl.signal));
        if (up.conflict) { needPull = true; continue; } // jemand anderes hat gespeichert: neu laden, eigene Änderungen darauf anwenden
        if (ctl.signal.aborted) throw new Error('abgebrochen');
        store.base = doc; store.pending = store.pending.slice(sent); store.rev = up.rev; settle(alias);
        lsSet('offenOk2', false); // Watch-Dateien müssen neu geschrieben werden
        if (!store.pending.length && !needPull) break;
      }
      if (store.pending.length || needPull) retry = 1000;
      store.lastSync = Date.now(); store.status = 'ok'; store.error = ''; syncFails = 0;
    } catch (e) {
      if (!ctl.signal.aborted) {
        store.status = navigator.onLine === false ? 'offline' : 'err';
        store.error = e.name === 'AbortError' ? 'Dropbox antwortet nicht' : e.message || String(e);
        retry = Math.min(20000, 1000 * 2 ** syncFails++);
        if (manual) toast(store.status === 'offline' ? 'Offline – Änderungen bleiben gespeichert' : store.error);
      }
    } finally {
      persist(); view = computeView(); syncing = null;
      refreshView();
      if (syncAgain) { syncAgain = false; if (!retry) retry = PUSH_DELAY; }
      if (retry && document.visibilityState === 'visible') scheduleSync(retry);
      if (store.status === 'ok') sideWork();
    }
  })();
  return syncing;
}

/* Siri-Eingang und Watch-Dateien laufen nebenher und lassen dem Abgleich der Liste immer den Vortritt */
let side = null, sideAgain = false, sideCtl = null;
function sideWork() {
  if (side) { sideAgain = true; return; }
  const ctl = sideCtl = new AbortController();
  side = (async () => {
    try {
      do {
        sideAgain = false;
        if (!lsGet('offenOk2', false)) {
          const rev = store.rev;
          await writeOpenList(ctl.signal);
          if (store.rev === rev) lsSet('offenOk2', true); else sideAgain = true; // Liste hat sich inzwischen geändert
        }
        await processInbox(ctl.signal);
      } while (sideAgain && !ctl.signal.aborted);
    } catch (e) { console.warn('Watch/Eingang', e); } finally { side = null; }
  })();
}
async function sideFetch(url, opts, signal) {
  for (let i = 0; ; i++) {
    while (syncing) await syncing;
    const r = await exclusive(() => net(url, opts, signal ? 15000 : 45000, signal));
    if (r.status !== 429 || i >= 3) return r;
    await pause(1000 * (i + 1), signal);
  }
}

/* Auf Änderungen des anderen iPhones warten */
let cursor = null, watchCtl = null, lpFails = 0, lpPause = 0;
async function checkRemote(signal) {
  const compare = async rev => {
    while (syncing) await syncing; // läuft gerade unser eigener Upload? Dann erst dessen Stand abwarten
    if (rev !== store.rev) needPull = true;
  };
  if (!cursor) {
    const c = (await dbxApi('files/list_folder/get_latest_cursor', { path: '', recursive: false }, signal)).cursor;
    const m = await dbxApi('files/get_metadata', { path: DATA_PATH }, signal).catch(e => { if (e.status === 409) return {}; throw e; });
    cursor = c; await compare(m.rev); return;
  }
  for (let more = true; more;) {
    const j = await dbxApi('files/list_folder/continue', { cursor }, signal);
    cursor = j.cursor; more = j.has_more;
    const f = (j.entries || []).filter(e => e.path_lower === DATA_PATH).pop();
    if (f) await compare(f.rev);
  }
}
/* true = es gibt etwas Neues, false = Wartezeit vorbei */
async function longpoll(signal) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), CYCLE), stop = () => c.abort();
  signal.addEventListener('abort', stop, { once: true });
  try {
    const r = await fetch('https://notify.dropboxapi.com/2/files/list_folder/longpoll', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cursor, timeout: 30 }), signal: c.signal });
    if (!r.ok) throw httpError(r);
    const j = await r.json();
    if (j.backoff) lpPause = Date.now() + j.backoff * 1000;
    return !!j.changes;
  } catch (e) {
    if (c.signal.aborted) return false;
    throw e;
  } finally { clearTimeout(t); signal.removeEventListener('abort', stop); }
}
function stopWatch() { if (watchCtl) watchCtl.abort(); watchCtl = null; }
async function startWatch() {
  stopWatch();
  if (!connected() || document.visibilityState !== 'visible') return;
  const { signal } = watchCtl = new AbortController();
  let fails = 0, lpFailed = false;
  while (!signal.aborted) {
    let wait = 300;
    try {
      await checkRemote(signal);
      if (signal.aborted) break;
      fails = 0;
      if (lpFailed) { lpFailed = false; if (++lpFails >= 3) { lpFails = 0; lpPause = Date.now() + 300000; } } // Warten geht hier nicht, Nachfragen schon
      if (needPull || store.pending.length) await sync();
      else if (!syncing) { store.lastSync = Date.now(); store.status = 'ok'; store.error = ''; lsSet('lastSync', store.lastSync); renderStatus(); sideWork(); }
      if (signal.aborted) break;
      if (Date.now() < lpPause) wait = FALLBACK;
      else try { await longpoll(signal); lpFails = 0; } catch (e) { lpFailed = true; wait = FALLBACK; }
    } catch (e) {
      if (signal.aborted) break;
      if (e.status === 409) { cursor = null; wait = 1000; } // Merkzeichen abgelaufen: neu holen
      else {
        if (!syncing) { store.status = navigator.onLine === false ? 'offline' : 'err'; store.error = e.name === 'AbortError' ? 'Dropbox antwortet nicht' : e.message || String(e); renderStatus(); }
        wait = Math.min(20000, 2000 * 2 ** fails++);
      }
    }
    await pause(wait, signal);
  }
}
/* App geöffnet, wieder in den Vordergrund geholt oder wieder online: hängende Anfragen verwerfen, sofort abgleichen */
function wake() {
  if (!connected()) return;
  if (syncing) { syncAgain = true; syncCtl.abort(); }
  if (sideCtl) sideCtl.abort();
  writeChain = Promise.resolve();
  inboxAt = 0; syncFails = 0;
  sync(); startWatch();
}

const typing = () => !!document.querySelector('input:focus,textarea:focus,select:focus');
function statusInfo() {
  if (!connected()) return { cls: '', text: 'Nicht mit Dropbox verbunden – hier einrichten' };
  if (store.status === 'busy') return { cls: 'busy', text: 'Wird abgeglichen …' };
  if (store.status === 'offline') return { cls: 'busy', text: 'Offline – Änderungen werden später gespeichert' };
  if (store.status === 'err') return { cls: 'err', text: 'Abgleich fehlgeschlagen – erneut versuchen' };
  if (store.pending.length) return { cls: 'busy', text: 'Änderungen noch nicht gespeichert' };
  return { cls: 'ok', text: 'Dropbox synchron' + (store.lastSync ? ' · ' + fmtTime(store.lastSync) : '') };
}
function renderStatus() {
  document.querySelectorAll('[data-status]').forEach(el => { const s = statusInfo(); el.innerHTML = `<span class="dot ${s.cls}"></span>${esc(s.text)}`; });
  document.querySelectorAll('[data-act="refresh"]').forEach(b => b.classList.toggle('spin', store.status === 'busy'));
}

/* ---------- Siri und Apple Watch ----------
   Kurzbefehle schreiben Textdateien nach /einkauf-eingang/ (Name beginnt mit „abgehakt“ = abhaken, sonst = eintragen).
   Die App holt sie ab: erst in „verarbeitet“ verschieben (so übernimmt nur ein iPhone die Datei), dann lesen, dann löschen.
   /einkauf-offen.txt enthält die offenen Artikel der Hauptliste, eine Zeile je Artikel – die liest der Watch-Kurzbefehl. */
const INBOX = TEST ? '/einkauf-test-eingang' : '/einkauf-eingang';
const OPEN_FILE = TEST ? '/einkauf-test-offen.txt' : '/einkauf-offen.txt';
async function dbxText(path, signal) {
  const r = await sideFetch('https://content.dropboxapi.com/2/files/download', { method: 'POST', headers: { Authorization: 'Bearer ' + await accessToken(), 'Dropbox-API-Arg': dbxArg({ path }) } }, signal);
  if (!r.ok) throw new Error('Dropbox HTTP ' + r.status);
  return new TextDecoder('utf-8').decode(await r.arrayBuffer());
}
async function dbxApiRaw(ep, body, signal) {
  return sideFetch('https://api.dropboxapi.com/2/' + ep, { method: 'POST', headers: { Authorization: 'Bearer ' + await accessToken(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, signal);
}
const OPEN_DIR = TEST ? '/einkauf-test-offen' : '/einkauf-offen';
const fileSafe = t => t.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
// Für die Watch: Hauptliste ohne Zusatz, andere Läden mit „Laden – Artikel“
function watchItems() {
  const m = mainList(), out = m.watch === false ? [] : itemsOf(m.id).open.map(it => ({ it, line: itemLine(it) }));
  view.lists.filter(l => l.id !== m.id && l.watch !== false).forEach(l => itemsOf(l.id).open.forEach(it => out.push({ it, line: l.name + ' – ' + itemLine(it) })));
  return out;
}
async function writeOpenList(signal) {
  const lines = watchItems().map(x => x.line);
  const r = await sideFetch('https://content.dropboxapi.com/2/files/upload', { method: 'POST',
    headers: { Authorization: 'Bearer ' + await accessToken(), 'Content-Type': 'application/octet-stream', 'Dropbox-API-Arg': dbxArg({ path: OPEN_FILE, mode: 'overwrite', mute: true }) },
    body: new Blob([lines.join('\n') || ''], { type: 'application/octet-stream' }) }, signal);
  if (!r.ok) throw httpError(r);
  // Für die Watch: je offener Artikel eine leere Datei im Ordner /einkauf-offen – der Kurzbefehl liest nur die Dateinamen (JSON von einer festen Adresse)
  const want = [...new Set(lines.map(fileSafe).filter(Boolean))];
  const lr = await dbxApiRaw('files/list_folder', { path: OPEN_DIR }, signal);
  const have = lr.ok ? ((await lr.json()).entries || []).filter(e => e['.tag'] === 'file') : [];
  const haveNames = new Set(have.map(e => e.name));
  for (const e of have) if (!want.includes(e.name)) await dbxApiRaw('files/delete_v2', { path: e.path_lower }, signal);
  for (const n of want) if (!haveNames.has(n)) {
    await sideFetch('https://content.dropboxapi.com/2/files/upload', { method: 'POST',
      headers: { Authorization: 'Bearer ' + await accessToken(), 'Content-Type': 'application/octet-stream', 'Dropbox-API-Arg': dbxArg({ path: OPEN_DIR + '/' + n, mode: 'overwrite', mute: true }) },
      body: new Blob([''], { type: 'application/octet-stream' }) }, signal);
  }
}
let inboxAt = 0;
async function processInbox(signal) {
  if (Date.now() - inboxAt < CYCLE - 2000) return; inboxAt = Date.now();
  const r = await dbxApiRaw('files/list_folder', { path: INBOX }, signal);
  if (!r.ok) return; // Ordner gibt es noch nicht
  const files = ((await r.json()).entries || []).filter(e => e['.tag'] === 'file' && /\.txt$/i.test(e.name));
  let n = 0, m = 0;
  for (const f of files) {
    const to = INBOX + '/verarbeitet/' + uid() + '-' + f.name;
    const mv = await dbxApiRaw('files/move_v2', { from_path: f.path_lower, to_path: to, autorename: true });
    if (!mv.ok) continue; // hat schon ein anderes iPhone übernommen
    const path = (await mv.json()).metadata.path_lower;
    let text = '';
    try { text = await dbxText(path); } catch (e) { continue; }
    if (/^abgehakt/i.test(f.name)) {
      const open = watchItems();
      text.split(/\n+/).map(s => s.trim()).filter(Boolean).forEach(line => {
        const x = open.find(x => !x.used && (x.line === line || norm(x.line) === norm(line) || fileSafe(x.line) === line))
          || open.find(x => !x.used && x.it.list === mainList().id && norm(x.it.name) === norm(line));
        if (x) { x.used = true; commit({ t: 'check', id: x.it.id, on: true, by: 'Watch' }, true); m++; }
      });
    } else {
      n += addItems(mainList().id, text, 'Siri', true).added.length;
    }
    await dbxApiRaw('files/delete_v2', { path }).catch(() => {});
  }
  if (n || m) { view = computeView(); toast([n ? `${n} per Siri eingetragen` : '', m ? `${m} auf der Watch abgehakt` : ''].filter(Boolean).join(' · ')); }
}

/* ---------- Ansichten ---------- */
function route() {
  const h = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  if (h[0] === 'liste' && listById(h[1])) return { v: 'list', id: h[1], edit: h[2] === 'bearbeiten' };
  if (h[0] === 'artikel' && view.items[h[1]]) return { v: 'item', id: h[1] };
  if (h[0] === 'listen') return { v: 'lists' };
  if (h[0] === 'bereiche') return { v: 'areas' };
  if (h[0] === 'siri') return { v: 'siri' };
  if (h[0] === 'einstellungen') return { v: 'settings' };
  return { v: 'home' };
}
function topBar(backHref, backLabel, right = '') {
  return `<div class="bar">${backHref ? `<a class="iconbtn backbtn" href="${backHref}" aria-label="Zurück${backLabel ? ' zu ' + esc(backLabel) : ''}">${I.back}</a>` : `<a class="who" href="#/einstellungen">${who() ? esc(who()) : 'Jörg oder Anne? Hier wählen'}</a>`}<div class="icons">${right}</div></div>`;
}
const foot = () => `<a class="foot" href="#/einstellungen" data-status></a>`;
const dotIcon = c => `<span class="listicon" style="background:${color(c)[0]}"><span style="background:${color(c)[1]}"></span></span>`;

function vHome() {
  const m = mainList(), mi = itemsOf(m.id);
  const latest = Object.values(view.items).filter(it => it.list === m.id && !it.done).sort((a, b) => String(b.added).localeCompare(String(a.added)))[0];
  const others = view.lists.filter(l => !l.main);
  return `<div class="screen">
    <header class="top">${topBar('', '', `<a class="iconbtn" href="#/listen" aria-label="Listen bearbeiten">${I.pen}</a>`)}<h1>Einkauf</h1></header>
    <main class="content">
      <a class="maincard" href="#/liste/${esc(m.id)}" style="--mbg:${color(m.color)[0]};--mfg:${color(m.color)[1]};--mdk:${color(m.color)[2]}">
        <span class="mtop"><span class="mname">${esc(m.name)}</span><span class="mcount">${mi.open.length ? mi.open.length + ' offen' : 'alles da'}</span></span>
        ${mi.open.length ? `<span class="mprev">${esc(mi.open.slice(0, 8).map(x => x.name).join(', '))}${mi.open.length > 8 ? ' …' : ''}</span>` : '<span class="mprev">Nichts auf der Liste. Antippen und eintragen.</span>'}
        ${latest ? `<span class="mlast">Zuletzt${latest.by ? ': ' + esc(latest.by) + ' hat' : ':'} „${esc(latest.name)}“ eingetragen · ${fmtTime(latest.added)}</span>` : ''}
        ${mi.done.length ? `<span class="mlast">${mi.done.length} im Wagen</span>` : ''}
      </a>
      <section class="group"><div class="grouphead"><span class="grouptitle">Weitere Läden</span></div>
        ${others.length ? `<div class="shopgrid">${others.map(l => { const x = itemsOf(l.id), c = color(l.color); return `<a class="maincard small" href="#/liste/${esc(l.id)}" style="--mbg:${c[0]};--mfg:${c[1]};--mdk:${c[2]}">
          <span class="mtop"><span class="mname">${esc(l.name)}</span><span class="mcount">${x.open.length ? x.open.length + ' offen' : 'leer'}</span></span>
          ${x.open.length ? `<span class="mprev">${esc(x.open.slice(0, 4).map(y => y.name).join(', '))}${x.open.length > 4 ? ' …' : ''}</span>` : ''}</a>`; }).join('')}</div>` : ''}
        <button class="dashed" data-act="newList">${I.plus} Neue Liste</button>
      </section>
      <a class="sirihint" href="#/siri">${I.mic}<span><b>„Hey Siri, Einkaufszettel“</b> – dann sagen, was fehlt. Abhaken geht auch auf der Watch. <u>Einrichten</u></span></a>
    </main>
    ${foot()}
  </div>`;
}

let addText = '';
function suggestions(listId) {
  const onList = new Set(Object.values(view.items).filter(it => it.list === listId && !it.done).map(it => itemKey(it.name)));
  const q = norm(addText.split(/[,\n]/).pop());
  let h = Object.entries(view.history).filter(([k]) => !onList.has(k));
  if (q) h = h.filter(([k]) => k.includes(q) && k !== q).sort((a, b) => (b[0].startsWith(q) - a[0].startsWith(q)) || b[1].n - a[1].n);
  else h = h.sort((a, b) => b[1].n - a[1].n || String(b[1].last).localeCompare(String(a[1].last)));
  return h.slice(0, q ? 6 : 10).map(([k, x]) => ({ k, name: x.name }));
}
function chipsHtml(listId) {
  const s = suggestions(listId);
  return s.map(x => `<button class="sugg" data-act="sugg" data-name="${esc(x.name)}">${esc(x.name)}</button>`).join('');
}
let swipeOpenId = null;
const SWIPE_WIDTH = 96;
function itemRow(it, edit) {
  const q = it.qty ? `<span class="qty">${esc(it.qty)}</span>` : '';
  const row = edit && !it.done
    ? `<a class="row item" href="#/artikel/${esc(it.id)}"><span class="label">${esc(it.name)}</span>${q}<span class="chev">${I.chev}</span></a>`
    : `<button class="row item${it.done ? ' done' : ''}" data-act="toggle" data-id="${esc(it.id)}"><span class="check${it.done ? ' on' : ''}">${it.done ? I.tick() : ''}</span><span class="label">${esc(it.name)}</span>${q}</button>`;
  const open = swipeOpenId === it.id;
  return `<div class="swipe-row${open ? ' swipe-open' : ''}" data-item-id="${esc(it.id)}"><button type="button" class="swipe-delete" data-act="swipeDelete" data-id="${esc(it.id)}" aria-label="${esc(it.name)} löschen" aria-hidden="${!open}" tabindex="${open ? 0 : -1}">Löschen</button>${row}</div>`;
}
function vList(id, edit) {
  const l = listById(id), { open, done } = itemsOf(id);
  let body = '';
  if (!open.length) body = `<div class="card"><div class="empty">${done.length ? 'Alles im Wagen.' : 'Die Liste ist leer.'}</div></div>`;
  else if (showAreas() || edit) {
    const groups = [];
    open.forEach(it => { const a = area(it.area); let g = groups[groups.length - 1]; if (!g || g.a.id !== a.id) groups.push(g = { a, items: [] }); g.items.push(it); });
    body = groups.map(g => `<section class="group"><div class="grouphead"><span class="grouptitle"><span class="adot" style="background:${color(g.a.color)[1]}"></span>${esc(g.a.name)}</span></div>
      <div class="card">${g.items.map(it => itemRow(it, edit)).join('')}</div></section>`).join('');
  } else body = `<div class="card">${open.map(it => itemRow(it, edit)).join('')}</div>`;
  const doneHtml = done.length ? `<section class="group"><div class="grouphead"><span class="grouptitle">Im Wagen · ${done.length}</span><span class="hint">Kreis antippen holt zurück</span></div>
    <div class="card donecard">${done.map(it => itemRow(it, false)).join('')}</div></section>` : '';
  return `<div class="screen">
    <header class="top">${topBar('#/', 'Übersicht', edit ? `<a class="textbtn strong" href="#/liste/${esc(id)}">Fertig</a>` : `<a class="iconbtn" href="#/liste/${esc(id)}/bearbeiten" aria-label="Bearbeiten">${I.pen}</a>`)}
      <div class="titlerow"><h1>${esc(l.name)}</h1><span class="count">${open.length ? open.length + ' offen' : ''}</span></div>
      ${edit ? '<p class="sub" style="margin:0">Artikel antippen, um Menge, Bereich oder Liste zu ändern. Tipp: In der normalen Liste geht das auch mit langem Drücken.</p>' : `<form class="addform" data-act="add"><label class="sr" for="addinput">Artikel eintragen</label>${I.plus}<input id="addinput" enterkeyhint="done" autocomplete="off" autocorrect="on" placeholder="Was fehlt? z. B. 2 Milch" value="${esc(addText)}"></form>
      <div class="chips" id="chips">${chipsHtml(id)}</div>`}
    </header>
    <main class="content list">${body}${edit ? '' : doneHtml}
      ${edit ? `<a class="secondary linkbtn" href="#/bereiche">Bereiche und Reihenfolge im Laden</a>` : ''}
    </main>
    ${done.length && !edit ? `<div class="bottom"><button class="primary" data-act="finish" data-id="${esc(id)}">Einkauf fertig</button><div class="bottomrow"><span data-status></span></div></div>` : foot()}
  </div>`;
}

let delAsk = null, itemBack = '';
function vItem(id) {
  const it = view.items[id], back = itemBack || `#/liste/${esc(it.list)}/bearbeiten`;
  return `<div class="screen">
    <header class="top">${topBar(back, 'Liste')}<h1>${esc(it.name)}</h1></header>
    <main class="content">
      <div class="card">
        <div class="field"><label for="iname">Artikel</label><input id="iname" data-act="iname" data-id="${esc(id)}" value="${esc(it.name)}" autocomplete="off"></div>
        <div class="field"><label for="iqty">Menge (freiwillig)</label><input id="iqty" data-act="iqty" data-id="${esc(id)}" value="${esc(it.qty)}" placeholder="z. B. 2 oder 500 g" autocomplete="off"></div>
      </div>
      <section class="group"><div class="grouphead"><span class="grouptitle">Bereich im Laden</span></div>
        <div class="pickgrid">${view.areas.map(a => `<button class="pick ${area(it.area).id === a.id ? 'on' : ''}" data-act="setArea" data-id="${esc(id)}" data-area="${esc(a.id)}"><span class="adot" style="background:${color(a.color)[1]}"></span>${esc(a.name)}</button>`).join('')}</div>
        <form class="addform plain" data-act="addAreaFor" data-id="${esc(id)}" style="margin-top:10px"><label class="sr" for="newarea">Neuer Bereich</label>${I.plus}<input id="newarea" placeholder="Neuer Bereich, z. B. Fertiggerichte" autocomplete="off" enterkeyhint="done"></form>
        <p class="hint">Die App merkt sich das: „${esc(it.name)}“ landet künftig immer hier. Wo ein neuer Bereich im Laden liegt, stellst du unter „Bereiche und Reihenfolge im Laden“ ein.</p>
      </section>
      ${view.lists.length > 1 ? `<section class="group"><div class="grouphead"><span class="grouptitle">Liste</span></div>
        <div class="pickgrid">${view.lists.map(l => `<button class="pick ${it.list === l.id ? 'on' : ''}" data-act="setItemList" data-id="${esc(id)}" data-list="${esc(l.id)}"><span class="adot" style="background:${color(l.color)[1]}"></span>${esc(l.name)}</button>`).join('')}</div></section>` : ''}
      ${delAsk === id ? `<div class="card"><div class="para">„${esc(it.name)}“ von der Liste nehmen?</div><div class="btnrow"><button class="secondary" data-act="delNo">Abbrechen</button><button class="secondary danger" data-act="delYes" data-id="${esc(id)}">Löschen</button></div></div>`
        : `<button class="secondary danger" data-act="delAsk" data-id="${esc(id)}">Von der Liste nehmen</button>`}
    </main>
  </div>`;
}

function swatches(act, id, cur) {
  return `<div class="swatches">${FARB_NAMEN.map(f => `<button class="swatch ${cur === f ? 'on' : ''}" style="background:${FARBEN[f][0]};border-color:${FARBEN[f][1]}" data-act="${act}" data-id="${esc(id)}" data-color="${f}" aria-label="Farbe ${f}"><span style="background:${FARBEN[f][1]}"></span></button>`).join('')}</div>`;
}
let listDel = null, areaDel = null;
function vLists() {
  return `<div class="screen">
    <header class="top">${topBar('#/', 'Übersicht')}<h1>Listen</h1></header>
    <main class="content">
      <div data-order="lists">${view.lists.map((l, i) => `<div class="card catitem" data-id="${esc(l.id)}">
        <div class="erow">${dotIcon(l.color)}<input class="catinput" data-act="listName" data-id="${esc(l.id)}" value="${esc(l.name)}" aria-label="Name der Liste">
          <span class="draghandle" aria-label="Zum Verschieben ziehen">${I.grip}</span></div>
        ${swatches('listColor', l.id, l.color)}
        <button class="watchrow" data-act="listWatch" data-id="${esc(l.id)}"><span class="check ${l.watch !== false ? 'on' : ''}">${l.watch !== false ? I.tick() : ''}</span><span>Auf der Watch zeigen</span></button>
        ${l.main ? '<p class="hint" style="padding:0 14px 12px">Hauptliste: hier landet alles, was per Siri kommt.</p>'
          : listDel === l.id ? `<div class="btnrow"><button class="secondary" data-act="listDelNo">Abbrechen</button><button class="secondary danger" data-act="listDelYes" data-id="${esc(l.id)}">Liste mit ${itemsOf(l.id).open.length + itemsOf(l.id).done.length} Artikeln löschen</button></div>`
          : `<div class="btnrow"><button class="smallbtn" data-act="listDel" data-id="${esc(l.id)}">Liste löschen</button></div>`}
      </div>`).join('')}</div>
      <button class="dashed" data-act="newList">${I.plus} Neue Liste</button>
      <a class="secondary linkbtn" href="#/bereiche">Bereiche und Reihenfolge im Laden</a>
    </main>
    ${foot()}
  </div>`;
}
function vAreas() {
  return `<div class="screen">
    <header class="top">${topBar('javascript:history.back()', 'Zurück')}<h1>Bereiche</h1><p class="sub" style="margin:0">So sortiert die App die Liste – in der Reihenfolge eures Wegs durch den Laden.</p></header>
    <main class="content">
      <div class="card" data-order="areas">${view.areas.map((a, i) => `<div class="catitem" data-id="${esc(a.id)}"><div class="erow arow">
        <span class="adot big" style="background:${color(a.color)[1]}"></span>
        <input class="catinput" data-act="areaName" data-id="${esc(a.id)}" value="${esc(a.name)}" aria-label="Name des Bereichs">
        <button class="iconbtn small" data-act="areaOpen" data-id="${esc(a.id)}" aria-label="Farbe und Löschen">${I.pen}</button>
        <span class="draghandle" aria-label="Zum Verschieben ziehen">${I.grip}</span>
      </div>${areaOpen === a.id ? `${swatches('areaColor', a.id, a.color)}${a.id === 'sonst' ? '' : areaDel === a.id ? `<div class="btnrow"><button class="secondary" data-act="areaDelNo">Abbrechen</button><button class="secondary danger" data-act="areaDelYes" data-id="${esc(a.id)}">Löschen (Artikel → Sonstiges)</button></div>` : `<div class="btnrow"><button class="smallbtn" data-act="areaDel" data-id="${esc(a.id)}">Bereich löschen</button></div>`}` : ''}</div>`).join('')}</div>
      <form class="addform plain" data-act="addArea"><label class="sr" for="areainput">Neuer Bereich</label>${I.plus}<input id="areainput" placeholder="Neuer Bereich" autocomplete="off"></form>
    </main>
    ${foot()}
  </div>`;
}
let areaOpen = null;

function vLogin() {
  const code = codeLogin() || (lsGet('verifier', null) && !lsGet('withRedirect', false));
  return `<div class="screen"><div class="login">
    <img src="apple-touch-icon.png?v=1" alt="" style="width:96px;height:96px;border-radius:22px">
    <h2 style="margin:0;font-size:26px">Einkauf</h2>
    <p class="sub" style="max-width:320px">Die Einkaufsliste liegt in eurer Dropbox. Ohne Verbindung wird nichts angezeigt.</p>
    <a class="primary" data-act="login" href="${esc(loginHref(!codeLogin()))}" ${codeLogin() ? 'target="_blank" rel="noopener"' : ''} style="max-width:340px">Verbindung zur Dropbox herstellen</a>
    ${code ? `<form class="field" data-act="code" style="width:100%;max-width:340px;border:0;padding:0"><label for="code">Nach der Anmeldung zeigt Dropbox einen Code. Kopieren und hier einfügen:</label>
      <input id="code" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Code einfügen"><button class="secondary" style="margin-top:6px">Code bestätigen</button></form>` : ''}
    <p class="hint" style="max-width:320px">Tipp: In Safari über Teilen › Zum Home-Bildschirm ablegen, dann über das Symbol öffnen und dort verbinden.</p>
  </div></div>`;
}
function vSettings() {
  const pendingCode = lsGet('verifier', null) && !lsGet('withRedirect', false), conn = connected();
  return `<div class="screen">
    <header class="top">${topBar('#/', 'Übersicht', `<button class="iconbtn" data-act="refresh" aria-label="Aktualisieren">${I.refresh}</button>`)}<h1>Einstellungen</h1></header>
    <main class="content">
      <section class="group"><div class="grouphead"><span class="grouptitle">Dieses iPhone</span></div>
        <div class="card">
          <div class="para">Wer benutzt es?</div>
          <div class="seg">${['Jörg', 'Anne'].map(n => `<button class="${who() === n ? 'on' : ''}" data-act="who" data-name="${n}">${n}</button>`).join('')}</div>
          <div class="para">Ansicht der Liste</div>
          <div class="seg"><button class="${showAreas() ? 'on' : ''}" data-act="areasOn" data-on="1">Mit Bereichen</button><button class="${showAreas() ? '' : 'on'}" data-act="areasOn" data-on="0">Schlichte Liste</button></div>
          <p class="hint" style="padding:0 14px 12px">Die Reihenfolge ist in beiden Fällen die des Ladens; die schlichte Liste lässt nur die Überschriften weg.</p>
        </div>
      </section>
      <section class="group"><div class="grouphead"><span class="grouptitle">Siri und Apple Watch</span></div>
        <div class="card"><a class="row" href="#/siri"><span class="label">Kurzbefehle einrichten</span><span class="chev">${I.chev}</span></a>
        <a class="row" href="#/bereiche"><span class="label">Bereiche und Reihenfolge im Laden</span><span class="chev">${I.chev}</span></a></div>
      </section>
      <section class="group"><div class="grouphead"><span class="grouptitle">Dropbox</span></div>
        <div class="card">
          <div class="para">${conn ? '<b>Verbunden.</b> Die Liste liegt in eurer Dropbox unter <b>Apps › Wohnmobil-Checkliste › einkauf.json</b>.'
            : 'Meldet euch auf jedem iPhone einmal mit eurem <b>gemeinsamen Dropbox-Konto</b> an. Danach wird die Liste automatisch abgeglichen.'}</div>
          <div class="para" data-status style="display:flex;align-items:center;gap:8px;padding-top:0"></div>
          ${conn ? `<div class="btnrow"><button class="secondary" data-act="refresh">Jetzt abgleichen</button><button class="secondary danger" data-act="logout">Abmelden</button></div>`
          : `<div class="btnrow"><a class="primary" data-act="login" href="${esc(loginHref(!codeLogin()))}" ${codeLogin() ? 'target="_blank" rel="noopener"' : ''}>Mit Dropbox anmelden</a></div>
            ${pendingCode || codeLogin() ? `<form class="field" data-act="code"><label for="code">Code von Dropbox:</label>
              <input id="code" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Code einfügen"><button class="secondary" style="margin-top:6px">Code bestätigen</button></form>` : ''}`}
        </div>
        ${store.error && conn ? `<p class="hint">Letzter Fehler: ${esc(store.error)}</p>` : ''}
      </section>
      <section class="group"><div class="grouphead"><span class="grouptitle">Sicherung</span></div>
        <div class="card"><div class="para">Dropbox hebt frühere Versionen von <b>einkauf.json</b> auf. Zusätzlich als Datei sichern:</div>
          <div class="btnrow"><button class="secondary" data-act="export">Exportieren</button></div></div>
      </section>
      <p class="hint" style="text-align:center">Version ${APP_VERSION}</p>
    </main>
  </div>`;
}
function vSiri() {
  const step = (n, t) => `<li><span class="stepn">${n}</span><span>${t}</span></li>`;
  return `<div class="screen">
    <header class="top">${topBar('#/einstellungen', 'Einstellungen')}<h1>Siri und Watch</h1></header>
    <main class="content">
      <div class="card"><div class="para">Zwei fertige Kurzbefehle liegen in eurer Dropbox: <b>„Einkauf“</b> (eintragen per Siri, nach dem Hinzufügen in <b>„Einkaufszettel“</b> umbenennen, damit Siri nicht die Erinnerungen nimmt) und <b>„Einkauf abhaken“</b> (für die Apple Watch).</div>
        <ol class="steps">
          ${step(1, 'Hier auf <b>Schlüssel kopieren</b> tippen.')}
          ${step(2, 'Die <b>Dropbox-App</b> öffnen: Apps › Wohnmobil-Checkliste › <b>kurzbefehle</b>.')}
          ${step(3, '<b>Einkauf.shortcut</b> antippen, Teilen › <b>Kurzbefehle</b>. Bei der Frage nach dem Schlüssel einfügen, dann „Kurzbefehl hinzufügen“.')}
          ${step(4, 'Dasselbe mit <b>Einkauf abhaken.shortcut</b>.')}
        </ol>
        <div class="btnrow"><button class="primary" data-act="copyKey">Schlüssel kopieren</button></div>
        <p class="hint" style="padding:0 14px 12px">Der Schlüssel gibt nur Zugriff auf den App-Ordner „Wohnmobil-Checkliste“ in eurer Dropbox. Nicht weitergeben.</p></div>
      <section class="group"><div class="grouphead"><span class="grouptitle">So geht es</span></div>
        <div class="card"><div class="para"><b>„Hey Siri, Einkaufszettel“</b> – dann sagen, was fehlt, z. B. „Milch, Butter und zwei Gurken“. Landet in der Liste „${esc(mainList().name)}“.</div>
        <div class="para" style="padding-top:0"><b>Watch:</b> Kurzbefehl „Einkauf abhaken“ antippen, die Artikel im Wagen auswählen, „Fertig“.</div></div>
      </section>
      <p class="hint">Die App holt neue Einträge bei jedem Abgleich ab (beim Öffnen und alle 20 Sekunden).</p>
    </main>
  </div>`;
}

/* ---------- Rendern ---------- */
let lastRouteKey = '';
let lastHtml = '', viewDirty = false;
function viewHtml(r) {
  return !connected() ? vLogin() : r.v === 'list' ? vList(r.id, r.edit) : r.v === 'item' ? vItem(r.id) : r.v === 'lists' ? vLists()
    : r.v === 'areas' ? vAreas() : r.v === 'siri' ? vSiri() : r.v === 'settings' ? vSettings() : vHome();
}
/* Anzeige nach einem Abgleich: nie unter dem Finger oder beim Tippen austauschen */
let fingerDown = false;
function refreshView() {
  renderStatus();
  if (fingerDown) { viewDirty = true; return; }
  const r = route(), html = viewHtml(r);
  if (html === lastHtml) { viewDirty = false; return; }
  if (!typing()) { render(); return; }
  if (document.activeElement.id !== 'addinput' || r.v !== 'list' || r.edit) { viewDirty = true; return; }
  // Eingabefeld ist offen: nur die Liste darunter erneuern, Feld und Tastatur bleiben
  const t = document.createElement('template'); t.innerHTML = html;
  const neu = t.content.firstElementChild, alt = $('#app').firstElementChild;
  $('.titlerow', alt).replaceWith($('.titlerow', neu)); $('#chips', alt).replaceWith($('#chips', neu));
  while (alt.lastElementChild !== $('header', alt)) alt.lastElementChild.remove();
  alt.append(...[...neu.children].slice(1));
  lastHtml = html; viewDirty = false; renderStatus();
}
const flushView = () => setTimeout(() => { if (viewDirty) refreshView(); }, 350); // erst den Klick durchlassen
document.addEventListener('pointerdown', () => { fingerDown = true; }, true);
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => { fingerDown = false; flushView(); }, true));
document.addEventListener('focusout', flushView);
function render() {
  viewDirty = false;
  const r = route(), key = r.v + (r.id || '') + (r.edit ? 'e' : '');
  const sy = key === lastRouteKey ? window.scrollY : 0;
  const html = lastHtml = viewHtml(r);
  $('#app').innerHTML = html;
  renderStatus();
  window.scrollTo(0, sy);
  lastRouteKey = key;
  wakeLock(r.v === 'list' && !r.edit);
}
/* Im Laden bleibt der Bildschirm an */
let lock = null;
async function wakeLock(on) {
  try {
    if (on && !lock && navigator.wakeLock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
    if (!on && lock) { const l = lock; lock = null; await l.release(); }
  } catch (e) { lock = null; }
}

/* ---------- Aktionen ---------- */
function newListAsk() {
  const name = (prompt('Name der neuen Liste (z. B. dm, Baumarkt):') || '').trim();
  if (!name) return;
  const id = norm(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + uid().slice(-4);
  const used = new Set(view.lists.map(l => l.color));
  commit({ t: 'addList', id, name, color: ['rosa', 'orange', 'petrol', 'violett', 'gelb', 'gruen', 'rot', 'grau'].find(c => !used.has(c)) || 'grau' }, true);
  location.hash = '#/liste/' + encodeURIComponent(id);
}
function addFromInput(listId) {
  const inp = $('#addinput'); if (!inp) return;
  const text = inp.value; if (!text.trim()) return;
  const { added, dup } = addItems(listId, text, who());
  addText = ''; view = computeView(); render();
  const i2 = $('#addinput'); if (i2) i2.focus();
  if (dup.length && !added.length) toast(`„${dup.join('“, „')}“ steht schon drauf`);
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, id = b.dataset.id;
  if (a === 'login') { if (!rememberLogin(!codeLogin())) { e.preventDefault(); toast('Einen Moment …'); } return; }
  if (['code', 'add', 'addArea', 'addAreaFor'].includes(a) || b.tagName === 'INPUT' || b.tagName === 'FORM') return;
  e.preventDefault();
  switch (a) {
    case 'refresh': sync(true); break;
    case 'logout': logout(); break;
    case 'toggle': { const it = view.items[id]; if (!it) break;
      const c = b.querySelector('.check'), cx = c ? c.getBoundingClientRect().right + 14 : 0;
      if (e.clientX && e.clientX > cx) { itemBack = location.hash; location.hash = '#/artikel/' + encodeURIComponent(id); break; } // Text antippen → bearbeiten
      commit({ t: 'check', id, on: !it.done, by: who() }); break; }
    case 'swipeDelete': {
      if (swipeOpenId !== id || !view.items[id]) break;
      swipeOpenId = null; commit({ t: 'del', id }); toast('Artikel gelöscht'); break;
    }
    case 'finish': commit({ t: 'finish', list: id }); toast('Gut eingekauft'); break;
    case 'sugg': {
      const r = route(), inp = $('#addinput'), wasFocused = document.activeElement === inp;
      addItems(r.id, b.dataset.name, who()); addText = ''; view = computeView(); render();
      if (wasFocused) { const i2 = $('#addinput'); if (i2) i2.focus(); } break;
    }
    case 'newList': newListAsk(); break;
    case 'setArea': commit({ t: 'set', id, patch: { area: b.dataset.area } }); break;
    case 'setItemList': commit({ t: 'set', id, patch: { list: b.dataset.list } }); break;
    case 'delAsk': delAsk = id; render(); break;
    case 'delNo': delAsk = null; render(); break;
    case 'delYes': { const l = view.items[id].list; delAsk = null; commit({ t: 'del', id }, true); location.hash = itemBack || '#/liste/' + encodeURIComponent(l) + '/bearbeiten'; break; }
    case 'moveList': commit({ t: 'moveList', id, dir: +b.dataset.dir }); break;
    case 'listWatch': { const l = listById(id); if (l) commit({ t: 'setList', id, patch: { watch: l.watch === false } }); break; }
    case 'listColor': commit({ t: 'setList', id, patch: { color: b.dataset.color } }); break;
    case 'listDel': listDel = id; render(); break;
    case 'listDelNo': listDel = null; render(); break;
    case 'listDelYes': listDel = null; commit({ t: 'delList', id }); break;
    case 'moveArea': commit({ t: 'moveArea', id, dir: +b.dataset.dir }); break;
    case 'areaOpen': areaOpen = areaOpen === id ? null : id; areaDel = null; render(); break;
    case 'areaColor': commit({ t: 'setArea', id, patch: { color: b.dataset.color } }); break;
    case 'areaDel': areaDel = id; render(); break;
    case 'areaDelNo': areaDel = null; render(); break;
    case 'areaDelYes': areaDel = null; areaOpen = null; commit({ t: 'delArea', id }); break;
    case 'who': lsSet('who', b.dataset.name); render(); break;
    case 'areasOn': lsSet('areas', b.dataset.on === '1'); render(); break;
    case 'copyKey': try { await navigator.clipboard.writeText(auth.refresh || ''); toast('Schlüssel kopiert'); } catch (err) { prompt('Schlüssel zum Kopieren:', auth.refresh || ''); } break;
    case 'export': {
      const blob = new Blob([JSON.stringify(view, null, 1)], { type: 'application/json' });
      const u = URL.createObjectURL(blob), x = document.createElement('a');
      x.href = u; x.download = 'einkauf-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(x); x.click(); x.remove();
      setTimeout(() => URL.revokeObjectURL(u), 4000); break;
    }
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'addinput') { addText = e.target.value; const c = $('#chips'); if (c) c.innerHTML = chipsHtml(route().id); }
});
document.addEventListener('change', e => {
  const t = e.target, id = t.dataset.id, v = (t.value || '').trim();
  if (t.dataset.act === 'iname' && v && view.items[id] && v !== view.items[id].name) commit({ t: 'set', id, patch: { name: v } }, true);
  if (t.dataset.act === 'iqty' && view.items[id]) commit({ t: 'set', id, patch: { qty: v } }, true);
  if (t.dataset.act === 'listName' && v) commit({ t: 'setList', id, patch: { name: v } }, true);
  if (t.dataset.act === 'areaName' && v) commit({ t: 'setArea', id, patch: { name: v } }, true);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('.catinput, #iname, #iqty')) { e.preventDefault(); e.target.blur(); }
});
document.addEventListener('submit', async e => {
  const f = e.target, a = f.dataset.act; e.preventDefault();
  if (a === 'add') { addFromInput(route().id); return; }
  if (a === 'addArea') {
    const v = f.querySelector('input').value.trim(); if (!v) return;
    commit({ t: 'addArea', id: norm(v).replace(/[^a-z0-9]+/g, '-') + '-' + uid().slice(-4), name: v, color: 'grau' }); return;
  }
  if (a === 'addAreaFor') {
    const v = f.querySelector('input').value.trim(), iid = f.dataset.id; if (!v || !view.items[iid]) return;
    const ex = view.areas.find(x => norm(x.name) === norm(v));
    const aid = ex ? ex.id : norm(v).replace(/[^a-z0-9]+/g, '-') + '-' + uid().slice(-4);
    if (!ex) commit({ t: 'addArea', id: aid, name: v, color: 'grau' });
    commit({ t: 'set', id: iid, patch: { area: aid } });
    toast(`„${view.items[iid].name}“ → ${v}`); return;
  }
  if (a === 'code') {
    const v = f.querySelector('input').value; if (!v.trim()) return;
    try { await finishLogin(v); toast('Mit Dropbox verbunden'); location.hash = '#/'; render(); wake(); } catch (err) { toast('Anmeldung fehlgeschlagen: ' + err.message); }
  }
});

/* Artikel nach links wischen: Löschen sichtbar machen. Vertikal scrollen und langes Drücken bleiben erhalten. */
let itemGesture = null, suppressItemClickUntil = 0;
function setSwipeOpen(id) {
  swipeOpenId = id;
  document.querySelectorAll('.swipe-row').forEach(w => {
    const open = w.dataset.itemId === id;
    w.classList.toggle('swipe-open', open);
    w.classList.remove('swipe-dragging');
    w.querySelector('.row.item').style.removeProperty('--swipe-x');
    const del = w.querySelector('.swipe-delete');
    del.setAttribute('aria-hidden', String(!open));
    del.tabIndex = open ? 0 : -1;
  });
}
function swipeTarget(wasOpen, dx) {
  return wasOpen ? dx <= 32 : dx <= -40;
}
document.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0) return;
  suppressItemClickUntil = 0;
  if (itemGesture) { clearTimeout(itemGesture.timer); itemGesture = null; }
  const row = e.target.closest('.swipe-row > .row.item');
  if (!row) {
    if (!e.target.closest('.swipe-delete')) setSwipeOpen(null);
    return;
  }
  const wrap = row.parentElement, id = wrap.dataset.itemId;
  if (swipeOpenId && swipeOpenId !== id) setSwipeOpen(null);
  const g = itemGesture = { row, wrap, id, pointer: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, mode: '', wasOpen: swipeOpenId === id, timer: null };
  if (e.pointerType === 'touch' && !g.wasOpen && row.dataset.act === 'toggle') {
    g.timer = setTimeout(() => {
      if (itemGesture !== g || g.mode || !row.isConnected) return;
      g.mode = 'long'; suppressItemClickUntil = Date.now() + 800;
      if (navigator.vibrate) navigator.vibrate(10);
      itemBack = location.hash; location.hash = '#/artikel/' + encodeURIComponent(id);
    }, 550);
  }
});
document.addEventListener('pointermove', e => {
  const g = itemGesture;
  if (!g || g.pointer !== e.pointerId || !g.row.isConnected || g.mode === 'long' || g.mode === 'vertical') return;
  const dx = e.clientX - g.x, dy = e.clientY - g.y;
  if (Math.abs(dx) > 8 || Math.abs(dy) > 8) clearTimeout(g.timer);
  if (!g.mode) {
    if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { g.mode = 'vertical'; return; }
    if (Math.abs(dx) <= 10 || Math.abs(dx) <= Math.abs(dy)) return;
    g.mode = 'swipe';
    g.wrap.classList.add('swipe-dragging');
    try { g.row.setPointerCapture(e.pointerId); } catch (_) {}
  }
  if (g.mode === 'swipe') {
    if (e.cancelable) e.preventDefault();
    g.dx = dx;
    const shift = Math.min(0, Math.max(-SWIPE_WIDTH, (g.wasOpen ? -SWIPE_WIDTH : 0) + dx));
    g.row.style.setProperty('--swipe-x', shift + 'px');
  }
}, { passive: false });
function endItemGesture(e, cancelled) {
  const g = itemGesture;
  if (!g || g.pointer !== e.pointerId) return;
  clearTimeout(g.timer); itemGesture = null;
  if (g.mode === 'swipe') {
    suppressItemClickUntil = Date.now() + 800;
    if (g.row.isConnected) setSwipeOpen((cancelled ? g.wasOpen : swipeTarget(g.wasOpen, g.dx)) ? g.id : null);
  } else if (g.mode === 'long') suppressItemClickUntil = Date.now() + 800;
}
document.addEventListener('pointerup', e => endItemGesture(e, false));
document.addEventListener('pointercancel', e => endItemGesture(e, true));
document.addEventListener('click', e => {
  if (Date.now() < suppressItemClickUntil) { suppressItemClickUntil = 0; e.stopImmediatePropagation(); e.preventDefault(); return; }
  const row = e.target.closest('.swipe-row > .row.item');
  if (row && row.parentElement.dataset.itemId === swipeOpenId) { setSwipeOpen(null); e.stopImmediatePropagation(); e.preventDefault(); }
}, true);
document.addEventListener('contextmenu', e => { if (e.target.closest('.row.item')) e.preventDefault(); });

/* ---------- Start ---------- */
async function checkUpdate() {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    const j = await r.json();
    if (j.v > APP_VERSION && !typing()) location.replace(location.pathname + '?u=' + j.v + location.hash);
  } catch (e) {}
}
async function boot() {
  const q = new URLSearchParams(location.search);
  if (q.get('code')) { // Rückkehr von Dropbox
    history.replaceState(null, '', location.pathname + '#/');
    try { await finishLogin(q.get('code')); toast('Mit Dropbox verbunden'); } catch (err) { toast('Anmeldung fehlgeschlagen: ' + err.message); }
  } else if (q.get('error')) {
    history.replaceState(null, '', location.pathname + '#/einstellungen'); toast('Anmeldung abgebrochen');
  } else if (q.get('u')) history.replaceState(null, '', location.pathname + location.hash);
  if (!connected()) store.status = 'off';
  persist(); view = computeView();
  render();
  wake(); checkUpdate();
}
window.addEventListener('hashchange', () => { swipeOpenId = null; if (route().v === 'list') itemBack = ''; delAsk = null; listDel = null; areaDel = null; if (route().v !== 'list') addText = ''; render(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { wake(); checkUpdate(); const r = route(); if (r.v === 'list' && !r.edit) wakeLock(true); }
  else { stopWatch(); fingerDown = false; sync(); } }); // beim Verlassen noch schnell senden
window.addEventListener('online', () => wake());
boot();

/* Bereiche und Listen per Griff verschieben (wie in Rezepte) */
let catDrag = null;
document.addEventListener('pointerdown', e => {
  const h = e.target.closest('.draghandle'); if (!h) return;
  const item = h.closest('.catitem'), list = [...item.parentElement.querySelectorAll(':scope > .catitem')];
  e.preventDefault(); h.setPointerCapture(e.pointerId);
  catDrag = { item, list, y0: e.clientY, idx: list.indexOf(item), to: list.indexOf(item), hgt: item.getBoundingClientRect().height, tops: list.map(x => x.getBoundingClientRect().top), hs: list.map(x => x.getBoundingClientRect().height) };
  item.classList.add('dragging');
});
document.addEventListener('pointermove', e => {
  if (!catDrag) return; e.preventDefault();
  const d = catDrag, dy = e.clientY - d.y0, mid = d.tops[d.idx] + dy + d.hgt / 2;
  let to = 0; d.list.forEach((x, i) => { if (i !== d.idx && d.tops[i] + d.hs[i] / 2 < mid) to++; });
  d.to = to; d.item.style.transform = `translateY(${dy}px)`;
  d.list.forEach((x, i) => { if (x === d.item) return; x.style.transform = (d.idx < to && i > d.idx && i <= to) ? `translateY(${-d.hgt}px)` : (d.idx > to && i >= to && i < d.idx) ? `translateY(${d.hgt}px)` : ''; });
}, { passive: false });
function endCatDrag() {
  if (!catDrag) return; const d = catDrag; catDrag = null;
  d.list.forEach(x => { x.style.transform = ''; }); d.item.classList.remove('dragging');
  if (d.to !== d.idx) { const ids = d.list.map(x => x.dataset.id); ids.splice(d.to, 0, ids.splice(d.idx, 1)[0]);
    commit({ t: d.item.parentElement.dataset.order === 'lists' ? 'orderLists' : 'orderAreas', ids }); }
}
document.addEventListener('pointerup', endCatDrag); document.addEventListener('pointercancel', endCatDrag);
