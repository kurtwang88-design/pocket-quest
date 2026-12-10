// Gate C contact sheet (update-spec §7.6 step 6): every picture an adventure uses + real in-app shots.
// Usage: node tools/contact-sheet.mjs <adventure-id>  →  art-review/<id>.html (run tools/inline-review.mjs after)
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const id = process.argv[2];
const a = JSON.parse(readFileSync(join(root, `data/adventures/${id}.json`), 'utf8'));
const idx = JSON.parse(readFileSync(join(root, 'data/adventures/index.json'), 'utf8')).adventures.find((x) => x.id === id);
const refs = new Set();
const walk = (o) => { if (!o || typeof o !== 'object') return; for (const v of Object.values(o)) { if (typeof v === 'string' && /^art\/.*\.webp$/.test(v)) refs.add(v); else walk(v); } };
walk(a);
if (idx && idx.cover) refs.add(idx.cover);
Object.keys(a.stickers || {}).forEach((s) => refs.add(`art/sticker-${s}.webp`));
['knight', 'archer', 'healer', 'wizard'].forEach((c) => ['a', 'b'].forEach((l) => refs.add(`art/hero-${c}-${l}.webp`)));
const groups = [
  ['Cover, background, fact cards and level-up', /\/(cover|bg|fact|lvl)-/],
  ['Heroes, Tutu, friends and people', /\/(hero|tutu|ally|buddy|npc)-/],
  ['Monsters', /\/mon-/],
  ['Puzzle pieces and magic-word pictures', /\/(pz|word)-/],
  ['Stickers', /\/sticker-/],
];
const name = (p) => p.replace(/^art\/|\.webp$/g, '');
const tile = (p) => `<figure class="${/\/(cover|bg|fact|lvl)-/.test(p) ? 'wide' : ''}">${existsSync(join(root, p)) ? `<img src="../${p}" alt="">` : '<div class="miss">missing</div>'}<figcaption>${name(p)}</figcaption></figure>`;
const used = new Set();
const sections = groups.map(([title, re]) => {
  const list = [...refs].filter((p) => re.test(p) && !used.has(p)).sort();
  list.forEach((p) => used.add(p));
  return list.length ? `<h2>${title} <small>${list.length}</small></h2><div class="grid">${list.map(tile).join('')}</div>` : '';
}).join('');
const shots = readdirSync(join(root, 'art-review/shots')).filter((f) => f.startsWith(`gc-${id}-`)).sort();
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Gate C · ${a.title}</title><style>
body{margin:0;background:#efe7d8;font-family:ui-rounded,"SF Pro Rounded",system-ui,sans-serif;color:#2b2d42}main{padding:24px 28px}
h1{margin:0 0 4px}h2{margin:26px 0 10px}h2 small{color:#6b7088;font-weight:600}.sub{color:#6b7088;margin:0}
.grid{display:flex;flex-wrap:wrap;gap:12px}figure{margin:0;width:150px;background:#fff;border-radius:14px;padding:8px;text-align:center;
background-image:linear-gradient(45deg,#f3f0ea 25%,transparent 25%,transparent 75%,#f3f0ea 75%),linear-gradient(45deg,#f3f0ea 25%,transparent 25%,transparent 75%,#f3f0ea 75%);background-size:16px 16px;background-position:0 0,8px 8px}
figure img{width:134px;height:134px;object-fit:contain}figure.wide{width:260px}figure.wide img{width:244px;height:183px;object-fit:cover;border-radius:8px}
figcaption{font-size:12px;font-weight:700;margin-top:4px;word-break:break-all}.miss{height:134px;display:flex;align-items:center;justify-content:center;color:#e8505b;font-weight:900}
.shots{display:flex;flex-wrap:wrap;gap:16px}.shots figure{width:200px;background:none;padding:0}.shots img{width:200px;height:auto;object-fit:contain;border-radius:18px;box-shadow:0 0 0 5px #1d1f2b}
</style></head><body><main><h1>Gate C · ${a.title}</h1><p class="sub">Every picture this adventure uses (${refs.size}), then real screens from the app at 390×844 (party: Knight + Healer).</p>
${sections}<h2>In the app <small>${shots.length} screens</small></h2><div class="shots">${shots.map((f) => `<figure><img src="shots/${f}" alt=""><figcaption>${f.replace(`gc-${id}-`, '').replace('.png', '')}</figcaption></figure>`).join('')}</div></main></body></html>`;
writeFileSync(join(root, `art-review/${id}.html`), html);
console.log(`art-review/${id}.html: ${refs.size} pictures, ${shots.length} screens`);
