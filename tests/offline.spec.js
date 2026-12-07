// Offline test (PRD §12 #2 and #8) and screenshots of every scene type (§12 test plan).
import { test, expect } from '@playwright/test';
import { setup, newGame, autoplay } from './helpers.js';

test('works offline after first load, with no outside requests', async ({ page, context, baseURL }) => {
  const outside = [];
  const origin = new URL(baseURL).origin;
  page.on('request', (r) => { if (!r.url().startsWith(origin)) outside.push(r.url()); });
  await setup(page);
  await page.goto('./');
  await expect(page.getByTestId('offline-badge')).toHaveText(/Ready offline/, { timeout: 30_000 });

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('h1')).toHaveText('Pocket Quest');
  await newGame(page, { adv: 'dragon-jewels', heroes: [{ cls: 'knight' }, { cls: 'wizard' }] });
  const log = await autoplay(page, { stopAt: 'd2-1' }); // all of chapter 1, offline
  expect(log.scenes).toContain('d1-7');
  // every image on the screen loaded from the cache
  await autoplay(page, { stopAt: 'd2-2' });
  const broken = await page.evaluate(() => [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src));
  expect(broken).toEqual([]);
  expect(outside).toEqual([]);
});

test('screenshots of every scene type fit at 390×844', async ({ page }) => {
  test.setTimeout(180_000);
  await setup(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const seen = new Set();
  const overflow = [];
  async function snap(name) {
    if (seen.has(name)) return;
    seen.add(name);
    await page.waitForTimeout(150);
    const o = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    if (o) overflow.push(name);
    await page.screenshot({ path: `test-results/screens/${name}.png`, fullPage: true });
  }
  await page.goto('./');
  await snap('home');
  for (const [adv, heroes] of [['tutu-moon-lantern', [{ cls: 'healer', name: 'Isabella-Rose' }, { cls: 'knight', name: 'Mum' }]], ['dragon-jewels', [{ cls: 'archer' }, { cls: 'wizard' }]]]) {
    await newGame(page, { adv, heroes });
    await autoplay(page, {
      bonus: true,
      wrongFirst: true,
      onStep: async (p, s) => {
        const tag = `${adv.slice(0, 4)}-${s.type}-${s.fight ? s.fight.phase : (s.sub && s.sub.stage) || 'start'}`;
        await snap(tag);
      },
    });
  }
  await page.click('[data-act=openDice]', { force: true }); await snap('dice-sheet');
  await page.click('[data-act=closeModal]', { force: true });
  await page.click('[data-act=stickers]', { force: true }); await snap('sticker-book');
  await page.click('[data-act=home]', { force: true });
  await page.click('[data-act=settings]', { force: true }); await snap('settings');
  expect(overflow).toEqual([]);
});
