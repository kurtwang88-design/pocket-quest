// Validates adventure JSON: links, monsters, stickers, speakers, allies, art files.
// Usage: node tools/check-adventure.mjs data/adventures/golden-turtle.json [--art]
import { readFileSync, existsSync } from 'node:fs';
const file = process.argv[2];
const checkArt = process.argv.includes('--art');
const a = JSON.parse(readFileSync(file, 'utf8'));
const errs = [];
const warn = [];
const TYPES = new Set(['story', 'talk', 'choice', 'test', 'puzzle', 'magicWord', 'fight', 'shop', 'chapterEnd', 'ending', 'levelUp', 'escape', 'itemMoment']);
const sc = a.scenes || {};
if (!sc[a.start]) errs.push(`start "${a.start}" missing`);
const arts = new Set();
const walkArt = (o) => { if (!o || typeof o !== 'object') return; for (const [k, v] of Object.entries(o)) { if (typeof v === 'string' && /^art\//.test(v)) arts.add(v); else walkArt(v); } };
walkArt(a);
const links = (s) => [s.next, ...(s.options || []).map((o) => o.next), s.success && s.success.next, s.fail && s.fail.next, s.victory && s.victory.next, s.escaped && s.escaped.next, s.caught && s.caught.next, s.use && s.use.next, s.without && s.without.next].filter(Boolean);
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
  if (s.type === 'itemMoment') {
    if (!['rope', 'snack', 'lantern'].includes(s.item)) errs.push(`${id}: itemMoment item must be rope|snack|lantern`);
    if (!s.use || !s.without || !s.use.next || !s.without.next) errs.push(`${id}: itemMoment needs use.next and without.next`);
    // The team packed only ONE item: a moment the team reaches without its item must not name any item.
    if (s.gmRead) errs.push(`${id}: itemMoment must not have gmRead (the app writes the GM line only when the item was packed)`);
    const w = s.without || {};
    const shownWithout = (w.text || []).length || w.says;
    const itemWord = /\b(rope|ropes|snack|snacks|lantern|lanterns)\b/i;
    const texts = shownWithout ? [s.title, ...(s.readAloud || []), ...(s.says || []).map((x) => x.text), ...(w.text || []), ...(w.says || []).map((x) => x.text)] : [];
    for (const t of texts) if (t && itemWord.test(t.replace(/Moon Lantern/g, ''))) errs.push(`${id}: names an item in text the team sees without the ${s.item}: "${t.slice(0, 60)}"`);
    for (const e of (s.use && s.use.effects) || []) if (e.weakenNextFight && e.monster && !(a.monsters || {})[e.monster]) errs.push(`${id}: weakenNextFight monster ${e.monster} undefined`);
  }
  if (s.items) errs.push(`${id}: "items" bonuses were removed in v4.2 (use an itemMoment)`);
  for (const o of s.options || []) if (o.requires && o.requires.teamItem && !['rope', 'snack', 'lantern'].includes(o.requires.teamItem)) errs.push(`${id}: bad requires.teamItem`);
  if (s.store === 'item') errs.push(`${id}: per-hero items were removed in v4.2 (use who: "team", store: "teamItem")`);
  if (s.fact && (!s.fact.title || !Array.isArray(s.fact.text) || !s.fact.art)) errs.push(`${id}: fact needs title, text[], art`);
}
// v4.2 (§1.9): one team-bag pick and one item moment per item, on the main path.
const ims = Object.entries(sc).filter(([, s]) => s.type === 'itemMoment');
if (Object.values(sc).some((s) => s.store === 'teamItem') || ims.length) {
  for (const it of ['rope', 'snack', 'lantern']) {
    // A choice option with requires.teamItem is that item's moment too (A1's lantern ending).
    const n = ims.filter(([, s]) => s.item === it).length + Object.values(sc).filter((s) => (s.options || []).some((o) => o.requires && o.requires.teamItem === it)).length;
    if (n !== 1) errs.push(`expected exactly 1 ${it} itemMoment, found ${n}`);
  }
  if (!Object.values(sc).some((s) => s.who === 'team' && s.store === 'teamItem')) errs.push('no "Pack the Team Bag" scene (who: team, store: teamItem)');
}
for (const [id, m] of Object.entries(a.monsters || {})) if (m.like && !(a.monsters || {})[m.like]) errs.push(`monster ${id}: like ${m.like} undefined`);
for (const [id, m] of Object.entries(a.monsters || {})) if (m.special && m.special.id === 'snackSnatch') errs.push(`monster ${id}: snackSnatch was removed in v4.2`);
for (const [id, m] of Object.entries(a.monsters || {})) for (const k of ['name', 'health', 'stats', 'attack', 'art']) if (m[k] == null) errs.push(`monster ${id}: ${k} missing`);
if (checkArt) for (const p of arts) if (!existsSync(p)) warn.push(`art missing: ${p}`);
console.log(`${file}: ${Object.keys(sc).length} scenes, ${reach.size} reachable, ${arts.size} art refs`);
warn.forEach((w) => console.log('  warn', w));
errs.forEach((e) => console.log('  ERROR', e));
process.exit(errs.length ? 1 : 0);
