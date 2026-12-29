// Vor dem Hochladen in die Stores: node tools/release-check.mjs
import { existsSync, readFileSync } from 'node:fs';
const ROOT = new URL('../', import.meta.url), read = p => readFileSync(new URL(p, ROOT), 'utf8');
const cfg = JSON.parse(read('app.config.json')), f = [];
const offen = p => { const m = [...new Set(read(p).match(/\[\[[^\]]+\]\]/g) || [])]; if (m.length) f.push(`${p}: noch auszufüllen: ${m.join(', ')}`); };
offen('../datenschutz.html'); offen('store/eintrag.md');
if (!/^https:\/\//.test(cfg.kiUrl)) f.push('app.config.json: kiUrl fehlt (Adresse des KI-Servers). Ohne sie gibt es keine KI-Erkennung.');
if (!/^\d+\.\d+\.\d+$/.test(cfg.version) || !(cfg.build >= 1)) f.push('app.config.json: version oder build ungültig.');
if (!existsSync(new URL('www/index.html', ROOT)) || !read('www/app.js').includes(`Version ${cfg.version}</p>`) || !read('www/native.js').includes(cfg.kiUrl || 'x')) f.push('www/ ist veraltet: npm run sync');
try { const r = await fetch(cfg.datenschutzUrl); const t = await r.text(); if (!r.ok || t.includes('[[')) f.push(`Datenschutzerklärung ist online nicht vollständig: ${cfg.datenschutzUrl}`); } catch { f.push('Datenschutzerklärung online nicht erreichbar.'); }
if (f.length) { console.error('Noch nicht bereit:\n- ' + f.join('\n- ')); process.exit(1); }
console.log('Bereit zum Hochladen. Vorher «build» gegenüber der letzten hochgeladenen Version erhöht?');
