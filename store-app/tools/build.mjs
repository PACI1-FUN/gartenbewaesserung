// Baut aus ../index.html die Web-Dateien der Store-App (www/). Die Browser-Version bleibt unverändert.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const ROOT = new URL('../', import.meta.url), WEB = new URL('../', ROOT), OUT = new URL('www/', ROOT);
const read = (p, b = ROOT) => readFileSync(new URL(p, b), 'utf8');
const cfg = { ...JSON.parse(read('app.config.json')), ...(process.env.KI_URL != null && { kiUrl: process.env.KI_URL }) };
cfg.kiUrl = cfg.kiUrl.replace(/\/+$/, '');
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error(`In index.html genau einmal erwartet: ${a}`); return s.replace(a, () => b); };

rmSync(OUT, { recursive: true, force: true });
mkdirSync(new URL('pdfjs/', OUT), { recursive: true });
for (const d of ['fonts', 'assets']) cpSync(new URL(d, WEB), new URL(d, OUT), { recursive: true });
for (const f of ['pdf.min.js', 'pdf.worker.min.js']) cpSync(new URL('node_modules/pdfjs-dist/build/' + f, ROOT), new URL('pdfjs/' + f, OUT));

let html = read('index.html', WEB);
const a = html.indexOf('<script>\n'), z = html.indexOf('</script>', a);
if (a < 0 || html.indexOf('<script', a + 1) >= 0) throw new Error('index.html: genau ein <script>-Block erwartet.');
const js = html.slice(a + 9, z).replace(/<br>Version \d+<\/p>/, () => `<br>Version ${cfg.version}</p>`);
if (!js.includes(`Version ${cfg.version}</p>`)) throw new Error('Versionszeile in index.html nicht gefunden.');
writeFileSync(new URL('app.js', OUT), js);

// Nur diese Adressen darf die App erreichen; Skripte nur aus der App selbst.
const csp = `default-src 'self'; script-src 'self'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob: https://api.open-meteo.com https://geocoding-api.open-meteo.com${cfg.kiUrl ? ' ' + new URL(cfg.kiUrl).origin : ''}; object-src 'none'; base-uri 'none'; form-action 'none'`;
html = html.slice(0, a) + '<script src="native.js"></script>' + html.slice(z + 9);
html = swap(html, '<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp}">`);
html = swap(html, '<link rel="manifest" href="manifest.webmanifest">\n', '');
html = swap(html, '</head>', '<link rel="stylesheet" href="native.css">\n</head>');
writeFileSync(new URL('index.html', OUT), html);
cpSync(new URL('src/native.css', ROOT), new URL('native.css', OUT));
cpSync(new URL('src/veraltet.html', ROOT), new URL('veraltet.html', OUT));

await build({ entryPoints: [new URL('src/native.js', ROOT).pathname], outfile: new URL('native.js', OUT).pathname, bundle: true, minify: true, format: 'iife', target: ['chrome111', 'safari16'], define: { APP_CONFIG: JSON.stringify(cfg) } });

// Versionsnummern in die beiden Projekte übertragen
const patch = (p, pairs) => { let s = read(p); const o = s; for (const [re, v] of pairs) { if (!re.test(s)) throw new Error(`${p}: ${re} nicht gefunden`); s = s.replace(re, v); } if (s !== o) writeFileSync(new URL(p, ROOT), s); };
patch('android/app/build.gradle', [[/versionCode \d+/g, `versionCode ${cfg.build}`], [/versionName "[^"]*"/g, `versionName "${cfg.version}"`]]);
patch('ios/App/App.xcodeproj/project.pbxproj', [[/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${cfg.build};`], [/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${cfg.version};`]]);
console.log(`www/ gebaut, Version ${cfg.version} (${cfg.build}), KI ${cfg.kiUrl || 'aus'}`);
