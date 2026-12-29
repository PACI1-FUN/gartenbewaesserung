// Prüft www/ in Chromium. Capacitor nimmt im Browser statt des Gerätespeichers localStorage mit Präfix «CapacitorStorage.».
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { extname } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = new URL('../', import.meta.url), WEB = new URL('../', ROOT), KI = 'https://ki.example.workers.dev';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const VERSION = JSON.parse(readFileSync(new URL('app.config.json', ROOT))).version;
let server, port, browser, ctx, page, problems, foreign, png, pdf;

const GARTEN = { garden: { w: 10, l: 12, soil: 'loam', sun: '1', loc: { name: 'Bern', lat: 46.948, lon: 7.447 } }, cells: [], icells: [], plants: [], systems: [], hasIrr: false, done: true, started: true, imp: null, areas: { lawn: 80, bed: 12 } };
const J = JSON.stringify(GARTEN);
const wetter = () => {
  const t0 = new Date(); t0.setUTCHours(0, 0, 0, 0); const h = [], d = [];
  for (let i = -7 * 24; i < 8 * 24; i++) h.push(new Date(+t0 + i * 36e5).toISOString().slice(0, 16));
  for (let i = -7; i < 8; i++) d.push(new Date(+t0 + i * 864e5).toISOString().slice(0, 10));
  const f = v => d.map(() => v); return { utc_offset_seconds: 0, hourly: { time: h, precipitation: h.map(() => 0) }, daily: { time: d, temperature_2m_max: f(28), temperature_2m_min: f(15), wind_speed_10m_max: f(8), precipitation_sum: f(0), weather_code: f(0) } };
};

before(async () => {
  execFileSync(process.execPath, ['tools/build.mjs'], { cwd: ROOT.pathname, env: { ...process.env, KI_URL: KI } });
  server = http.createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = p.startsWith('/web/') ? new URL('.' + p.slice(4), WEB) : new URL('.' + (p === '/' ? '/index.html' : p), new URL('www/', ROOT));
    if (!existsSync(f) || p.endsWith('/')&&p!=='/') { r.writeHead(404).end(); return; } r.writeHead(200, { 'Content-Type': MIME[extname(f.pathname)] || 'application/octet-stream' }).end(readFileSync(f));
  });
  await new Promise(r => server.listen(0, r)); port = server.address().port;
  browser = await chromium.launch();
  const p = await browser.newPage(); await p.setContent('<h1>Gartenplan</h1><p>Garten 14 x 9 m, Boden: sandig, Versenkregner</p>'); png = await p.screenshot(); pdf = await p.pdf(); await p.close();
});
after(async () => { await browser?.close(); server?.close(); execFileSync(process.execPath, ['tools/build.mjs'], { cwd: ROOT.pathname }); });
afterEach(async () => { await ctx?.close(); assert.deepEqual(problems, []); assert.deepEqual(foreign, []); });

/** saved: Inhalt des Gerätespeichers vor dem ersten Start */
async function open(saved = {}, { path = '/', prefix = 'CapacitorStorage.', init, ki, fetches = [] } = {}) {
  problems = []; foreign = [];
  ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-CH' }); page = await ctx.newPage();
  page.on('pageerror', e => problems.push(e.message)); page.on('console', m => { if (/Content Security|Refused/i.test(m.text())) problems.push(m.text()); });
  await page.route(u => u.hostname !== 'localhost', r => {
    const u = new URL(r.request().url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
    if (u.hostname === 'api.open-meteo.com') return r.fulfill({ json: wetter(), headers: cors });
    if (u.origin === KI) { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors }); const b = r.request().postDataJSON(); fetches.push([u.pathname, b]); const a = ki(u.pathname, b); return a === 'weg' ? r.abort() : r.fulfill({ status: a.fehler ? 429 : 200, body: '   ' + JSON.stringify(a), headers: cors }); }
    foreign.push(u.href); return r.abort();
  });
  if (init) await page.addInitScript(init);
  await page.addInitScript(([s, p]) => { if (sessionStorage.t) return; sessionStorage.t = 1; for (const k in s) localStorage.setItem(p + k, s[k]); }, [saved, prefix]);
  await page.goto(`http://localhost:${port}${path}`); await page.locator('#app > *').first().waitFor();
}
const get = k => page.evaluate(k => localStorage.getItem('CapacitorStorage.' + k), k);
const act = (a, v) => page.locator(`[data-action="${a}"]${v == null ? '' : `[data-value="${v}"]`}`).first().click();
const tab = t => act('tab', t);
const file = (f, name, mimeType) => page.locator('#fileIn').setInputFiles({ name, mimeType, buffer: f });
const toast = t => page.locator('.toast', { hasText: t }).waitFor({ timeout: 8000 });
const plan = { garden: { w: 14, l: 9, soil: 'sand' }, grid: { cols: 4, rows: 3, rows_data: ['RRRR', 'RRBB', 'XXBB'] }, plants: [{ name: '<img src=x onerror=alert(1)>', kind: 'Baum', x: .5, y: .5 }], systems: [{ name: 'Rasen', type: 'pop', zones: ['lawn'] }], notes: ['Annahme'] };
const ok = () => ({ id: '11111111-1111-4111-8111-111111111111', json: plan });

test('Einrichten, neu starten: alles noch da', async () => {
  await open(); await act('start'); await act('wizNext', 'skip'); await act('wizPick', 'lawn'); await act('wizNext', ''); await act('wizIrr', 'hand'); await act('wizNext', '');
  await page.locator('#tabbar').waitFor(); await page.waitForTimeout(100);
  const s = await get('gartenwasser'); assert.equal(JSON.parse(s).areas.lawn > 0, true);
  await page.reload(); await page.locator('#tabbar').waitFor(); assert.match(await page.locator('#app').innerText(), /Rasen/); assert.equal(await get('gartenwasser'), s);
});

test('Update: Angaben bleiben, Stand davor wird beiseitegelegt', async () => {
  await open({ gartenwasser: J, 'gartenwasser.ui': '{"name":"Test","theme":"dark"}', 'app.version': '0.9.0' });
  assert.equal(await get('gartenwasser.vorupdate'), J); assert.equal(await get('app.version'), VERSION); assert.deepEqual(JSON.parse(await get('gartenwasser')).areas, GARTEN.areas);
  assert.match(await page.locator('h1').innerText(), /Test/); assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await page.reload(); await page.locator('#tabbar').waitFor(); assert.equal(await get('gartenwasser.vorupdate'), J);
});

test('Beschädigte Angaben: letzter guter Stand, Unlesbares bleibt erhalten', async () => {
  for (const [k, bad] of [['.bak', '{"garden":{"w":'], ['.vorupdate', '"text"'], ['.bak', '{"areas":{}}']]) {
    await open({ gartenwasser: bad, ['gartenwasser' + k]: J, 'app.version': VERSION }); await toast('wiederhergestellt');
    assert.equal(await get('gartenwasser.defekt'), bad); await tab('zonen'); assert.match(await page.locator('#app').innerText(), /80/); await ctx.close();
  }
  await open({ gartenwasser: 'kaputt', 'app.version': VERSION }); await toast('nicht lesbar'); assert.equal(await get('gartenwasser.defekt'), 'kaputt');
});

test('Gerätespeicher antwortet nicht: App startet nicht leer', async () => {
  await open({ gartenwasser: J }, { init: () => { const k = Object.keys; Object.keys = o => { if (o === localStorage) throw new Error('gesperrt'); return k(o); }; } });
  assert.match(await page.locator('h1').innerText(), /nicht lesbar/); assert.equal(await get('gartenwasser'), J);
});

test('Speicher voll: Hinweis statt stiller Verlust', async () => {
  await open({ gartenwasser: J, 'app.version': VERSION }); await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('voll'); }; });
  await tab('mehr'); await act('sheet', 'ground'); await act('soilType', 'clay'); await toast('Speichern hat nicht geklappt');
});

test('Foto: Zustimmung, Auswertung, Übernahme, Meldung', async () => {
  const f = []; await open({}, { ki: p => (p.endsWith('melden') ? { ok: true } : ok()), fetches: f });
  await act('sheet', 'import'); await file(png, 'plan.png', 'image/png'); await page.locator('[data-action="aiYes"]').waitFor(); assert.equal(f.length, 0);
  assert.match(await page.locator('#sheet').innerText(), /Anthropic/); await act('aiYes'); await page.locator('.note', { hasText: 'KI' }).waitFor();
  assert.equal(f.length, 1); const b = f[0][1]; assert.match(b.geraet, /^[0-9a-f-]{36}$/); assert.match(b.bilder[0], /^\/9j\//); assert.equal(b.art, 'plan');
  const s = JSON.parse(await get('gartenwasser')); assert.equal(s.garden.w, 14); assert.equal(s.systems.length, 1); assert.ok(s.cells.includes('bed'));
  await act('sheet', 'aiReport'); await page.locator('#repTxt').fill('Beet fehlt'); await act('aiReport'); await toast('Danke'); assert.deepEqual([f[1][0], f[1][1].text, f[1][1].id], ['/v1/melden', 'Beet fehlt', ok().id]);
  await tab('mehr'); await act('sheet', 'import'); await page.locator('#impTxt').fill('Garten 10 x 10 m mit Rasen'); await act('impText'); await page.locator('[data-action="impReplace"]').waitFor(); assert.equal(f.length, 3); await act('closeSheet');
  await act('sheet', 'ai'); await act('aiOff'); assert.equal(JSON.parse(await get('gartenwasser.ui')).ki, undefined);
});

test('Ohne Zustimmung wird nichts gesendet, das Foto dient zum Nachzeichnen', async () => {
  for (const no of [() => act('aiNo'), () => act('closeSheet'), () => page.keyboard.press('Escape'), () => page.evaluate(() => window.DAYEZO_NATIVE.back())]) {
    const f = []; await open({}, { ki: ok, fetches: f }); await act('sheet', 'import'); await file(png, 'plan.png', 'image/png'); await page.locator('[data-action="aiYes"]').waitFor(); await no();
    await page.locator('#tplImg').waitFor({ state: 'attached' }); assert.equal(f.length, 0); await ctx.close();
  }
});

test('Limit erreicht oder Server weg: Grund nennen, Nachzeichnen anbieten', async () => {
  for (const [a, t] of [[{ fehler: 'geraet', text: 'Du hast deine 3 Auswertungen für diesen Monat gebraucht.' }, 'deine 3 Auswertungen'], ['weg', 'nicht erreichbar']]) {
    await open({ 'gartenwasser.ui': '{"name":"","theme":"auto","ki":"2026-12-01"}' }, { ki: () => a }); await act('sheet', 'import'); await file(png, 'plan.png', 'image/png');
    await toast(t); await page.locator('#tplImg').waitFor({ state: 'attached' }); await ctx.close();
  }
});

test('PDF wird mit dem mitgelieferten Leseprogramm geöffnet', async () => {
  const f = []; await open({ 'gartenwasser.ui': '{"ki":"2026-12-01"}' }, { ki: ok, fetches: f }); await act('sheet', 'import'); await file(pdf, 'plan.pdf', 'application/pdf');
  await page.locator('.note', { hasText: 'plan.pdf' }).waitFor({ timeout: 15000 }); assert.match(f[0][1].text, /14 x 9 m/); assert.equal(f[0][1].bilder.length, 1);
});

test('Sichern, neu beginnen, einlesen', async () => {
  await open({ gartenwasser: J, 'app.version': '0.9.0' }, { init: () => { navigator.share = async () => { window.shared = true; }; navigator.canShare = () => true; } });
  await tab('mehr'); await act('sheet', 'export'); const txt = await page.locator('#expTxt').inputValue(); await act('expFile'); await page.locator('#expMsg', { hasText: 'ist gesichert' }).waitFor(); assert.ok(await page.evaluate(() => window.shared)); await act('closeSheet');
  await act('sheet', 'reset'); await act('resetDo'); await page.waitForTimeout(100);
  for (const k of ['', '.bak', '.vorupdate', '.defekt']) assert.equal(await get('gartenwasser' + k), null);
  await page.reload(); await act('sheet', 'import'); await page.locator('#impTxt').fill(txt); await act('impText'); await toast('wieder da'); assert.deepEqual(JSON.parse(await get('gartenwasser')).areas, GARTEN.areas);
});

test('Zurück-Taste schliesst erst Fenster, dann Reiter, dann die App', async () => {
  await open({ gartenwasser: J }); const back = () => page.evaluate(() => window.DAYEZO_NATIVE.back());
  await tab('mehr'); await act('sheet', 'privacy'); assert.equal(await back(), true); assert.equal(await page.locator('#sheet[open]').count(), 0); assert.equal(await back(), true); assert.match(await page.locator('#app').innerText(), /Heute|Tagescheck/i); assert.equal(await back(), false);
});

test('Quellen und Datenschutz sind sichtbar, kein Video', async () => {
  await open({ gartenwasser: J }); await page.locator('a[href="https://open-meteo.com/"]').waitFor(); await tab('wetter');
  assert.equal(await page.locator('.fine a[href*="creativecommons.org"]').count(), 1); assert.equal(await page.locator('.fine a[href*="geonames.org"]').count(), 1);
  await tab('mehr'); assert.equal(await page.locator('[data-value="video"]').count(), 0); assert.match(await page.locator('#app').innerText(), new RegExp('Version ' + VERSION)); await act('sheet', 'privacy'); assert.equal(await page.locator('#sheet a[href$="datenschutz.html"]').count(), 1); assert.doesNotMatch(await page.locator('#sheet').innerText(), /Browser|cdnjs/);
});

test('Browser-Version: bisherige Angaben laden unverändert, keine Store-Teile', async () => {
  await open({ gartenwasser: J }, { path: '/web/index.html', prefix: '' });
  const s = await page.evaluate(() => JSON.parse(localStorage.gartenwasser)); assert.deepEqual(s.areas, GARTEN.areas); await tab('mehr');
  assert.equal(await page.locator('[data-value="remind"],[data-value="ai"]').count(), 0); assert.equal(await page.locator('[data-value="video"]').count(), 1); assert.match(await page.locator('#app').innerText(), /Version 19/);
  await act('sheet', 'import'); assert.match(await page.locator('#sheet').innerText(), /verlässt dein Gerät nicht/);
  await page.locator('#impTxt').fill(''); await file(png, 'p.png', 'image/png'); await page.locator('#tplImg').waitFor({ state: 'attached' });
});
