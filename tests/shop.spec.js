// Purse, starting shop, gear dice, rare coin finds and the potion merchant.
import { test, expect } from '@playwright/test';
import { setup, newGame, autoplay, tap } from './helpers.js';

const run = (page) => page.evaluate(() => window.__pq.S.run);

test('starting shop: budget, buy, cannot overspend, give back, swap', async ({ page }) => {
  await setup(page);
  await newGame(page, { adv: 'tutu-moon-lantern', heroes: [{ cls: 'knight' }, { cls: 'healer' }] });
  await autoplay(page, { stopAt: 'c1-shop' });
  expect((await run(page)).coins).toBe(10); // 5 per hero, shared purse
  await expect(page.getByTestId('purse')).toHaveText('10');

  await tap(page, '[data-act=shopBuy][data-id=club]'); // Knight: club (3)
  await tap(page, '[data-act=shopBuy][data-id=shield]'); // Knight: shield (3)
  let r = await run(page);
  expect(r.coins).toBe(4);
  expect(r.party[0]).toMatchObject({ weapon: 'club', armor: 'shield' });

  await tap(page, '[data-act=shopBuy][data-id=dagger]'); // swap club→dagger: refund 3, pay 2
  r = await run(page);
  expect(r.coins).toBe(5);
  expect(r.party[0].weapon).toBe('dagger');

  await tap(page, '[data-act=shopReturn][data-id=shield]'); // give back: full refund
  expect((await run(page)).coins).toBe(8);

  await tap(page, '[data-act=shopHero][data-i="1"]'); // Healer's turn
  await tap(page, '[data-act=shopBuy][data-id=club]');
  await tap(page, '[data-act=shopBuy][data-id=shield]');
  expect((await run(page)).coins).toBe(2);
  await tap(page, '[data-act=shopHero][data-i="0"]');
  await expect(page.locator('.shop-item', { hasText: 'Big Shield' }).locator('button')).toHaveText('Need 1 more');
  await expect(page.locator('.shop-item', { hasText: 'Big Shield' }).locator('button')).toBeDisabled();
  await tap(page, '[data-act=shopBuy][data-id=vest]');
  expect((await run(page)).coins).toBe(0);
});

test('gear changes the dice: weapon adds attack dice, armor adds armor dice', async ({ page }) => {
  await setup(page, { hero: 6, monster: 1 });
  await newGame(page, { adv: 'dragon-jewels', heroes: [{ cls: 'knight' }, { cls: 'healer' }] });
  await autoplay(page, { stopAt: 'd1-shop' });
  await tap(page, '[data-act=shopBuy][data-id=club]'); // Knight: melee 2+2=4, armor 2-1=1
  await tap(page, '[data-act=shopHero][data-i="1"]');
  await tap(page, '[data-act=shopBuy][data-id=dagger]'); // Healer: attack 1+1=2
  await tap(page, '[data-act=shopBuy][data-id=vest]'); // Healer: armor 1+1=2
  await tap(page, '[data-act=next]');
  await autoplay(page, { stopAt: 'd1-6', stopPhase: 'heroAction' });

  await tap(page, '[data-act=fightAction][data-id="atk:sword"]');
  await tap(page, page.locator('[data-act=target]').first());
  await expect(page.locator('[data-act=roll]')).toHaveAttribute('data-n', '4');
  await expect(page.locator('.mods')).toContainText('Big Club');

  // armor dice with gear: Knight 2-1 (club) = 1, Healer 1+1 (vest) = 2
  const armor = await page.evaluate(async () => {
    const m = await import('./js/classes.js');
    return window.__pq.S.run.party.map((h) => m.heroArmor(h));
  });
  expect(armor).toEqual([1, 2]);
  // and the monster's turn asks for exactly that many armor dice
  await tap(page, '[data-act=roll]');
  for (let i = 0; i < 20; i++) {
    const f = (await run(page)).fight;
    if (f.phase === 'monsterRoll') {
      await expect(page.locator('[data-act=roll]')).toHaveAttribute('data-n', String(armor[f.pending.hero]));
      break;
    }
    if (f.phase === 'note') await tap(page, '[data-act=fightNext]');
    else if (f.phase === 'heroAction') { await tap(page, '[data-act=fightAction][data-id^="atk:"]'); }
    else if (f.phase === 'pickTarget') await tap(page, page.locator('[data-act=target]').first());
    else if (f.phase === 'heroRoll') {
      if (f.pending.hero === 1) await expect(page.locator('[data-act=roll]')).toHaveAttribute('data-n', '2'); // Healer 1 + Dagger 1
      await tap(page, '[data-act=roll]');
    }
    await page.waitForFunction(() => !window.__pq.ui.busy);
  }
  expect((await run(page)).fight.phase).toBe('monsterRoll');
});

test('coins are rare and the merchant only sells potions', async ({ page }) => {
  await setup(page);
  await newGame(page, { adv: 'tutu-moon-lantern', heroes: [{ cls: 'archer' }, { cls: 'wizard' }] });
  await autoplay(page, { stopAt: 'c1-shop' });
  await tap(page, '[data-act=shopBuy][data-id=dagger]');
  await tap(page, '[data-act=shopHero][data-i="1"]');
  await tap(page, '[data-act=shopBuy][data-id=dagger]');
  await tap(page, '[data-act=shopBuy][data-id=vest]'); // 10 - 6 = 4 left
  await tap(page, '[data-act=next]');
  await autoplay(page, { stopAt: 'c2-0' });
  expect((await run(page)).coins).toBe(7); // +1 footprint, +2 bats
  await expect(page.locator('[data-act=shopBuy]')).toHaveCount(1); // potions only
  const before = (await run(page)).party[1].potions;
  await tap(page, '[data-act=shopBuy][data-id=potion]');
  await tap(page, '[data-act=shopPotionTo][data-i="1"]');
  let r = await run(page);
  expect(r.coins).toBe(4);
  expect(r.party[1].potions).toBe(before + 1);
  await tap(page, '[data-act=shopBuy][data-id=potion]');
  await tap(page, '[data-act=shopPotionTo][data-i="0"]');
  expect((await run(page)).coins).toBe(1);
  await expect(page.locator('.shop-item button')).toHaveText('Need 2 more');
  const log = await autoplay(page);
  expect(log.scenes[log.scenes.length - 1]).toMatch(/c2-7/);
});

test('adventure 2 coin total stays small', async ({ page }) => {
  await setup(page);
  await newGame(page, { adv: 'dragon-jewels', heroes: [{ cls: 'wizard' }] });
  await autoplay(page, { stopAt: 'd1-shop' });
  await tap(page, '[data-act=next]'); // buy nothing
  await autoplay(page, { stopAt: 'd2-3m', choices: { 'd1-3': 0 } });
  expect((await run(page)).coins).toBe(5 + 4); // start 5, row +1, crabs +2, wall +1
});
