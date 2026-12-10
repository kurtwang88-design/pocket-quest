// Convert originals in art-src/ into shipped WebP files in art/ (update-spec §7.6 step 4).
// Usage: node tools/art-convert.mjs [id ...]   (no ids = everything in art-src/{bg,cut,fact,lvl,cover,icon})
import sharp from 'sharp';
import { readdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, parse } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const src = join(root, 'art-src');
const out = join(root, 'art');

// group → output rule and byte budget
const RULES = {
  bg: { w: 1080, h: 1920, q: 78, max: 250_000, fit: 'cover' },
  fact: { w: 1200, h: 900, q: 80, max: 180_000, fit: 'cover' },
  lvl: { w: 1200, h: 900, q: 80, max: 180_000, fit: 'cover' },
  cover: { w: 1200, h: 900, q: 80, max: 180_000, fit: 'cover' },
  esc: { w: 1200, h: 900, q: 80, max: 180_000, fit: 'cover' },
  cut: { w: 512, h: 512, q: 82, max: 70_000, fit: 'contain', alpha: true },
  icon: { w: 256, h: 256, q: 82, max: 25_000, fit: 'contain', alpha: true },
  // overlays made on black: brightness becomes alpha (pq-v4.2 fx-fog; never background removal)
  fx: { w: 400, h: 400, q: 80, max: 70_000, fit: 'cover', luma: true },
};

async function lumaToAlpha(input, rule) {
  const { data, info } = await sharp(input).resize(rule.w, rule.h, { fit: 'cover' }).blur(1.2).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    const l = Math.max(data[i], data[i + 1], data[i + 2]);
    const a = Math.min(255, Math.round(l * 1.25));
    // un-premultiply against black so the wisps keep their colour
    const k = a ? 255 / a : 0;
    out[j] = Math.min(255, Math.round(data[i] * k)); out[j + 1] = Math.min(255, Math.round(data[i + 1] * k)); out[j + 2] = Math.min(255, Math.round(data[i + 2] * k));
    out[j + 3] = a;
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } });
}

// Strips that hold several pieces side by side: [id, [outIds...]] → split into equal columns, as icons.
const STRIPS = { 'pz-a4-candies': ['pz-a4-lolly', 'pz-a4-choc', 'pz-a4-star'],
  // icon batch strips
  'strip-a4-toys': ['pz-a4-ball', 'pz-a4-teddy', 'pz-a4-kite'],
  'strip-a3-sweets-lantern': ['pz-a3-sweets', 'pz-a3-lantern'],
};

async function encode(img, rule, file) {
  let q = rule.q;
  for (;;) {
    const buf = await img.clone().webp({ quality: q, alphaQuality: 90, effort: 6 }).toBuffer();
    if (buf.length <= rule.max || q <= 40) {
      await sharp(buf).toFile(file);
      return { bytes: buf.length, q, ok: buf.length <= rule.max };
    }
    q -= 6;
  }
}

async function prepCut(input, rule) {
  // Trim transparent margins, then pad back to a square with a small margin so every cut-out sits the same way.
  const trimmed = await sharp(input).ensureAlpha().trim({ threshold: 2 }).toBuffer();
  return sharp(trimmed)
    .resize(Math.round(rule.w * 0.94), Math.round(rule.h * 0.94), { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({ top: 15, bottom: 16, left: 15, right: 16, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .resize(rule.w, rule.h);
}

const want = new Set(process.argv.slice(2));
const report = [];
for (const group of Object.keys(RULES)) {
  let files = [];
  try { files = await readdir(join(src, group)); } catch { continue; }
  for (const f of files) {
    const { name } = parse(f);
    if (want.size && !want.has(name)) continue;
    const input = join(src, group, f);
    if (STRIPS[name]) {
      const meta = await sharp(input).metadata();
      const n = STRIPS[name].length;
      const colW = Math.floor(meta.width / n);
      for (let i = 0; i < n; i++) {
        const piece = await sharp(input).extract({ left: i * colW, top: 0, width: colW, height: meta.height }).toBuffer();
        const img = await prepCut(piece, RULES.icon);
        const r = await encode(img, RULES.icon, join(out, `${STRIPS[name][i]}.webp`));
        report.push([STRIPS[name][i], r]);
      }
      continue;
    }
    const rule = RULES[group];
    const img = rule.luma ? await lumaToAlpha(input, rule) : rule.alpha ? await prepCut(input, rule) : sharp(input).resize(rule.w, rule.h, { fit: rule.fit, position: 'centre' });
    const r = await encode(img, rule, join(out, `${name}.webp`));
    report.push([name, r]);
  }
}
for (const [id, r] of report) console.log(`${r.ok ? '✓' : '✗ OVER BUDGET'} ${id}.webp ${(r.bytes / 1024).toFixed(0)} KB (q${r.q})`);
if (report.some(([, r]) => !r.ok)) process.exitCode = 1;
