// Screen fit (update-spec §10.10): Kurt's phones, iPhone 12 mini (375×812) and iPhone 13 Pro (390×844), no sideways overflow, tiles ≥ 72 px.
import { test, expect } from '@playwright/test';
import { setup, newGame, autoplay } from './helpers.js';

for (const [w, h] of [[375, 812], [390, 844]]) {
  test(`kid screens fit at ${w}×${h}`, async ({ page }) => {
    test.setTimeout(240_000);
    await setup(page, { hero: 6, monster: 6 });
    await page.setViewportSize({ width: w, height: h });
    await newGame(page, { adv: 'golden-turtle', heroes: [{ cls: 'healer', name: 'Isabella' }, { cls: 'wizard', name: 'Mum' }] });
    const bad = [];
    const seen = new Set();
    await autoplay(page, {
      onStep: async (p, s) => {
        const key = `${s.type}-${(s.sub && s.sub.stage) || ''}-${(s.fight && s.fight.phase) || ''}`;
        if (seen.has(key)) return;
        seen.add(key);
        await p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.classList && a.effect.target.classList.contains('shake')).map((a) => a.finished.catch(() => {}))));
        const r = await p.evaluate(() => ({
          wide: document.documentElement.scrollWidth > innerWidth + 1 || [...document.querySelectorAll('.play-wrap *, .kid-screen *')].some((e) => { const b = e.getBoundingClientRect(); return b.width && b.right > innerWidth + 1 && !e.closest('.sparkle-fx, #toast'); }),
          small: [...document.querySelectorAll('.tile, .kid-opt, .pick, .act-btn')].filter((e) => e.offsetParent && !e.disabled)
            .map((e) => e.getBoundingClientRect()).filter((b) => b.width < 72 || b.height < 72).length,
        }));
        const chip = await p.evaluate(() => [...document.querySelectorAll('.party .chip')].flatMap((c) => {
          const cb = c.getBoundingClientRect();
          const out = [...c.querySelectorAll('.box, img')].filter((e) => { const b = e.getBoundingClientRect(); return b.right > cb.right + 0.5 || b.bottom > cb.bottom + 0.5; }).length ? ['heart/photo outside its box'] : [];
          const n = c.querySelector('.chip-name');
          if (n && n.scrollWidth > n.clientWidth + 1) out.push(`name cut off: ${n.textContent}`);
          return out;
        }));
        for (const c of chip) bad.push(`${key}: ${c}`);
        if (chip.length) await p.screenshot({ path: `test-results/fit-${w}-chipbad.png`, clip: { x: 0, y: 0, width: w, height: 140 } });
        if (r.wide) bad.push(`${key}: wider than the screen`);
        if (r.small) bad.push(`${key}: ${r.small} tap targets under 72 px`);
        if (s.fight && s.fight.phase === 'heroAction') await p.screenshot({ path: `test-results/fit-${w}-fight.png` });
      },
    });
    expect(bad).toEqual([]);
  });
}
