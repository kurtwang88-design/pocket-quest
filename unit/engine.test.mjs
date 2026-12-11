// Engine unit tests for pq-v4 (update-spec §1). Run: npm run test:unit
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../js/fight.js';
import { newHero, grants, capTotal } from '../js/classes.js';

const force = (hero, monster) => { globalThis.__pqForceDice = (k) => (k === 'hero' ? hero : monster); };

const ADV = {
  monsters: {
    knight: { name: 'Fog Knight', rank: 'champion', health: 3, armorFixed: 5, stats: { melee: 2, ranged: 0, magic: 0, armor: 2 }, attack: { name: 'Foggy Sword', stat: 'melee' }, art: 'x' },
    sprite: { name: 'Fog Sprite', rank: 'weak', health: 1, stats: { melee: 1, ranged: 0, magic: 0, armor: 1 }, attack: { name: 'Puff', stat: 'melee' }, art: 'x' },
  },
  allyDefs: { kim: { name: 'Kim', art: 'x', health: 3, stats: { melee: 2, armor: 1 }, attack: { name: 'Shell Bonk', stat: 'melee' }, special: { id: 'shellShield', name: 'Shell Shield' }, lines: ['Bonk!'], hit: 'Bonk!', miss: 'Whoops.' } },
};

function mkRun(classes = ['knight']) {
  return { party: classes.map((c, i) => newHero(c, 1, 'H' + i)), tutu: { dmg: 0 }, flags: {}, coins: 0, tutuLinesUsed: [] };
}
function fight(run, roster, allies = []) {
  F.startFight(run, ADV, { id: 'f', roster: { 1: roster, 2: roster }, allies });
  return run.fight;
}

test('capTotal keeps shown totals between 1 and 9', () => {
  assert.equal(capTotal(12), 9);
  assert.equal(capTotal(-2), 1);
  assert.equal(capTotal(5), 5);
});

test('armorFixed: champion never rolls armor, hit needs biggest + gear >= number', () => {
  assert.deepEqual(F.monsterArmor(ADV.monsters.knight), { dice: [], need: 5 });
  const run = mkRun();
  const f = fight(run, ['knight']);
  f.phase = 'heroRoll';
  f.pending = { hero: 0, uid: 'm0', pool: 2, mods: [], name: 'Sword', mode: 'damage', gear: { n: 0, label: '' } };
  F.resolveHeroRoll(run, ADV, [4, 2]);
  assert.equal(f.monsters[0].hp, 3, '4 < 5 misses');
  f.phase = 'heroRoll';
  f.pending = { hero: 0, uid: 'm0', pool: 2, mods: [], name: 'Sword', mode: 'damage', gear: { n: 1, label: '🗡️' } };
  F.resolveHeroRoll(run, ADV, [4, 2]);
  assert.equal(f.monsters[0].hp, 2, '4 + 1 dagger = 5 hits');
});

test('long rest heals heroes, Tutu and allies fully', () => {
  const run = mkRun(['knight', 'healer']);
  run.party[0].dmg = 3; run.party[1].dmg = 1; run.tutu.dmg = 2;
  run.allies = { kim: { name: 'Kim', dmg: 2 } };
  F.longRest(run);
  assert.deepEqual([run.party[0].dmg, run.party[1].dmg, run.tutu.dmg, run.allies.kim.dmg], [0, 0, 0, 0]);
});

test('level-up grants add a die and +1 to the attack', () => {
  const run = mkRun(['knight']);
  const G = grants(run);
  G.attackDie = 1; G.attackBonus = 1;
  const f = fight(run, ['knight']);
  f.phase = 'heroAction'; f.pending = { hero: 0 };
  F.chooseAction(run, ADV, F.heroOptions(run, 0).find((o) => o.group === 'attack').id);
  assert.equal(f.phase, 'heroRoll');
  assert.ok(f.pending.mods.some((m) => m.includes('level-up')));
  assert.equal(f.pending.gear.n, 1);
});

test('Kim acts after heroes and Shell Shield cancels one hit', () => {
  const run = mkRun(['knight']);
  run.allies = { kim: { name: 'Kim', art: 'x', dmg: 0 } };
  const f = fight(run, ['sprite'], ['kim']);
  F.begin(run, ADV);
  assert.deepEqual(f.order.map((o) => o.k), ['h', 'a', 'm']);
  f.phase = 'monsterRoll';
  f.pending = { uid: 'm0', hero: 0, pool: 1, name: 'Puff' };
  force(1, 6);
  F.resolveMonsterRoll(run, ADV, [1]);
  assert.equal(f.phase, 'shellAsk');
  F.shellDecision(run, ADV, true);
  assert.equal(run.party[0].dmg, 0);
  assert.equal(f.used.shell, true);
  delete globalThis.__pqForceDice;
});

test('Shining Shield: monster hits do no damage until the Knight\'s next turn', () => {
  const run = mkRun(['knight']);
  run.party[0].skill = 'shiningShield';
  const f = fight(run, ['sprite']);
  f.phase = 'heroAction'; f.pending = { hero: 0 };
  assert.ok(F.heroOptions(run, 0).some((o) => o.id === 'skill' && o.enabled));
  F.chooseAction(run, ADV, 'skill');
  assert.equal(f.shining, 0);
  f.phase = 'monsterRoll';
  f.pending = { uid: 'm0', hero: 0, pool: 1, name: 'Puff' };
  force(1, 6);
  F.resolveMonsterRoll(run, ADV, [1]);
  assert.equal(run.party[0].dmg, 0);
  assert.ok(!F.heroOptions(run, 0).find((o) => o.id === 'skill').enabled, 'once per fight');
  delete globalThis.__pqForceDice;
});

test('Big Hug heals everyone by 1; Giant Star does 2 damage', () => {
  const run = mkRun(['healer', 'wizard']);
  run.party[0].skill = 'bigHug'; run.party[1].skill = 'giantStar';
  run.party[0].dmg = 2; run.party[1].dmg = 1; run.tutu.dmg = 1;
  const f = fight(run, ['knight'], ['tutu']);
  f.phase = 'heroAction'; f.pending = { hero: 0 };
  F.chooseAction(run, ADV, 'skill');
  assert.deepEqual([run.party[0].dmg, run.party[1].dmg, run.tutu.dmg], [1, 0, 0]);
  f.phase = 'heroAction'; f.pending = { hero: 1 };
  F.chooseAction(run, ADV, 'skill');
  assert.equal(f.pending.mode, 'damage2');
  F.resolveHeroRoll(run, ADV, [6]);
  assert.equal(f.monsters[0].hp, 1);
});

// ---------- pq-v4.2 ----------
import { readFileSync } from 'node:fs';
import { migrate, SCHEMA } from '../js/migrate.js';

test('migration: a pq-v4.1 save gets one team bag and the missing v4 fields', () => {
  const s = JSON.parse(readFileSync(new URL('./fixtures/pq-v4.1-save.json', import.meta.url)));
  migrate(s);
  assert.equal(s.schema, SCHEMA);
  assert.equal(s.run.teamItem, 'lantern', 'first hero\'s item becomes the team item');
  assert.equal(s.run.teamItemUsed, false);
  assert.ok(s.run.party.every((h) => !('item' in h)), 'hero items removed');
  assert.deepEqual([s.run.levelsDone, s.run.effectsDone, s.run.buddies], [[], [], []]);
  assert.deepEqual(s.campaigns, {});
  assert.equal(s.facts.length, 1, 'Fact Book kept');
  migrate(s); // idempotent
  assert.equal(s.run.teamItem, 'lantern');
});

test('migration: an old save with no items gets an empty bag; a fresh save is untouched', () => {
  const s = migrate({ run: { party: [{ cls: 'archer', item: null }] } });
  assert.equal(s.run.teamItem, null);
  const t = migrate({ schema: SCHEMA, run: { teamItem: 'rope', teamItemUsed: true, party: [] } });
  assert.equal(t.run.teamItemUsed, true);
});

test('migrated save plays on: grants() fills an empty grants object and a fight still runs', () => {
  const s = migrate(JSON.parse(readFileSync(new URL('./fixtures/pq-v4.1-save.json', import.meta.url))));
  const G = grants(s.run);
  assert.deepEqual([G.attackBonus, G.attackDie, G.team, G.labels], [0, 0, [], []]);
  const adv = JSON.parse(readFileSync(new URL('../data/adventures/golden-turtle.json', import.meta.url)));
  F.startFight(s.run, adv, { ...adv.scenes['c2-6'], id: 'c2-6' });
  F.begin(s.run, adv);
  assert.equal(s.run.fight.phase, 'heroAction');
  assert.ok(F.heroOptions(s.run, 0).every((o) => o.id !== 'snack'), 'no Eat Snack tile any more');
});

test('weakenNextFight drops the last non-boss monster, or hurts the boss / lone monster', () => {
  const adv = { monsters: { a: { rank: 'normal' }, b: { rank: 'weak' }, boss: { rank: 'boss' } } };
  assert.deepEqual(F.weakenRoster(['a', 'a', 'b'], adv), { roster: ['a', 'a'], hurt: null });
  assert.deepEqual(F.weakenRoster(['boss', 'a', 'b'], adv), { roster: ['boss', 'a'], hurt: null });
  assert.deepEqual(F.weakenRoster(['boss', 'a'], adv), { roster: ['boss', 'a'], hurt: 0 }, 'only the boss would be left');
  assert.deepEqual(F.weakenRoster(['boss'], adv), { roster: ['boss'], hurt: 0 });
  assert.deepEqual(F.weakenRoster(['a'], adv), { roster: ['a'], hurt: 0 }, 'no monsters would be left');
  assert.deepEqual(F.weakenRoster(['a', 'b'], adv, 'a'), { roster: ['b'], hurt: null }, 'the monster the story names leaves');
  assert.deepEqual(F.weakenRoster(['a', 'a', 'b'], adv, 'a'), { roster: ['a', 'b'], hurt: null });
  assert.deepEqual(F.weakenRoster(['a', 'b'], adv, 'zzz'), { roster: ['a'], hurt: null }, 'named monster absent: last non-boss');
  const run = mkRun(['knight']);
  run.weaken = 1;
  F.startFight(run, { monsters: { ...ADV.monsters } }, { id: 'f', roster: { 1: ['sprite', 'sprite'] } });
  assert.equal(run.fight.monsters.length, 1);
  assert.equal(run.fight.weakened, true);
  assert.equal(run.weaken, 0, 'used up by one fight');
  // The real snack moments name the monster that leaves (A3 rats, A4 gumdrops).
  for (const [file, moment] of [['golden-turtle', 'c2-S'], ['christmas-eve', 'c3-S']]) {
    const a = JSON.parse(readFileSync(new URL(`../data/adventures/${file}.json`, import.meta.url)));
    const m = a.scenes[moment];
    const e = m.use.effects.find((x) => x.weakenNextFight);
    const fightId = m.use.next;
    for (const size of [['knight'], ['knight', 'healer']]) {
      const r = mkRun(size);
      r.weaken = 1;
      r.weakenMonster = e.monster;
      const roster = a.scenes[fightId].roster[String(size.length)];
      F.startFight(r, a, { ...a.scenes[fightId], id: fightId });
      const count = (list, t) => list.filter((x) => x === t).length;
      assert.equal(count(r.fight.monsters.map((x) => x.type), e.monster), count(roster, e.monster) - 1, `${moment} ${size.length} hero(es): one ${e.monster} left`);
      assert.equal(r.weakenMonster, undefined);
    }
  }
});
