/* Brücke zwischen der Web-App (../index.html) und dem Gerät. Läuft vor der App und stellt window.DAYEZO_NATIVE bereit. */
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Preferences } from '@capacitor/preferences';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { LocalNotifications } from '@capacitor/local-notifications';

/* global APP_CONFIG */ // vom Build eingesetzt
const CFG = APP_CONFIG, KEY = 'gartenwasser', REMINDER = 1;

/* ---------- Speicher ----------
   Die App liest und schreibt ohne Warten, der Gerätespeicher antwortet verzögert. Darum steht alles auch im
   Arbeitsspeicher; geschrieben wird der Reihe nach, damit nie ein älterer Stand einen neueren überholt. */
const mem = new Map();
let queue = Promise.resolve();
const write = job => { queue = queue.then(job).catch(() => native.onSaveError()); };
const store = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem(k, v) { v = String(v); if (mem.get(k) === v) return; mem.set(k, v); write(() => Preferences.set({ key: k, value: v })); },
  removeItem(k) { mem.delete(k); write(() => Preferences.remove({ key: k })); },
};

async function hydrate() {
  const { keys } = await Preferences.keys();
  for (const key of keys) { const { value } = await Preferences.get({ key }); if (value != null) mem.set(key, value); }
  // Vor dem ersten Start einer neuen Version den bisherigen Stand beiseitelegen
  if (mem.get('app.version') !== CFG.version) {
    const alt = mem.get(KEY);
    if (alt && mem.has('app.version')) store.setItem(KEY + '.vorupdate', alt);
    store.setItem('app.version', CFG.version);
    await queue;
  }
}

/* ---------- KI-Server ---------- */
const info = (text, cause) => Object.assign(new Error(text), { info: text, cause });
const device = () => { let d = store.getItem('geraet'); if (!d) { d = crypto.randomUUID(); store.setItem('geraet', d); } return d; };
const b64 = blob => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result.split(',')[1]); f.onerror = () => rej(f.error); f.readAsDataURL(blob); });

async function post(path, body, ms) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  let j;
  try {
    const r = await fetch(CFG.kiUrl + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: c.signal });
    j = await r.json();
  } catch (e) { throw info(navigator.onLine ? 'Der Server ist gerade nicht erreichbar.' : 'Keine Internetverbindung.', e); } finally { clearTimeout(t); }
  if (j.fehler) throw info(j.text || 'Das hat nicht geklappt.');
  return j;
}

const native = {
  store,
  aiReady: !!CFG.kiUrl,
  aiLimit: CFG.kiLimit,
  privacyUrl: CFG.datenschutzUrl,
  onSaveError() {},
  back: () => false,

  async ai(art, blobs, text, garten) {
    const bilder = await Promise.all(blobs.slice(0, 3).map(b64));
    const r = await post('/v1/auswerten', { geraet: device(), art, text: String(text || '').trim().slice(0, 9000), bilder, garten: garten && { w: garten.w, l: garten.l } }, 240000);
    return { json: r.json, id: r.id, hadImages: bilder.length > 0 };
  },
  report: (id, text) => post('/v1/melden', { geraet: device(), id, text }, 20000),

  /** Teilen-Fenster des Geräts: Dateien, Mail, Cloud … Falsch, wenn abgebrochen. */
  async saveFile(name, text) {
    const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try { await Share.share({ title: name, files: [uri] }); return true; } catch (e) { if (/cancel/i.test(e?.message || '')) return false; throw e; }
  },

  /** Tägliche Erinnerung um «HH:MM», leer schaltet sie aus. Falsch, wenn Mitteilungen nicht erlaubt sind. */
  async remind(time) {
    if (time && (await LocalNotifications.requestPermissions()).display !== 'granted') return false;
    await LocalNotifications.cancel({ notifications: [{ id: REMINDER }] });
    if (time) {
      const [hour, minute] = time.split(':').map(Number);
      await LocalNotifications.schedule({ notifications: [{ id: REMINDER, title: 'Hat dein Garten Durst? 🌱', body: 'Mach kurz den Tagescheck.', isExactNotification: false, schedule: { on: { hour, minute }, allowWhileIdle: true } }] });
    }
    return true;
  },

  theme(dark) { SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {}); },
};

App.addListener('backButton', () => { if (!native.back()) App.minimizeApp(); });

(async () => {
  try { await hydrate(); } catch (e) {
    // Lieber gar nicht starten als leer starten und den gespeicherten Garten überschreiben
    console.error('Speicher nicht lesbar', e);
    document.getElementById('app').innerHTML = '<div class="page"><h1>Deine Angaben sind gerade nicht lesbar</h1><p>Sie wurden nicht verändert. Schliesse die App ganz und öffne sie noch einmal.</p><p><button type="button" class="primary" id="nochmal">Nochmals versuchen</button></p></div>';
    document.getElementById("nochmal").addEventListener("click", () => location.reload());
    return;
  }
  window.DAYEZO_NATIVE = native;
  const s = document.createElement('script'); s.src = 'app.js'; document.body.appendChild(s);
})();
