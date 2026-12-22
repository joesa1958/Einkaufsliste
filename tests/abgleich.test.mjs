// Prüft den Abgleich zwischen zwei iPhones.  Start: node --test tests/abgleich.test.mjs  (braucht Playwright mit Chromium)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { umgebung, fakeDropbox, iphone, warteBis, schlaf, start, ALT } from './hilfe.mjs';

let env; before(async () => { env = await umgebung(); }); after(() => env.ende());
async function paar(items = [], opt = {}, a = {}, b = {}) {
  const dbx = fakeDropbox(opt); dbx.put('/einkauf.json', start(items));
  const [A, B] = await Promise.all([iphone(env, dbx, 'Jörg', a), iphone(env, dbx, 'Anne', b)]);
  return { dbx, A, B, zu: async () => { assert.deepEqual([...A.fehler, ...B.fehler], []); await A.ctx.close(); await B.ctx.close(); } };
}
const gleich = async ({ dbx, A, B }, soll, ms = 10000) => {
  await warteBis(async () => { const s = JSON.stringify(soll); return (await A.ruhig()) && (await B.ruhig()) && [await A.namen(), await B.namen(), dbx.namen()].every(x => JSON.stringify(x) === s); }, ms, 'gleicher Stand ' + soll)
    .catch(async e => { throw new Error(e.message + ` | A ${await A.namen()} | B ${await B.namen()} | Dropbox ${dbx.namen()}`); });
};

for (const longpoll of [true, false]) test(`Eintragen, Bearbeiten, Abhaken, Löschen kommen in 5 Sekunden an (${longpoll ? 'Warten auf Änderung' : 'Ersatzweg: Nachfragen'})`, async () => {
  const p = await paar(['Brot'], { longpoll }); const { A, B } = p;
  await A.add('Milch'); await warteBis(async () => (await B.zeilen()).includes('Milch'), 5000, 'Eintragen');
  await A.op('Milch', { t: 'set', patch: { qty: '3' } }); await warteBis(async () => (await B.page.locator('.qty').allTextContents()).includes('3'), 5000, 'Bearbeiten');
  await B.op('Milch', { t: 'check', on: true }); await warteBis(async () => await A.page.locator('.donecard .row').count() === 1, 5000, 'Abhaken');
  await B.op('Milch', { t: 'del' }); await warteBis(async () => !(await A.zeilen()).includes('Milch'), 5000, 'Löschen');
  await gleich(p, ['Brot']); await p.zu();
});

test('Gleichzeitig: verschiedene Artikel bleiben beide, gleicher Artikel wird ein Eintrag und bleibt bedienbar', async () => {
  const p = await paar(); const { A, B } = p;
  await Promise.all([A.add('2 Milch, Butter'), B.add('Milch, Kaffee')]);
  await Promise.all([A.op('Milch', { t: 'check', on: true }), B.op('Kaffee', { t: 'set', patch: { qty: '4' } })]);
  await gleich(p, ['Butter', 'Kaffee', 'Milch']);
  assert.equal(Object.values(p.dbx.doc().items).find(i => i.name === 'Kaffee').qty, '4');
  await A.op('Milch', { t: 'del' }); await gleich(p, ['Butter', 'Kaffee']); await p.zu();
});

test('Gleichzeitig: gelöscht gewinnt gegen bearbeitet und abgehakt', async () => {
  const p = await paar(['Brot', 'Eier']); const { A, B } = p;
  await Promise.all([A.op('Brot', { t: 'del' }), B.op('Brot', { t: 'set', patch: { qty: '2' } }), B.op('Eier', { t: 'del' }), A.op('Eier', { t: 'check', on: true })]);
  await gleich(p, []); await p.zu();
});

test('Antwort geht verloren: gelöschter Artikel kommt nicht zurück, nichts doppelt', async () => {
  const p = await paar(); const { A, B, dbx } = p;
  A.antwortVerlieren = true; const alt = A.page; // Upload kommt an, die Bestätigung nicht
  await A.add('Milch'); await warteBis(() => dbx.namen().includes('Milch'), 5000);
  A.offline = true;
  await warteBis(async () => (await B.namen()).includes('Milch'), 6000); await B.op('Milch', { t: 'del' });
  await warteBis(() => !dbx.namen().length, 6000);
  A.offline = false; await alt.evaluate(() => window.dispatchEvent(new Event('online')));
  await gleich(p, []); await schlaf(1500); await gleich(p, []); await p.zu();
});

test('Offline: Änderungen bleiben auch nach Neustart der App erhalten und werden nachgereicht', async () => {
  const p = await paar(['Brot', 'Eier']); const { A, B } = p;
  A.offline = true; await A.add('Milch, Käse'); await A.op('Brot', { t: 'del' });
  await B.add('Käse, Tee'); await B.op('Eier', { t: 'del' }); await schlaf(1500);
  await A.page.reload(); await schlaf(500);
  assert.deepEqual(await A.namen(), ['Eier', 'Käse', 'Milch']);
  A.offline = false; await A.page.evaluate(() => window.dispatchEvent(new Event('online')));
  await gleich(p, ['Käse', 'Milch', 'Tee']); await p.zu();
});

test('Aufwecken: hängende Verbindung blockiert nicht, neuer Stand ist sofort da', async () => {
  const p = await paar(['Brot']); const { A, B } = p;
  A.haengt = true; await A.add('Milch'); await schlaf(600);
  await A.page.evaluate(() => sichtbar(false)); await B.add('Tee'); await schlaf(1500);
  A.haengt = false; await A.page.evaluate(() => sichtbar(true));
  await gleich(p, ['Brot', 'Milch', 'Tee'], 5000); await p.zu();
});

test('Im Hintergrund werden keine Anfragen gestellt', async () => {
  const p = await paar(['Brot']); await schlaf(1500);
  await p.A.page.evaluate(() => sichtbar(false)); await schlaf(500);
  const n = p.dbx.log.filter(x => x.geraet === 'Jörg').length; await schlaf(23000);
  assert.equal(p.dbx.log.filter(x => x.geraet === 'Jörg').length, n); await p.zu();
});

test('Offenes Eingabefeld: Liste aktualisiert sich, Feld, Text und Fokus bleiben', async () => {
  const p = await paar(['Brot']); const { A, B } = p;
  await A.page.locator('#addinput').tap(); await A.page.keyboard.type('Scho');
  await A.page.evaluate(() => { window.feld = document.activeElement; });
  await B.add('Milch'); await warteBis(async () => (await A.zeilen()).includes('Milch'), 5000);
  assert.ok(await A.page.evaluate(() => document.activeElement === window.feld && window.feld.isConnected && window.feld.value === 'Scho'));
  await A.page.keyboard.type('ko'); await A.page.keyboard.press('Enter');
  await gleich(p, ['Brot', 'Milch', 'Schoko']);
  assert.equal(await A.page.locator('header').count(), 1); await p.zu();
});

test('Finger auf dem Bildschirm: Liste springt nicht weg, danach wird sie erneuert', async () => {
  const p = await paar(['Brot']); const { A, B } = p;
  await A.page.locator('.row.item').first().dispatchEvent('pointerdown', { isPrimary: true, button: 0, pointerId: 1, pointerType: 'mouse' });
  await B.add('Apfel'); await warteBis(async () => (await A.namen()).includes('Apfel'), 5000);
  assert.deepEqual(await A.zeilen(), ['Brot']);
  await A.page.locator('.row.item').first().dispatchEvent('pointerup', { isPrimary: true, button: 0, pointerId: 1, pointerType: 'mouse' });
  await warteBis(async () => (await A.zeilen()).includes('Apfel'), 1500); await p.zu();
});

test('Siri-Eingang und Watch-Abhaken funktionieren weiter', async () => {
  const p = await paar(); const { A, dbx } = p;
  dbx.put('/einkauf-eingang/siri.txt', 'Milch und Brot und zwei Gurken');
  await gleich(p, ['Brot', 'Gurken', 'Milch'], 30000);
  await warteBis(() => [...dbx.files.keys()].filter(k => k.startsWith('/einkauf-offen/')).sort().join() === '/einkauf-offen/2 gurken,/einkauf-offen/brot,/einkauf-offen/milch', 8000, 'Watch-Ordner');
  dbx.put('/einkauf-eingang/abgehakt.txt', 'Brot\n2 Gurken');
  await warteBis(() => Object.values(dbx.doc().items).filter(i => i.doneBy === 'Watch').length === 2, 30000, 'Watch hakt ab');
  await warteBis(() => dbx.files.get('/einkauf-offen.txt').body === 'Milch' && [...dbx.files.keys()].filter(k => k.startsWith('/einkauf-offen/')).join() === '/einkauf-offen/milch', 8000, 'Watch-Liste');
  assert.ok(![...dbx.files.keys()].some(k => k.startsWith('/einkauf-eingang/'))); await p.zu();
});

test('Testversion unter /test/ rührt die echte Liste nicht an', async () => {
  const dbx = fakeDropbox(); dbx.put('/einkauf.json', start(['Echt'])); const vorher = dbx.files.get('/einkauf.json').rev;
  const T = await iphone(env, dbx, 'Jörg', { stand: 'test', ls: 'einkauf-test.' });
  await T.add('Probe'); await warteBis(() => /Probe/.test(dbx.files.get('/einkauf-test.json')?.body), 5000);
  await warteBis(() => dbx.files.has('/einkauf-test-offen/probe'), 8000);
  assert.equal(dbx.files.get('/einkauf.json').rev, vorher);
  assert.ok([...dbx.files.keys()].every(k => k === '/einkauf.json' || k.startsWith('/einkauf-test')));
  assert.ok(await T.page.evaluate(() => Object.keys(localStorage).every(k => k.startsWith('einkauf-test.'))));
  assert.deepEqual(T.fehler, []); await T.ctx.close();
});

const dauer = async (p, runden) => { // zufällige Änderungen auf beiden Geräten, Netz fällt immer wieder aus
  const { A, B, dbx } = p, geloescht = new Set(), erwartet = new Set(); let nr = 0;
  for (let i = 0; i < runden; i++) await Promise.all([A, B].map(async G => {
    const x = Math.random(), namen = await G.namen();
    if (x < 0.5 || !namen.length) { const n = 'Ding-' + G.name[0] + (nr++); erwartet.add(n); await G.add(n); }
    else { const n = namen[Math.floor(Math.random() * namen.length)];
      if (x < 0.7) { if (await G.op(n, { t: 'del' })) { geloescht.add(n); erwartet.delete(n); } }
      else await G.op(n, x < 0.85 ? { t: 'check', on: true } : { t: 'set', patch: { qty: String(i) } }); }
    if (Math.random() < 0.15) G.antwortVerlieren = true;
    if (Math.random() < 0.1) { G.offline = true; setTimeout(() => { G.offline = false; }, 900); }
    await schlaf(Math.random() * 500);
  }));
  A.offline = B.offline = false; A.antwortVerlieren = B.antwortVerlieren = false; await schlaf(1000);
  A.offline = B.offline = false; await gleich(p, [...erwartet].sort(), 45000);
  assert.ok(![...geloescht].some(n => dbx.namen().includes(n)));
  assert.equal(new Set(dbx.namen()).size, dbx.namen().length);
};
test('Dauerlauf: 80 Runden gleichzeitig mit Netzausfällen, kein Verlust, nichts doppelt, nichts kehrt zurück', async () => { const p = await paar(); await dauer(p, 80); await p.zu(); });

test('Übergang: ein iPhone noch mit v15, eines mit v16', { skip: !ALT }, async () => {
  const p = await paar(['Brot'], {}, { stand: 'alt' }); const { A, B } = p;
  await A.add('Milch'); await B.add('Tee'); await B.op('Brot', { t: 'del' });
  await gleich(p, ['Milch', 'Tee'], 30000); await p.zu();
});
