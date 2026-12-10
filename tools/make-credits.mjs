// Writes data/credits.json from art/manifest.json (update-spec §8.4). The manifest stays on the Mac;
// credits.json ships. Every shipped image made from a photo reference gets one entry per photo.
// Usage: node tools/make-credits.mjs [--check]   (--check: fail if credits.json is out of date)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'data/credits.json');
const manifestPath = join(root, 'art/manifest.json');
const NOTES = [
  'Game rules inspired by kids\' tabletop role-playing games; all story text and art are original.',
  'Art made with Recraft.',
  'Built with Claude.',
];

export function buildCredits() {
  if (!existsSync(manifestPath)) return null; // on a machine without the manifest, keep the shipped file
  const m = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const images = [];
  for (const e of m.assets || []) {
    if (!e.reference || !existsSync(join(root, `art/${e.id}.webp`))) continue; // only shipped images
    const refs = Array.isArray(e.reference) ? e.reference : [e.reference];
    for (const r of refs) {
      for (const k of ['url', 'title', 'author', 'licence']) if (!r[k]) throw new Error(`${e.id}: reference.${k} missing`);
      images.push({ id: e.id, name: e.creditName || e.id, title: r.title, author: r.author, licence: r.licence, licenceUrl: r.licenceUrl || '', url: r.url });
    }
  }
  images.sort((a, b) => a.id.localeCompare(b.id) || a.title.localeCompare(b.title));
  return { images, notes: NOTES };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const c = buildCredits();
  if (!c) { console.log('art/manifest.json not found: keeping data/credits.json as it is'); process.exit(0); }
  const text = JSON.stringify(c, null, 2) + '\n';
  if (process.argv.includes('--check')) {
    const cur = existsSync(out) ? readFileSync(out, 'utf8') : '';
    if (cur !== text) { console.log('data/credits.json is out of date: run node tools/make-credits.mjs'); process.exit(1); }
    console.log(`data/credits.json up to date (${c.images.length} photo credits)`);
  } else {
    writeFileSync(out, text);
    console.log(`data/credits.json: ${c.images.length} photo credits`);
  }
}
