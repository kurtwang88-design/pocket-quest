// Validates adventure JSON: links, monsters, stickers, speakers, allies, art files.
// Usage: node tools/check-adventure.mjs data/adventures/golden-turtle.json [--art]
import { readFileSync, existsSync } from 'node:fs';
const file = process.argv[2];
const checkArt = process.argv.includes('--art');
const a = JSON.parse(readFileSync(file, 'utf8'));
const errs = [];
const warn = [];
const TYPES = new Set(['story', 'talk', 'choice', 'test', 'puzzle', 'magicWord', 'fight', 'shop', 'chapterEnd', 'ending', 'levelUp', 'escape']);
const sc = a.scenes || {};
if (!sc[a.start]) errs.push(`start "${a.start}" missing`);
const arts = new Set();
const walkArt = (o) => { if (!o || typeof o !== 'object') return; for (const [k, v] of Object.entries(o)) { if (typeof v === 'string' && /^art\//.test(v)) arts.add(v); else walkArt(v); } };
walkArt(a);
const links = (s) => [s.next, ...(s.options || []).map((o) => o.next), s.success && s.success.next, s.fail && s.fail.next, s.victory && s.victory.next, s.escaped && s.escaped.next, s.caught && s.caught.next].filter(Boolean);
const reach = new Set();
const stack = [a.start];
while (stack.length) { const id = stack.pop(); if (reach.has(id) || !sc[id]) continue; reach.add(id); stack.push(...links(sc[id])); }
for (const [id, s] of Object.entries(sc)) {
  if (s.id && s.id !== id) errs.push(`${id}: id field "${s.id}" differs`);
  if (!TYPES.has(s.type)) errs.push(`${id}: unknown type ${s.type}`);
  for (const n of links(s)) if (!sc[n]) errs.push(`${id}: next "${n}" missing`);
  if (!links(s).length && s.type !== 'ending') errs.push(`${id}: no next`);
  if (!reach.has(id)) warn.push(`${id}: unreachable`);
  if (s.type === 'fight') {
    for (const k of ['1', '2']) for (const m of (s.roster || {})[k] || []) if (!(a.monsters || {})[m]) errs.push(`${id}: monster ${m} undefined`);
    if (!(s.roster || {})['1']) errs.push(`${id}: roster 1 missing`);
    for (const al of s.allies || []) if (al !== 'tutu' && !(a.allyDefs || {})[al]) errs.push(`${id}: ally ${al} undefined`);
  }
  if ((s.type === 'chapterEnd' || s.type === 'ending') && s.sticker && !(a.stickers || {})[s.sticker]) errs.push(`${id}: sticker ${s.sticker} undefined`);
  for (const w of [s.speaker, ...((s.says || []).map((x) => x.who))].filter(Boolean)) if (!(a.speakers || {})[w]) errs.push(`${id}: speaker ${w} undefined`);
  for (const g of s.grants || []) if (g.kind === 'ally' && !(a.allyDefs || {})[g.ally]) errs.push(`${id}: grant ally ${g.ally} undefined`);
  if (s.fact && (!s.fact.title || !Array.isArray(s.fact.text) || !s.fact.art)) errs.push(`${id}: fact needs title, text[], art`);
}
for (const [id, m] of Object.entries(a.monsters || {})) for (const k of ['name', 'health', 'stats', 'attack', 'art']) if (m[k] == null) errs.push(`monster ${id}: ${k} missing`);
if (checkArt) for (const p of arts) if (!existsSync(p)) warn.push(`art missing: ${p}`);
console.log(`${file}: ${Object.keys(sc).length} scenes, ${reach.size} reachable, ${arts.size} art refs`);
warn.forEach((w) => console.log('  warn', w));
errs.forEach((e) => console.log('  ERROR', e));
process.exit(errs.length ? 1 : 0);
