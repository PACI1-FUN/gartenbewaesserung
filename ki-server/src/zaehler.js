import { DurableObject } from 'cloudflare:workers';

const TAG = 864e5;
const MELDUNG_TAGE = 90;

/** Zählt Auswertungen und bewahrt Meldungen auf. Eine einzige Instanz, damit das Limit auch bei gleichzeitigen Anfragen hält. */
export class Zaehler extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS lauf (id TEXT PRIMARY KEY, geraet TEXT, ip TEXT, monat TEXT, tag TEXT);
      CREATE INDEX IF NOT EXISTS lauf_monat ON lauf (monat, geraet);
      CREATE TABLE IF NOT EXISTS meldung (id INTEGER PRIMARY KEY, zeit INTEGER, lauf TEXT, geraet TEXT, ip TEXT, text TEXT);
      CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
      INSERT OR IGNORE INTO meta VALUES ('salz', lower(hex(randomblob(16))));
    `);
  }

  one(q, ...a) { return Object.values(this.sql.exec(q, ...a).one())[0]; }

  /** Nur ein mit geheimem Zufallswert und Datum gemischter Kurzwert, nie die IP-Adresse selbst. */
  async ipHash(ip, tag) {
    const b = new TextEncoder().encode(this.one("SELECT v FROM meta WHERE k='salz'") + tag + ip);
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
  }

  async plane() { if (await this.ctx.storage.getAlarm() == null) await this.ctx.storage.setAlarm(Date.now() + TAG); }

  /** Täglich: Zähler früherer Monate, IP-Kurzwerte früherer Tage und alte Meldungen löschen. */
  async alarm() {
    const tag = new Date().toISOString().slice(0, 10);
    this.sql.exec('DELETE FROM lauf WHERE monat < ?', tag.slice(0, 7));
    this.sql.exec("UPDATE lauf SET ip = '' WHERE tag < ?", tag);
    this.sql.exec("UPDATE meldung SET ip = '', geraet = '' WHERE zeit < ?", Date.now() - TAG);
    this.sql.exec('DELETE FROM meldung WHERE zeit < ?', Date.now() - MELDUNG_TAGE * TAG);
    if (this.one('SELECT (SELECT count(*) FROM lauf) + (SELECT count(*) FROM meldung)')) await this.ctx.storage.setAlarm(Date.now() + TAG);
  }

  async reserviere(geraet, ip, max) {
    const tag = new Date().toISOString().slice(0, 10), monat = tag.slice(0, 7), h = await this.ipHash(ip, tag);
    await this.plane();
    // Ab hier ohne await: Prüfen und Eintragen gehören zusammen.
    if (this.one('SELECT count(*) FROM lauf WHERE monat = ? AND geraet = ?', monat, geraet) >= max.geraet) return { grund: 'geraet' };
    if (this.one('SELECT count(*) FROM lauf WHERE tag = ? AND ip = ?', tag, h) >= max.ip) return { grund: 'ip' };
    if (this.one('SELECT count(*) FROM lauf WHERE tag = ?', tag) >= max.tag) return { grund: 'tag' };
    if (this.one('SELECT count(*) FROM lauf WHERE monat = ?', monat) >= max.monat) return { grund: 'monat' };
    const id = crypto.randomUUID();
    this.sql.exec('INSERT INTO lauf VALUES (?,?,?,?,?)', id, geraet, h, monat, tag);
    return { id };
  }

  gibZurueck(id) { this.sql.exec('DELETE FROM lauf WHERE id = ?', id); }

  async melde(lauf, geraet, ip, text) {
    const h = await this.ipHash(ip, new Date().toISOString().slice(0, 10)), seit = Date.now() - TAG;
    await this.plane();
    if (this.one('SELECT count(*) FROM meldung WHERE zeit > ? AND (geraet = ? OR ip = ?)', seit, geraet, h) >= 5) return false;
    if (this.one('SELECT count(*) FROM meldung') >= 1000) return false;
    this.sql.exec('INSERT INTO meldung (zeit, lauf, geraet, ip, text) VALUES (?,?,?,?,?)', Date.now(), lauf, geraet, h, text);
    return true;
  }

  stand() {
    const tag = new Date().toISOString().slice(0, 10);
    return {
      heute: this.one('SELECT count(*) FROM lauf WHERE tag = ?', tag),
      monat: this.one('SELECT count(*) FROM lauf WHERE monat = ?', tag.slice(0, 7)),
      meldungen: this.sql.exec('SELECT zeit, lauf, text FROM meldung ORDER BY zeit DESC LIMIT 200').toArray().map(m => ({ ...m, zeit: new Date(m.zeit).toISOString() })),
    };
  }
}
