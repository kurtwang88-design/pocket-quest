// Fails if any art referenced by the adventures, index.json or the UI has no file,
// or a file is missing from the sw.js precache list (update-spec §9).
// Usage: node tools/check-art.mjs [--strict]   (--strict: a missing WebP fails even if its SVG fallback exists)
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { artFallback } from '../js/classes.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const strict = process.argv.includes('--strict');
const refs = new Map();
const add = (p, from) => { if (!refs.has(p)) refs.set(p, from); };
const walk = (o, from) => { if (!o || typeof o !== 'object') return; for (const v of Object.values(o)) { if (typeof v === 'string' && /^art\/[\w-]+\.(webp|svg|png)$/.test(v)) add(v, from); else walk(v, from); } };
const advDir = join(root, 'data/adventures');
for (const f of readdirSync(advDir).filter((f) => f.endsWith('.json'))) {
  const a = JSON.parse(readFileSync(join(advDir, f), 'utf8'));
  walk(a, f);
  for (const id of Object.keys(a.stickers || {})) add(`art/sticker-${id}.webp`, `${f} sticker`);
}
for (const f of ['app.js', 'styles.css', ...readdirSync(join(root, 'js')).map((f) => 'js/' + f)]) {
  for (const m of readFileSync(join(root, f), 'utf8').matchAll(/['"`(](art\/[\w-]+\.(?:webp|svg))['"`)]/g)) add(m[1], f);
}
const sw = readFileSync(join(root, 'sw.js'), 'utf8');
const assets = new Set(JSON.parse(/const ASSETS = (\[[\s\S]*?\]);/.exec(sw)[1]));
const errors = [];
const missingWebp = [];
for (const [p, from] of refs) {
  if (existsSync(join(root, p))) {
    if (!assets.has('./' + p)) errors.push(`${p} (${from}) exists but is not precached: run npm run precache`);
    continue;
  }
  const fb = artFallback(p);
  if (!strict && fb && existsSync(join(root, fb))) { missingWebp.push(`${p} → ${fb}`); continue; }
  if (/^art\/sticker-/.test(p) && !strict) { missingWebp.push(`${p} → emoji`); continue; }
  errors.push(`${p} (${from}) has no file`);
}
if (missingWebp.length) console.log(`${missingWebp.length} WebP not made yet (fallback in use):\n  ${missingWebp.join('\n  ')}`);
errors.forEach((e) => console.log('ERROR', e));
console.log(`${refs.size} art references, ${errors.length} errors`);
process.exit(errors.length ? 1 : 0);
