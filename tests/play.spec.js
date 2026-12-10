// Full scripted playthroughs (PRD §12). Dice are forced for repeatability.
import { test, expect } from '@playwright/test';
import { setup, newGame, autoplay, setDice } from './helpers.js';

const A1 = 'tutu-moon-lantern';
const A2 = 'dragon-jewels';

async function stickers(page) {
  return page.evaluate(() => window.__pq.S.stickers.map((s) => s.id));
}

test('A1 · 1 hero (Knight) · app dice · talk route · give the star', async ({ page }) => {
  await setup(page);
  await newGame(page, { adv: A1, heroes: [{ cls: 'knight', name: 'Kiki' }] });
  const log = await autoplay(page, { choices: { 'c2-3': 0, 'c2-6': 0 }, wrongFirst: true });
  expect(log.scenes).toContain('c2-4a');
  expect(log.scenes).toContain('c2-5s');
  expect(log.scenes).toContain('c2-7a');
  expect(await stickers(page)).toEqual(expect.arrayContaining(['footprint', 'batChaser', 'moonHero']));
});

test('A1 · 2 heroes (Archer + Wizard) · real dice · sneak route · lantern deal · bonus puzzle', async ({ page }) => {
  await setup(page);
  await newGame(page, { adv: A1, heroes: [{ cls: 'archer', look: 2 }, { cls: 'wizard' }], diceMode: 'real' });
  const log = await autoplay(page, { choices: { 'c2-3': 1, 'c2-6': 1 }, bonus: true, action: 'special' });
  expect(log.scenes).toEqual(expect.arrayContaining(['c2-4b', 'c2-5s', 'c2-1b', 'c2-7b']));
  expect(await stickers(page)).toContain('patternStar');
});

test('A1 · 2 heroes (Healer + Knight) · charge · bad luck triggers rescue · never lose', async ({ page }) => {
  await setup(page, { hero: 1, monster: 6 });
  await newGame(page, { adv: A1, heroes: [{ cls: 'healer' }, { cls: 'knight' }] });
  const log = await autoplay(page, {
    choices: { 'c2-3': 2, 'c2-6': 0 },
    onRescue: async (p) => setDice(p, 6, 1), // after the first rescue, luck turns
    onStep: async (p, s) => { if (s.id === 'c1-8') await setDice(p, 1, 6); },
  });
  expect(log.rescues).toBeGreaterThanOrEqual(2);
  expect(log.scenes).toContain('c2-5');
  expect(log.scenes).not.toContain('c2-4a');
  expect(log.scenes[log.scenes.length - 1]).toBe('c2-7a');
});

test('A1 · failed tests move forward to the full fight', async ({ page }) => {
  await setup(page);
  await newGame(page, { adv: A1, heroes: [{ cls: 'healer' }, { cls: 'archer' }] });
  const log = await autoplay(page, {
    choices: { 'c2-3': 0 },
    onStep: async (p, s) => {
      if (s.id === 'c2-4a') await setDice(p, 1, 1);
      if (s.id === 'c2-5') await setDice(p, 6, 1);
    },
  });
  const t = log.tests.find((x) => x.id === 'c2-4a');
  expect(t.results).toEqual([false, false]); // both heroes tried and failed
  expect(log.scenes).toContain('c2-5');
});

test('A2 · 1 hero (Wizard) · row route · bonus count · app dice', async ({ page }) => {
  await setup(page);
  await newGame(page, { adv: A2, heroes: [{ cls: 'wizard', look: 2 }] });
  const log = await autoplay(page, { choices: { 'd1-3': 0 }, bonus: true, wrongFirst: true });
  expect(log.scenes).toEqual(expect.arrayContaining(['d1-4a', 'd2-1b', 'd2-5']));
  const flags = await page.evaluate(() => window.__pq.S.stickers.map((s) => s.id));
  expect(flags).toEqual(expect.arrayContaining(['magicReader', 'crabWrangler', 'shapeMaster', 'dragonFriend']));
});

test('A2 · 2 heroes (Knight + Healer) · cliff route · real dice · bridge fails forward', async ({ page }) => {
  await setup(page);
  await newGame(page, { adv: A2, heroes: [{ cls: 'knight' }, { cls: 'healer', look: 2 }], diceMode: 'real' });
  const log = await autoplay(page, {
    choices: { 'd1-2': 1, 'd1-3': 1 }, // snack: the rope moment would skip the bridge
    action: 'special',
    onStep: async (p, s) => {
      if (s.id === 'd2-2') await setDice(p, 1, 1);
      if (s.id === 'd2-3') await setDice(p, 6, 1);
    },
  });
  expect(log.scenes).toContain('d1-4b');
  const bridge = log.tests.find((x) => x.id === 'd2-2');
  expect(bridge.results).toEqual([false, false]);
  expect(log.scenes[log.scenes.length - 1]).toBe('d2-5');
});

test('A2 · 2 heroes (Archer + Healer) · monsters hit hard · rescue by Pip', async ({ page }) => {
  await setup(page, { hero: 1, monster: 6 });
  await newGame(page, { adv: A2, heroes: [{ cls: 'archer' }, { cls: 'healer' }] });
  const log = await autoplay(page, { onRescue: async (p) => setDice(p, 6, 1), onStep: async (p, s) => { if (s.id === 'd1-7') await setDice(p, 1, 6); } });
  expect(log.rescues).toBeGreaterThanOrEqual(1);
  expect(log.scenes[log.scenes.length - 1]).toBe('d2-5');
});

test('closing mid-fight and reopening resumes exactly', async ({ page }) => {
  await setup(page, { fresh: true });
  await newGame(page, { adv: A2, heroes: [{ cls: 'knight' }, { cls: 'wizard' }] });
  await autoplay(page, { stopAt: 'd1-6', stopPhase: 'heroAction' });
  // take one action so the fight state is non-trivial
  await page.click('[data-act=fightAction][data-id^="atk:"]', { force: true });
  if (await page.locator('[data-act=target]').count()) await page.locator('[data-act=target]').first().click({ force: true });
  await page.click('[data-act=roll]', { force: true });
  await page.waitForFunction(() => window.__pq.S.run.fight.phase === 'note');
  const before = await page.evaluate(() => JSON.stringify(window.__pq.S.run));
  await page.reload();
  await expect(page.locator('.note')).toBeVisible();
  const after = await page.evaluate(() => JSON.stringify(window.__pq.S.run));
  expect(after).toBe(before);
  const log = await autoplay(page);
  expect(log.scenes[log.scenes.length - 1]).toBe('d2-5');
});

test('GM Magic works in a fight and in a test', async ({ page }) => {
  await setup(page);
  await newGame(page, { adv: A2, heroes: [{ cls: 'archer' }, { cls: 'wizard' }] });
  await autoplay(page, { stopAt: 'd1-6', stopPhase: 'heroAction', choices: { 'd1-2': 2 } }); // lantern: keeps the bridge test
  await page.click('[data-act=openGM]', { force: true });
  await page.click('[data-act=gmTrip]', { force: true });
  await page.click('[data-act=gmTripPick]', { force: true });
  expect(await page.evaluate(() => window.__pq.S.run.fight.monsters.some((m) => m.tripped))).toBe(true);
  await page.click('[data-act=openGM]', { force: true });
  await page.click('[data-act=gmPotion]', { force: true });
  await page.click('[data-act=gmPotionPick]', { force: true });
  expect(await page.evaluate(() => window.__pq.S.run.party[0].potions)).toBe(2);
  await page.click('[data-act=openGM]', { force: true });
  await page.click('[data-act=gmDie]', { force: true });
  await page.click('[data-act=fightAction][data-id^="atk:"]', { force: true });
  await page.locator('[data-act=target]').first().click({ force: true });
  await expect(page.locator('[data-act=roll]')).toHaveAttribute('data-n', '3'); // Archer 2 + GM 1 (a dagger adds to the result, not dice)
  await autoplay(page, { stopAt: 'd2-2', choices: { 'd1-2': 2 } });
  await page.click('[data-act=testStart]', { force: true });
  await page.click('[data-act=openGM]', { force: true });
  await page.click('[data-act=gmDie]', { force: true });
  await page.locator('[data-act=testStat]').first().click({ force: true });
  await expect(page.locator('[data-act=roll]')).toHaveAttribute('data-n', '4'); // 1 base + Ranged 2 + GM 1 (v4.2: items add no dice)
});

test('GM can long-press to skip a scene', async ({ page }) => {
  await setup(page);
  await newGame(page, { adv: A1, heroes: [{ cls: 'knight' }] });
  await page.click('details.gm summary', { force: true });
  const btn = page.locator('[data-hold=skip]');
  await btn.dispatchEvent('pointerdown', { bubbles: true });
  await page.waitForTimeout(400);
  await btn.dispatchEvent('pointerup', { bubbles: true }); // too short: no skip
  expect(await page.evaluate(() => window.__pq.S.run.sceneId)).toBe('c1-1');
  await btn.dispatchEvent('pointerdown', { bubbles: true });
  await page.waitForTimeout(1100);
  expect(await page.evaluate(() => window.__pq.S.run.sceneId)).toBe('c1-2');
});
