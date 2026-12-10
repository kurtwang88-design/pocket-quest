// Fight balance simulator (update-spec §2). Plays every fight of every adventure many times with
// seeded dice and the "worst" policy (nobody heals, no potions, Shield Buddy and Shell Shield declined).
// Each hero has a Dagger and a Padded Vest; level-up grants and allies picked up earlier on the
// main path apply. Used by tests/balance.spec.js; run by hand: node tools/balance.mjs [n]
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import * as F from '../js/fight.js';
import { newHero, heroArmor } from '../js/classes.js';
import { rollPool } from '../js/dice.js';

const root = fileURLToPath(new URL('..', import.meta.url));

function seeded(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Fights in main-path order, with the grants and allies the party has by then.
export function fightsOf(adv) {
  const seen = new Set();
  const out = [];
  const grants = { attackBonus: 0, attackDie: 0, team: [], labels: [] };
  const allies = {};
  const skills = {};
  const queue = [adv.start];
  while (queue.length) {
    const id = queue.shift();
    if (!id || seen.has(id) || !adv.scenes[id]) continue;
    seen.add(id);
    const s = adv.scenes[id];
    if (s.type === 'levelUp') for (const g of s.grants || []) {
      if (g.kind === 'attackBonus') grants.attackBonus += g.value || 1;
      if (g.kind === 'attackDie') grants.attackDie += g.value || 1;
      if (g.kind === 'teamSkill') grants.team.push(g.skill);
      if (g.kind === 'ally') allies[g.ally] = { name: g.ally, dmg: 0 };
      if (g.kind === 'skill') Object.assign(skills, g.byClass || {});
    }
    for (const e of s.effects || []) if (e.allyJoin && e.allyJoin !== 'tutu') allies[e.allyJoin] = { name: e.allyJoin, dmg: 0 };
    if (s.type === 'fight') out.push({ id, scene: { ...s, id }, grants: JSON.parse(JSON.stringify(grants)), allies: JSON.parse(JSON.stringify(allies)), skills: { ...skills } });
    queue.push(...[s.next, ...(s.options || []).map((o) => o.next), s.success && s.success.next, s.fail && s.fail.next, s.victory && s.victory.next, s.without && s.without.next, s.escaped && s.escaped.next, s.caught && s.caught.next].filter(Boolean));
  }
  return out;
}

export function simFight(adv, fight, classes) {
  const party = classes.map((c, i) => ({ ...newHero(c, 1, `H${i}`), weapon: 'dagger', armor: 'vest' }));
  const run = { party, tutu: { dmg: 0 }, flags: {}, coins: 0, tutuLinesUsed: [], grants: JSON.parse(JSON.stringify(fight.grants)), allies: JSON.parse(JSON.stringify(fight.allies)) };
  F.startFight(run, adv, fight.scene);
  F.begin(run, adv);
  let rescued = false;
  for (let steps = 0; steps < 5000; steps++) {
    const f = run.fight;
    switch (f.phase) {
      case 'victory': return { rounds: f.round, rescued };
      case 'heroAction': {
        const o = F.heroOptions(run, f.pending.hero).filter((x) => x.group === 'attack' && x.enabled);
        F.chooseAction(run, adv, o[0].id);
        break;
      }
      case 'pickTarget': F.chooseTarget(run, adv, F.targetOptions(run).filter((x) => x.enabled)[0].id); break;
      case 'heroRoll': F.resolveHeroRoll(run, adv, rollPool(f.pending.pool, 'hero')); break;
      case 'monsterRoll': F.resolveMonsterRoll(run, adv, rollPool(heroArmor(run.party[f.pending.hero]), 'hero')); break;
      case 'shieldAsk': F.shieldDecision(run, adv, false); break;
      case 'shellAsk': F.shellDecision(run, adv, false); break;
      case 'note': if (f.note.tone === 'rescue') rescued = true; F.next(run, adv); break;
      default: throw new Error(`stuck in ${f.phase}`);
    }
  }
  throw new Error(`${fight.id}: fight did not end`);
}

export const PARTIES = { 1: [['knight'], ['archer'], ['healer'], ['wizard']], 2: [['knight', 'healer'], ['archer', 'wizard']] };

export function balance(n = 5000, seed = 1) {
  const rnd = seeded(seed);
  const prev = [globalThis.__pqForceDice, globalThis.__pqRandom];
  globalThis.__pqForceDice = () => 1 + Math.floor(rnd() * 6);
  globalThis.__pqRandom = rnd;
  const rows = [];
  try {
    const dir = join(root, 'data/adventures');
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.json') && x !== 'index.json').sort()) {
      const adv = JSON.parse(readFileSync(join(dir, f), 'utf8'));
      for (const fight of fightsOf(adv)) for (const size of [1, 2]) for (const classes of PARTIES[size]) {
        let rescues = 0;
        let rounds = 0;
        for (let i = 0; i < n; i++) { const r = simFight(adv, fight, classes); rounds += r.rounds; if (r.rescued) rescues++; }
        rows.push({ adv: adv.id, fight: fight.id, party: classes.join('+'), size, rescue: rescues / n, rounds: rounds / n });
      }
    }
  } finally { [globalThis.__pqForceDice, globalThis.__pqRandom] = prev; }
  return rows;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const t = Date.now();
  const rows = balance(Number(process.argv[2]) || 2000);
  for (const r of rows) console.log(`${r.adv.padEnd(18)} ${r.fight.padEnd(6)} ${r.party.padEnd(14)} rescue ${(r.rescue * 100).toFixed(1).padStart(5)}%  rounds ${r.rounds.toFixed(2)}${(r.size === 2 && r.rescue > 0.05) || (r.size === 1 && r.rescue > 0.15) || r.rounds > 6 ? '  ✗' : ''}`);
  console.log(`${rows.length} rows in ${((Date.now() - t) / 1000).toFixed(1)} s`);
}
