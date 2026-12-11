// Team bag and item moments (update-spec §1.9, §10 item 6b): in every adventure, pack each item once.
// The packed item's moment takes `use` exactly once and greys out the bag chip; the other two take `without`.
import { test, expect } from '@playwright/test';
import { setup, newGame, autoplay } from './helpers.js';

const ADVS = { 'tutu-moon-lantern': 'c1-3', 'dragon-jewels': 'd1-2', 'golden-turtle': 'c1-4', 'christmas-eve': 'c1-4' };
const ITEMS = ['rope', 'snack', 'lantern'];
const S = (page) => page.evaluate(() => window.__pq.S);

for (const [adv, pack] of Object.entries(ADVS)) {
  for (const [i, item] of ITEMS.entries()) {
    test(`${adv} · packs the ${item}`, async ({ page }) => {
      await setup(page);
      await newGame(page, { adv, heroes: [{ cls: 'knight' }, { cls: 'healer' }] });
      const a = await page.evaluate(() => window.__pq.ctx.adv);
      const moments = Object.entries(a.scenes).filter(([, s]) => s.type === 'itemMoment');
      // A1's lantern moment is the ending option; pick it when we packed the lantern.
      const choices = { [pack]: i };
      if (adv === 'tutu-moon-lantern') choices['c2-6'] = item === 'lantern' ? 2 : 0;
      let chipChecked = false;
      let weakened = 0;
      const log = await autoplay(page, {
        choices,
        onStep: async (p, s) => {
          if (s.type === 'itemMoment' && s.sub && s.sub.stage === 'used' && !chipChecked) {
            chipChecked = true;
            await expect(p.locator('[data-testid=bag-chip].used')).toHaveCount(1);
          }
          if (s.type === 'fight' && s.fight.phase === 'intro' && await p.locator('[data-testid=weakened]').count()) weakened++;
          // A moment for an item the team didn't pack must not show a GM line or name any item.
          if (s.type === 'itemMoment' && s.sc.item !== item) {
            const text = (await p.locator('main').innerText()).replace(/Moon Lantern/g, '');
            expect(text, s.id).not.toMatch(/GM read|\b(rope|snack|lantern)s?\b/i);
          }
        },
      });
      // Moments with nothing to say without their item are skipped entirely.
      for (const [id, sc] of moments) expect(log.items[id], `${id} (${sc.item})`).toBe(sc.item === item ? 'use' : ((sc.without.text || []).length || sc.without.says ? 'without' : undefined));
      if (adv === 'tutu-moon-lantern' && item === 'lantern') expect(log.scenes).toContain('c2-7c');
      else expect(log.scenes).not.toContain('c2-7c');
      if (moments.some(([, sc]) => sc.item === item)) expect(chipChecked).toBe(true);
      const weakens = moments.filter(([, sc]) => sc.item === item && (sc.use.effects || []).some((e) => e.weakenNextFight)).length;
      expect(weakened).toBe(weakens);
      expect((await S(page)).run).toBeNull();
    });
  }
}

test('A1 · the lantern ending option shows only while the lantern is packed and unused', async ({ page }) => {
  await setup(page);
  await newGame(page, { adv: 'tutu-moon-lantern', heroes: [{ cls: 'archer' }] });
  await autoplay(page, { choices: { 'c1-3': 0 }, stopAt: 'c2-6' }); // rope
  await expect(page.locator('[data-act=choose]')).toHaveCount(2);
});

test('team bag chip, hero card and no item dice on tests', async ({ page }) => {
  await setup(page);
  await newGame(page, { adv: 'christmas-eve', heroes: [{ cls: 'archer' }] });
  await autoplay(page, { choices: { 'c1-4': 0 }, stopAt: 'c1-shop' });
  await expect(page.locator('[data-testid=bag-chip]')).toBeVisible();
  await expect(page.locator('[data-testid=bag-chip].used')).toHaveCount(0);
  await page.click('[data-act=heroCard]');
  await expect(page.locator('.card-modal')).toContainText('Team bag: rope');
  await page.click('[data-act=closeModal]');
  await autoplay(page, { stopAt: 'c2-4' });
  await page.click('[data-act=testStart]');
  await page.click('[data-act=testStat][data-s=ranged]');
  await expect(page.locator('.pool-parts')).not.toContainText('Rope');
});

test('a pq-v4.1 save (hero items) migrates and plays on to the end', async ({ page }) => {
  const fixture = (await import('node:fs')).readFileSync(new URL('../unit/fixtures/pq-v4.1-save.json', import.meta.url), 'utf8');
  await setup(page);
  await page.goto('./');
  await page.evaluate((f) => { localStorage.setItem('pocketQuest.v1', f); }, fixture);
  await page.reload();
  const s = await S(page);
  expect(s.schema).toBe(5);
  expect(s.run.teamItem).toBe('lantern');
  expect(s.run.party.some((h) => 'item' in h)).toBe(false);
  const log = await autoplay(page);
  expect(log.scenes).toContain('c2-S'); // later item moments play (without: lantern's moment is behind us)
  expect((await S(page)).completed).toContain('golden-turtle');
});

test('Credits page lists every photo-based picture and opens offline', async ({ page, context }) => {
  const credits = JSON.parse((await import('node:fs')).readFileSync(new URL('../data/credits.json', import.meta.url), 'utf8'));
  expect(credits.images.length).toBeGreaterThan(0);
  await setup(page);
  await page.goto('./');
  await expect(page.getByTestId('offline-badge')).toHaveText(/Ready offline/, { timeout: 30_000 });
  await context.setOffline(true);
  await page.reload();
  await page.click('[data-act=settings]');
  await page.click('[data-act=credits]');
  await expect(page.locator('.credit')).toHaveCount(credits.images.length);
  await expect(page.getByTestId('credits')).toContainText('Built with Claude');
});

test('item moment kid screen fits both phones', async ({ page }) => {
  for (const [w, h] of [[375, 812], [390, 844]]) {
    await setup(page);
    await page.setViewportSize({ width: w, height: h });
    await newGame(page, { adv: 'golden-turtle', heroes: [{ cls: 'knight' }, { cls: 'healer' }] });
    await autoplay(page, { choices: { 'c1-4': 2 }, stopAt: 'c1-L' });
    await expect(page.getByTestId('item-kid')).toBeVisible();
    const btn = await page.locator('[data-act=itemUse]').boundingBox();
    expect(btn.height).toBeGreaterThanOrEqual(72);
    expect(btn.y + btn.height).toBeLessThanOrEqual(h);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `test-results/screens/item-moment-${w}.png` });
    await page.evaluate(() => { localStorage.clear(); });
  }
});
