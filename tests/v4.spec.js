// pq-v4 playthroughs: Adventures 3 and 4, champions, level-up, Kim, buddy, facts, long rest (update-spec §10).
import { test, expect } from '@playwright/test';
import { setup, newGame, autoplay } from './helpers.js';

const A3 = 'golden-turtle';
const A4 = 'christmas-eve';
const S = (page) => page.evaluate(() => window.__pq.S);

for (const [adv, sticks] of [[A3, ['a3s1', 'a3s4', 'a3s6']], [A4, ['a4s1', 'a4s4', 'a4s7']]]) {
  test(`${adv} · 1 hero (Knight) · full playthrough`, async ({ page }) => {
    await setup(page);
    await newGame(page, { adv, heroes: [{ cls: 'knight' }] });
    const log = await autoplay(page, { wrongFirst: true });
    const st = await S(page);
    expect(st.stickers.map((s) => s.id)).toEqual(expect.arrayContaining(sticks));
    expect(log.scenes.length).toBeGreaterThan(30);
  });

  test(`${adv} · 2 heroes (Wizard + Healer) · choices · bonus · specials`, async ({ page }) => {
    await setup(page);
    await newGame(page, { adv, heroes: [{ cls: 'wizard' }, { cls: 'healer', look: 2 }] });
    const choices = {};
    const a = await page.evaluate(() => window.__pq.ctx.adv);
    for (const [id, sc] of Object.entries(a.scenes)) if (sc.type === 'choice' && sc.who !== 'each') choices[id] = sc.options.length - 1;
    await autoplay(page, { choices, bonus: true, action: 'special' });
    expect((await S(page)).run).toBeNull();
  });
}

test('A3 · champions show "Need 5", Kim joins at the level-up and Shell Shield fires once per fight', async ({ page }) => {
  await setup(page, { hero: 6, monster: 6 }); // ties: heroes hit, monsters hit → Shell Shield is asked
  await newGame(page, { adv: A3, heroes: [{ cls: 'knight' }] });
  await autoplay(page, { stopAt: 'c4-7', gear: ['dagger'] }); // no vest, so monster ties land
  await expect(page.locator('.lu-card')).toHaveCount(1);
  await autoplay(page, { stopAt: 'c5-1' });
  expect(Object.keys((await S(page)).run.allies || {})).toEqual(['kim']);
  let sawNeed = false;
  let shells = 0;
  await autoplay(page, {
    stopAt: 'c5-end',
    onStep: async (p, s) => {
      if (s.fight && s.fight.phase === 'heroRoll' && await p.locator('[data-testid=need]').count()) sawNeed = true;
      if (s.fight && s.fight.phase === 'shellAsk') shells++;
    },
  });
  expect(sawNeed).toBe(true);
  expect(shells).toBe(1);
});

test('long rest at every chapter end, fact cards go into the Fact Book', async ({ page }) => {
  await setup(page, { hero: 6, monster: 6 });
  await newGame(page, { adv: A3, heroes: [{ cls: 'knight' }] });
  await page.click('[data-act=openFact]');
  await expect(page.getByTestId('fact-card')).toBeVisible();
  await page.click('[data-act=factWow]');
  await autoplay(page, { stopAt: 'c1-end' });
  const r = (await S(page)).run;
  expect(r.party[0].dmg).toBe(0);
  expect(r.tutu.dmg).toBe(0);
  expect((await S(page)).facts.map((f) => f.title)).toContain('Sword Lake');
  await page.click('[data-act=home]');
  await page.click('[data-act=stickers]');
  await page.click('[data-act=bookTab][data-t=facts]');
  await expect(page.locator('.fact-tile')).toHaveCount(1);
});

test('A4 · Pepper joins the party bar as a buddy', async ({ page }) => {
  await setup(page);
  await newGame(page, { adv: A4, heroes: [{ cls: 'archer' }] });
  await autoplay(page, { stopAt: 'c1-4' });
  await expect(page.locator('.chip.buddy')).toHaveCount(1);
});
