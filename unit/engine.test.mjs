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
