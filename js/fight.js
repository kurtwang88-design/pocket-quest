// Fight engine (PRD §4). A plain-data state machine stored in run.fight, so a fight
// can be saved after every step and resumed exactly where it stopped.
//
// Phases:
//   intro       – read-aloud before the fight
//   heroAction  – pending.hero chooses an action
//   pickTarget  – pending {hero, action, picks[], need, targetKind:'monster'|'friend'}
//   heroRoll    – pending {hero, uid, pool, mods[], name, mode:'damage'|'freeze'}
//   monsterRoll – pending {uid, hero, pool, name}
//   shieldAsk   – pending {uid, hero, knight, monDice, heroDice}
//   note        – note {title, tone, lines[], dice?}; "Next" calls next()
//   victory     – fight won; the scene shows victory text

import { rollPool, highest, pick, d6 } from './dice.js';
import { CLASSES, HEALTH_LABELS, TUTU_LABELS, hasBonus, gearBonus, gearList } from './classes.js';

export const TUTU_STATS = { melee: 2, ranged: 0, magic: 0, armor: 1 };

export const isKO = (h) => h.dmg >= 3;
const mon = (f, uid) => f.monsters.find((m) => m.uid === uid);
export const activeMonsters = (f) => f.monsters.filter((m) => !m.gone);
const standing = (run) => run.party.map((h, i) => i).filter((i) => !isKO(run.party[i]));
export const tutuIn = (f) => (f.allies || []).includes('tutu');
const tutuUp = (run, f) => tutuIn(f) && run.tutu && run.tutu.dmg < 3;

function note(f, n) {
  f.note = n;
  f.phase = 'note';
}

// Gear adds to (or takes from) the biggest number rolled; it never changes how many dice are rolled.
export function gearMod(h, key) {
  const items = gearList(h).filter((g) => g[key]);
  return { n: gearBonus(h, key), label: items.map((g) => g.icon).join('') };
}

export function startFight(run, adv, scene) {
  const size = String(run.party.length);
  const roster = scene.roster[size] || scene.roster['1'];
  const counts = {};
  roster.forEach((t) => (counts[t] = (counts[t] || 0) + 1));
  const seen = {};
  const monsters = roster.map((type, i) => {
    const def = adv.monsters[type];
    let name = def.name;
    if (counts[type] > 1) {
      seen[type] = (seen[type] || 0) + 1;
      name += ' ' + seen[type];
    }
    return { uid: 'm' + i, type, name, hp: def.health, max: def.health, gone: false, frozen: false, tripped: false, smokeUsed: false, smokeActive: false, lastTarget: null };
  });
  run.fight = {
    sceneId: scene.id,
    monsters,
    allies: scene.allies || [],
    giveUp: scene.giveUp || null,
    round: 1,
    order: [],
    turn: 0,
    phase: 'intro',
    pending: null,
    note: null,
    queue: [],
    attackQueue: [],
    used: { bigBark: false, goodBoy: false, shield: false },
    gaveUp: false,
  };
}

function buildOrder(run, f) {
  const order = run.party.map((h, i) => ({ k: 'h', i }));
  if (tutuIn(f)) order.push({ k: 't' });
  f.monsters.forEach((m) => { if (!m.gone) order.push({ k: 'm', uid: m.uid }); });
  return order;
}

export function begin(run, adv) {
  const f = run.fight;
  f.order = buildOrder(run, f);
  f.turn = 0;
  beginTurn(run, adv);
}

function checkEnd(run) {
  const f = run.fight;
  if (f.gaveUp || activeMonsters(f).length === 0) {
    f.phase = 'victory';
    f.pending = null;
    return true;
  }
  return false;
}

function beginTurn(run, adv) {
  const f = run.fight;
  for (let guard = 0; guard < 100; guard++) {
    if (checkEnd(run)) return;
    if (f.turn >= f.order.length) {
      f.round += 1;
      f.order = buildOrder(run, f);
      f.turn = 0;
    }
    const a = f.order[f.turn];
    if (a.k === 'h') {
      if (isKO(run.party[a.i])) { f.turn++; continue; }
      f.phase = 'heroAction';
      f.pending = { hero: a.i };
      return;
    }
    if (a.k === 't') {
      if (!tutuUp(run, f)) { f.turn++; continue; }
      tutuTurn(run, adv);
      return;
    }
    const m = mon(f, a.uid);
    if (!m || m.gone) { f.turn++; continue; }
    if (m.frozen || m.tripped) {
      const line = m.frozen
        ? `${m.name} is frozen like an ice cube! It skips its turn. 🧊`
        : `${m.name} trips over its own feet! It skips its turn. ✨`;
      m.frozen = false;
      m.tripped = false;
      note(f, { title: 'Skipped!', tone: 'good', lines: [line] });
      return;
    }
    monsterTurn(run, adv, m);
    return;
  }
}

// Called by the "Next" button after a note.
export function next(run, adv) {
  const f = run.fight;
  if (f.queue.length) { note(f, f.queue.shift()); return; }
  if (checkEnd(run)) return;
  if (standing(run).length === 0) { rescue(run, adv); return; }
  if (f.attackQueue.length) { setupHeroAttack(run, f.attackQueue.shift()); return; }
  f.turn++;
  beginTurn(run, adv);
}

// ---------- hero turn ----------

function friends(run, f) {
  const list = run.party.map((h, i) => ({ id: 'h' + i, name: h.name, dmg: h.dmg }));
  if (tutuIn(f)) list.push({ id: 'tutu', name: 'Tutu', dmg: run.tutu.dmg });
  return list;
}
const anyHurt = (run, f) => friends(run, f).some((x) => x.dmg > 0);

export function heroOptions(run, i) {
  const h = run.party[i];
  const c = CLASSES[h.cls];
  const f = run.fight;
  const opts = [];
  c.attacks.forEach((a) => opts.push({ id: 'atk:' + a.id, group: 'attack', label: a.name, icon: a.icon, enabled: true }));
  const sp = c.special;
  let ok = true;
  if (sp.id === 'swipe') ok = activeMonsters(f).length >= 2;
  if (sp.id === 'heal') ok = anyHurt(run, f);
  if (sp.id === 'aim') ok = h.aim === 0;
  opts.push({ id: 'special', group: 'special', label: sp.name, icon: sp.icon, enabled: ok });
  opts.push({ id: 'potion', group: 'item', label: `Potion (${h.potions})`, icon: '🧪', enabled: h.potions > 0 && anyHurt(run, f) });
  if (h.item === 'snack' && h.dmg > 0) opts.push({ id: 'snack', group: 'item', label: 'Eat Snack', icon: '🍪', enabled: true });
  return opts;
}

export function chooseAction(run, adv, actionId) {
  const f = run.fight;
  const i = f.pending.hero;
  const h = run.party[i];
  const c = CLASSES[h.cls];
  const mons = activeMonsters(f);

  if (actionId.startsWith('atk:')) {
    const atk = c.attacks.find((a) => 'atk:' + a.id === actionId);
    const base = { hero: i, stat: atk.stat, name: atk.name, mode: 'damage', bonus: 0 };
    if (mons.length === 1) return setupHeroAttack(run, { ...base, uid: mons[0].uid, first: true });
    f.phase = 'pickTarget';
    f.pending = { hero: i, action: actionId, attack: base, picks: [], need: 1, targetKind: 'monster' };
    return;
  }
  if (actionId === 'special') {
    const sp = c.special.id;
    if (sp === 'aim') {
      h.aim = 2;
      note(f, { title: '🎯 Aim Carefully', tone: 'good', lines: [`${h.name} takes a deep breath and aims… The next attack gets +2 dice!`] });
      return;
    }
    if (sp === 'freeze') {
      const base = { hero: i, stat: 'magic', name: c.special.name, mode: 'freeze', bonus: 1 };
      if (mons.length === 1) return setupHeroAttack(run, { ...base, uid: mons[0].uid, first: true });
      f.phase = 'pickTarget';
      f.pending = { hero: i, action: 'special', attack: base, picks: [], need: 1, targetKind: 'monster' };
      return;
    }
    if (sp === 'swipe') {
      f.phase = 'pickTarget';
      f.pending = { hero: i, action: 'special', attack: { hero: i, stat: 'melee', name: c.special.name, mode: 'damage', bonus: 0, fixedPool: 1 }, picks: [], need: 2, targetKind: 'monster' };
      return;
    }
    if (sp === 'heal') {
      f.phase = 'pickTarget';
      f.pending = { hero: i, action: 'heal', picks: [], need: 1, targetKind: 'friend' };
      return;
    }
  }
  if (actionId === 'potion') {
    f.phase = 'pickTarget';
    f.pending = { hero: i, action: 'potion', picks: [], need: 1, targetKind: 'friend' };
    return;
  }
  if (actionId === 'snack') {
    h.item = null;
    h.dmg = Math.max(0, h.dmg - 1);
    note(f, { title: '🍪 Crunch!', tone: 'good', lines: [`${h.name} eats the snack. Yum! Healed 1 box.`] });
  }
}

export function targetOptions(run) {
  const f = run.fight;
  const p = f.pending;
  if (p.targetKind === 'monster') {
    return activeMonsters(f).map((m) => ({ id: m.uid, name: m.name, type: m.type, enabled: !p.picks.includes(m.uid) }));
  }
  return friends(run, f).map((x) => ({ id: x.id, name: x.name, enabled: x.dmg > 0 }));
}

export function chooseTarget(run, adv, id) {
  const f = run.fight;
  const p = f.pending;
  if (p.targetKind === 'friend') {
    const healer = run.party[p.hero];
    let who;
    if (id === 'tutu') { run.tutu.dmg = 0; who = 'Tutu'; }
    else { const t = run.party[Number(id.slice(1))]; t.dmg = 0; who = t.name; }
    if (p.action === 'potion') {
      healer.potions -= 1;
      note(f, { title: '🧪 Glug, glug!', tone: 'good', lines: [`${who} drinks the potion and feels all better!`] });
    } else {
      note(f, { title: '💖 Healing Light', tone: 'good', lines: [`A warm glow wraps around ${who}. All better!`] });
    }
    return;
  }
  p.picks.push(id);
  if (p.picks.length < p.need) return; // swipe needs a second target
  const atks = p.picks.map((uid, n) => ({ ...p.attack, uid, first: n === 0 }));
  f.attackQueue = atks.slice(1);
  setupHeroAttack(run, atks[0]);
}

function setupHeroAttack(run, atk) {
  const f = run.fight;
  const h = run.party[atk.hero];
  const m = mon(f, atk.uid);
  if (!m || m.gone) { // target left already (e.g. second swipe target fled)
    const alt = activeMonsters(f)[0];
    if (!alt) { checkEnd(run); return; }
    atk.uid = alt.uid;
  }
  const target = mon(f, atk.uid);
  const mods = [];
  let pool = atk.fixedPool != null ? atk.fixedPool : CLASSES[h.cls].stats[atk.stat];
  if (atk.bonus) { pool += atk.bonus; mods.push(`+${atk.bonus} spell`); }
  if (atk.first && h.aim) { pool += h.aim; mods.push(`+${h.aim} aimed`); h.aim = 0; }
  if (atk.first && h.pinch) {
    if (pool > 1) { pool -= 1; mods.push('-1 pinched finger'); }
    h.pinch = false;
  }
  pool = Math.max(1, pool);
  if (target.smokeActive) {
    if (pool > 1) { pool -= 1; mods.push('-1 smoke'); }
    target.smokeActive = false;
  }
  f.phase = 'heroRoll';
  f.pending = { hero: atk.hero, uid: target.uid, pool, mods, name: atk.name, stat: atk.stat, mode: atk.mode, gear: gearMod(h, 'attack') };
}

// heroDice: dice the hero rolled, already including any GM Magic bonus die.
export function resolveHeroRoll(run, adv, heroDice) {
  const f = run.fight;
  const p = f.pending;
  const h = run.party[p.hero];
  const m = mon(f, p.uid);
  const def = adv.monsters[m.type];
  const monDice = rollPool(def.stats.armor, 'monster');
  const g = p.gear || { n: 0, label: '' };
  const hit = highest(heroDice) + g.n >= highest(monDice);
  const lines = [];
  if (hit) {
    if (p.mode === 'freeze') {
      m.frozen = true;
      lines.push(`Sparkle, sparkle! ${m.name} is frozen solid and will skip its next turn! 🧊`);
    } else {
      lines.push(`${h.name}'s ${p.name} hits ${m.name}!`);
      damageMonster(run, adv, m, lines);
    }
  } else {
    lines.push(pick([`${m.name} dodges out of the way!`, `Whoosh! Just missed ${m.name}.`, `${m.name} wiggles away. So close!`]));
  }
  note(f, {
    title: hit ? 'HIT!' : 'Miss!', tone: hit ? 'hit' : 'miss', lines,
    dice: { a: heroDice, aLabel: `${h.name} · ${p.name}`, aMod: g.n, aModLabel: g.label, b: monDice, bLabel: `${m.name} · Armor`, hit },
  });
}

function damageMonster(run, adv, m, lines) {
  const f = run.fight;
  const def = adv.monsters[m.type];
  m.hp -= 1;
  if (m.hp <= 0) {
    m.gone = true;
    lines.push(def.defeated);
    return;
  }
  if (def.special && def.special.id === 'smokePuff' && !m.smokeUsed) {
    m.smokeUsed = true;
    m.smokeActive = true;
    lines.push(def.special.text);
  }
  const g = f.giveUp;
  if (g && m.type === g.type && m.hp <= g.atHp) {
    f.gaveUp = true;
    lines.push(g.text);
    const others = activeMonsters(f).filter((x) => x.uid !== m.uid);
    if (others.length) lines.push('Everyone else runs away too!');
    f.monsters.forEach((x) => { x.gone = true; });
  }
}

// ---------- Tutu ----------

function tutuLine(run, adv) {
  const all = adv.tutuLines || [];
  if (!all.length) return '';
  run.tutuLinesUsed = run.tutuLinesUsed || [];
  let unused = all.map((_, i) => i).filter((i) => !run.tutuLinesUsed.includes(i));
  if (!unused.length) { run.tutuLinesUsed = []; unused = all.map((_, i) => i); }
  const idx = pick(unused);
  run.tutuLinesUsed.push(idx);
  return all[idx];
}

function tutuTurn(run, adv) {
  const f = run.fight;
  const mons = activeMonsters(f);
  const weak = mons.filter((m) => adv.monsters[m.type].rank === 'weak');
  if (!f.used.bigBark && mons.length >= 2 && weak.length) {
    f.used.bigBark = true;
    const lines = ['Tutu takes a big breath… "WOOF!!!"'];
    weak.forEach((m) => {
      const r = d6('monster');
      if (r <= 3) { m.gone = true; lines.push(`${m.name} rolls ${r} — it runs away! ${adv.monsters[m.type].defeated}`); }
      else lines.push(`${m.name} rolls ${r} — it stays!`);
    });
    note(f, { title: '🐶 Big Bark!', tone: 'tutu', lines, speaker: 'tutu' });
    return;
  }
  const low = Math.min(...mons.map((m) => m.hp));
  const m = pick(mons.filter((x) => x.hp === low));
  const def = adv.monsters[m.type];
  const tDice = rollPool(TUTU_STATS.melee, 'hero');
  const mDice = rollPool(def.stats.armor, 'monster');
  const hit = highest(tDice) >= highest(mDice);
  const lines = [tutuLine(run, adv)];
  if (hit) {
    lines.push(adv.tutuHit || 'Tutu grabs its sleeve and pulls!');
    damageMonster(run, adv, m, lines);
  } else {
    lines.push(adv.tutuMiss || 'Tutu chases his own tail by mistake.');
  }
  note(f, {
    title: "Tutu's turn!", tone: 'tutu', speaker: 'tutu', lines,
    dice: { a: tDice, aLabel: 'Tutu · Tug-of-War Chomp', b: mDice, bLabel: `${m.name} · Armor`, hit },
  });
}

// ---------- monsters ----------

function chooseHeroTarget(run, m) {
  let cands = standing(run);
  if (cands.length > 1 && m.lastTarget != null) cands = cands.filter((i) => i !== m.lastTarget);
  const best = Math.max(...cands.map((i) => 3 - run.party[i].dmg));
  return pick(cands.filter((i) => 3 - run.party[i].dmg === best));
}

function monsterTurn(run, adv, m) {
  const f = run.fight;
  const def = adv.monsters[m.type];
  const target = chooseHeroTarget(run, m);
  f.phase = 'monsterRoll';
  f.pending = { uid: m.uid, hero: target, pool: def.stats[def.attack.stat], name: def.attack.name };
}

export function resolveMonsterRoll(run, adv, heroDice) {
  const f = run.fight;
  const p = f.pending;
  const m = mon(f, p.uid);
  const monDice = rollPool(p.pool, 'monster');
  const target = run.party[p.hero];
  const g = gearMod(target, 'armor');
  const hit = highest(monDice) >= highest(heroDice) + g.n;
  if (hit && !f.used.shield) {
    const k = run.party.findIndex((h, i) => i !== p.hero && hasBonus(h, 'shieldBuddy') && !isKO(h));
    if (k >= 0) {
      f.phase = 'shieldAsk';
      f.pending = { ...p, knight: k, monDice, heroDice, gear: g };
      return;
    }
  }
  const lines = [];
  if (hit) applyMonsterHit(run, adv, m, p.hero, lines);
  else lines.push(pick([`${target.name} blocks it! Clang!`, `${m.name} misses! ${target.name} is too quick.`, `Ha! ${m.name} misses!`]));
  m.lastTarget = p.hero;
  note(f, {
    title: hit ? 'Ouch!' : 'Blocked!', tone: hit ? 'ouch' : 'good', lines,
    dice: { a: monDice, aLabel: `${m.name} · ${p.name}`, b: heroDice, bLabel: `${target.name} · Armor`, bMod: g.n, bModLabel: g.label, hit },
  });
}

export function shieldDecision(run, adv, yes) {
  const f = run.fight;
  const p = f.pending;
  const m = mon(f, p.uid);
  const lines = [];
  let who = p.hero;
  if (yes) {
    f.used.shield = true;
    who = p.knight;
    lines.push(`${run.party[p.knight].name} jumps in front with a shield! "I've got you!"`);
  }
  applyMonsterHit(run, adv, m, who, lines);
  m.lastTarget = p.hero;
  note(f, {
    title: yes ? '🛡️ Shield Buddy!' : 'Ouch!', tone: yes ? 'good' : 'ouch', lines,
    dice: { a: p.monDice, aLabel: `${m.name} · ${p.name}`, b: p.heroDice, bLabel: `${run.party[p.hero].name} · Armor`, bMod: (p.gear || {}).n, bModLabel: (p.gear || {}).label, hit: true },
  });
}

function applyMonsterHit(run, adv, m, heroIdx, lines) {
  const f = run.fight;
  const def = adv.monsters[m.type];
  const h = run.party[heroIdx];
  const sp = def.special && def.special.id;
  if (sp === 'snackSnatch' && h.item === 'snack') {
    h.item = null;
    lines.push(`${m.name} grabs ${h.name}'s snack and eats it! "${def.special.text}"`);
    return;
  }
  h.dmg = Math.min(3, h.dmg + 1);
  lines.push(`${m.name} hits ${h.name}! ${h.name} is ${HEALTH_LABELS[h.dmg - 1]}.`);
  if (isKO(h)) {
    lines.push(`${h.name} is knocked out! 😵`);
    if (tutuUp(run, f) && !f.used.goodBoy) {
      f.used.goodBoy = true;
      h.dmg = 2;
      lines.push(`Tutu runs over and licks ${h.name}'s face. Slurp, slurp! "Wake up!" ${h.name} is back up with 1 health! 🐶`);
    }
  } else if (sp === 'pinch') {
    h.pinch = true;
    lines.push(`"${def.special.text}" ${h.name}'s next attack rolls 1 fewer die.`);
  }
}

// ---------- never-lose rule ----------

function rescue(run, adv) {
  const f = run.fight;
  run.party.forEach((h) => { h.dmg = 2; });
  f.monsters.forEach((m) => { if (!m.gone) m.hp = Math.max(1, m.hp - 1); });
  const r = adv.rescue || { title: 'Rescue!', text: 'A friendly helper wakes everybody up!' };
  note(f, { title: r.title, tone: 'rescue', lines: [r.text, 'Every hero stands up with 1 health, and every monster gets a little bit tired!'] });
  f.order = buildOrder(run, f);
  f.turn = -1; // next() moves to 0: heroes go first
}

// ---------- GM Magic ----------

export function tripMonster(run, uid) {
  const m = mon(run.fight, uid);
  if (m) m.tripped = true;
}

// ---------- after the fight ----------

export function shortRest(run) {
  run.party.forEach((h) => {
    h.dmg = isKO(h) ? 2 : Math.max(0, h.dmg - 1);
    h.pinch = false;
    h.aim = 0;
  });
  if (run.tutu) run.tutu.dmg = run.tutu.dmg >= 3 ? 2 : Math.max(0, run.tutu.dmg - 1);
}

export function endFight(run) {
  shortRest(run);
  run.fight = null;
}

export function winNow(run) { // GM skip
  const f = run.fight;
  f.monsters.forEach((m) => { m.gone = true; });
  f.phase = 'victory';
  f.pending = null;
}

export { TUTU_LABELS };
