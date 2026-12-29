// Übernimmt die KI-Anweisungen aus ../index.html, damit Browser-Version und Store-App dasselbe fragen.
import { readFileSync, writeFileSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url);

export function build() {
  const html = readFileSync(new URL('../index.html', ROOT), 'utf8');
  const pick = (name, re) => {
    const m = html.match(re);
    if (!m) throw new Error(`«${name}» in index.html nicht gefunden. Muster in tools/prompts.mjs anpassen.`);
    return m[1];
  };
  const schema = pick('SYS_SCHEMA', /^const SYS_SCHEMA=('.*');$/m);
  const gridDoc = pick('IRR_GRID_DOC', /^const IRR_GRID_DOC=('.*');$/m);
  const plan = pick('Plan', /async function aiExtract[\s\S]*?const prompt=(`[\s\S]*?`);/);
  const grid = pick('Raster', /const r2=await aiJson\(('.*?'),blobs,text\);/);
  const irr = pick('Bewässerung', /async function aiIrr[\s\S]*?const prompt=(`[\s\S]*?`);/)
    .replace('${S.garden.w}', '${w}').replace('${S.garden.l}', '${l}');
  if (/\$\{(?!SYS_SCHEMA|IRR_GRID_DOC|w\}|l\})/.test(plan + irr)) throw new Error('Unbekannter Platzhalter in einer Anweisung.');
  return `// Erzeugt mit «npm run prompts» aus ../index.html. Nicht von Hand ändern.
const SYS_SCHEMA = ${schema};
const IRR_GRID_DOC = ${gridDoc};

export const planPrompt = () => ${plan};

export const gridPrompt = () => ${grid};

export const irrPrompt = (w, l) => ${irr};
`;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  writeFileSync(new URL('src/prompts.js', ROOT), build());
  console.log('src/prompts.js geschrieben');
}
