// Misst alt gegen neu: Zeit von der Änderung auf iPhone A bis zur Anzeige auf iPhone B, und Anfragen im Leerlauf.
// Start: ALT_ORDNER=<Ordner mit v15> node tests/messung.mjs
import { umgebung, fakeDropbox, iphone, warteBis, schlaf, start } from './hilfe.mjs';
const env = await umgebung(), RUNDEN = 6;
const stat = x => { const s = [...x].sort((a, b) => a - b); return `Mittel ${(x.reduce((a, b) => a + b) / x.length / 1000).toFixed(1)} s, längste ${(s.at(-1) / 1000).toFixed(1)} s (n=${x.length})`; };
async function lauf(titel, stand, opt) {
  const dbx = fakeDropbox(opt); dbx.put('/einkauf.json', start(['Brot']));
  const A = await iphone(env, dbx, 'A', { stand }), B = await iphone(env, dbx, 'B', { stand }), t = { Eintragen: [], Bearbeiten: [], Abhaken: [], Löschen: [] };
  const miss = async (art, tun, da) => { await schlaf(1500 + Math.random() * 6000); await tun(); t[art].push(await warteBis(da, 60000)); };
  for (let i = 0; i < RUNDEN; i++) { const n = 'Ding' + i;
    await miss('Eintragen', () => A.add(n), async () => (await B.zeilen()).includes(n));
    await miss('Bearbeiten', () => A.op(n, { t: 'set', patch: { qty: '7' } }), async () => (await B.page.locator('.qty').allTextContents()).includes('7'));
    await miss('Abhaken', () => A.op(n, { t: 'check', on: true }), async () => await B.page.locator('.donecard .row').count() === 1);
    await miss('Löschen', () => A.op(n, { t: 'del' }), async () => !(await B.zeilen()).includes(n));
  }
  let out = `== ${titel}\n` + Object.entries(t).map(([k, v]) => `${k}: ${stat(v)}`).join('\n') + `\nGesamt: ${stat(Object.values(t).flat())}`;
  await B.page.locator('#addinput').tap(); await schlaf(1000); await A.add('Tippen');
  out += '\nEmpfänger hat Eingabefeld offen: ' + await warteBis(async () => (await B.zeilen()).includes('Tippen'), 45000).then(ms => (ms / 1000).toFixed(1) + ' s', () => 'nach 45 s nicht da');
  await B.page.evaluate(() => document.activeElement.blur()); await schlaf(22000);
  const z = dbx.log.length; await schlaf(60000); const l = dbx.log.slice(z).filter(x => x.geraet === 'B'), c = {}; l.forEach(x => { const k = x.ep + (x.path ? ' ' + x.path : ''); c[k] = (c[k] || 0) + 1; });
  console.log(out + `\nLeerlauf je iPhone und Minute: ${l.length} Anfragen ${JSON.stringify(c)}`);
  await A.ctx.close(); await B.ctx.close();
}
await Promise.all([lauf('v15', 'alt', {}), lauf('v16', 'neu', {}), lauf('v16 Ersatzweg (ohne longpoll)', 'neu', { longpoll: false }), lauf('v16 langsames Netz (Speichern 1,5 s, Laden 1 s, klein 0,6 s)', 'neu', { api: 600, load: 1000, save: 1500 })]);
await env.ende();
