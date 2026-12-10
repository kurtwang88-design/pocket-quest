// Makes a review page self-contained: every <img src> becomes an embedded, downscaled data URI,
// so the single HTML file works when opened anywhere (sent by chat, AirDropped, emailed).
// Usage: node tools/inline-review.mjs art-review/gate-a.html  → art-review/gate-a-standalone.html
import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const input = resolve(process.argv[2]);
const out = input.replace(/\.html$/, '-standalone.html');
const dir = dirname(input);
let html = await readFile(input, 'utf8');
const cache = new Map();
const srcs = [...new Set([
  ...[...html.matchAll(/<img[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]),
  ...[...html.matchAll(/url\('([^')]+)'\)/g)].map((m) => m[1]),
])];
for (const src of srcs) {
  if (src.startsWith('data:')) continue;
  const file = resolve(dir, src);
  const img = sharp(await readFile(file));
  const meta = await img.metadata();
  // Phone screenshots and tall backgrounds keep more height; everything else 900 px wide is plenty for review.
  const width = Math.min(meta.width, meta.height > meta.width * 1.5 ? 700 : 900);
  const buf = await img.resize({ width }).webp({ quality: 74, alphaQuality: 80 }).toBuffer();
  cache.set(src, `data:image/webp;base64,${buf.toString('base64')}`);
}
html = html.replace(/(<img[^>]*\ssrc=")([^"]+)(")/g, (all, a, src, b) => (cache.has(src) ? a + cache.get(src) + b : all));
html = html.replace(/url\('([^')]+)'\)/g, (all, src) => (cache.has(src) ? `url('${cache.get(src)}')` : all));
await writeFile(out, html);
console.log(`${out}: ${srcs.length} images, ${(Buffer.byteLength(html) / 1048576).toFixed(1)} MB`);
