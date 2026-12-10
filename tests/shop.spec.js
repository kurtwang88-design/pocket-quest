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

test('gear adds to the biggest number rolled, never extra dice', async ({ page }) => {
  await setup(page, { hero: 3, monster: 4 });
  await newGame(page, { adv: 'dragon-jewels', heroes: [{ cls: 'knight' }, { cls: 'healer' }] });
  await autoplay(page, { stopAt: 'd1-shop' });
  await tap(page, '[data-act=shopBuy][data-id=club]'); // Knight: attack +2, defend -1
  await tap(page, '[data-act=shopHero][data-i="1"]');
  await tap(page, '[data-act=shopBuy][data-id=vest]'); // Healer: defend +1
  await tap(page, '[data-act=next]');
  await autoplay(page, { stopAt: 'd1-6', stopPhase: 'heroAction' });

  // Knight attacks: still 2 dice; biggest 3 + 2 = 5 beats the crab's 4 → HIT (without the club it would miss)
  await tap(page, '[data-act=fightAction][data-id="atk:sword"]');
  await tap(page, page.locator('[data-act=target]').first());
  await expect(page.locator('[data-act=roll]')).toHaveAttribute('data-n', '2');
  await expect(page.locator('.mods')).toContainText('+2 to your biggest number');
  await tap(page, '[data-act=roll]');
  await page.waitForFunction(() => window.__pq.S.run.fight.phase === 'note');
  let n = (await run(page)).fight.note;
  expect(n.tone).toBe('hit');
  expect(n.dice).toMatchObject({ aMod: 2 });
  await expect(page.locator('.tray-total').first()).toHaveText('= 5');

  // Defending, checked straight on the fight engine with dice 4 vs 4:
  // Healer (vest) 4 + 1 = 5 blocks; Knight (club) 4 − 1 = 3 is hit.
  const tones = await page.evaluate(async () => {
    const F = await import('./js/fight.js');
    const out = {};
    for (const who of [0, 1]) {
      const r = structuredClone(window.__pq.S.run);
      r.party.forEach((h) => { h.dmg = 0; });
      const m = r.fight.monsters.find((x) => !x.gone);
      r.fight.used.shield = true; // no Shield Buddy question
      r.fight.phase = 'monsterRoll';
      r.fight.pending = { uid: m.uid, hero: who, pool: 2, name: 'Snip Snap' };
      window.__pqDice = { hero: 4, monster: 4 };
      F.resolveMonsterRoll(r, window.__pq.ctx.adv, [4]);
      out[who] = { tone: r.fight.note.tone, mod: r.fight.note.dice.bMod };
    }
    return out;
  });
  expect(tones).toEqual({ 0: { tone: 'ouch', mod: -1 }, 1: { tone: 'good', mod: 1 } });
});

test('coins are rare and the merchant only sells potions', async ({ page }) => {
  await setup(page);
  await newGame(page, { adv: 'tutu-moon-lantern', heroes: [{ cls: 'archer' }, { cls: 'wizard' }] });
  await autoplay(page, { stopAt: 'c1-shop', choices: { 'c1-3': 1 } }); // snack: no rope coins before c2-0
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
