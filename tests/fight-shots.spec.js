// Fight A review screenshots (Gate B follow-up). Runs only with PQ_GATEC=1.
import { test } from '@playwright/test';
import { setup, newGame, autoplay, setDice } from './helpers.js';
const out = 'art-review/shots/fa-';
async function shot(page, name) {
  await page.addStyleTag({ content: '#toast,.sparkle-fx{display:none!important} *{animation-duration:0s!important;animation-delay:0s!important}' });
  await page.evaluate(() => Promise.race([Promise.all([...document.images].filter((i) => i.getBoundingClientRect().top < innerHeight).map((i) => i.complete ? 0 : new Promise((r) => i.addEventListener('load', r) || i.addEventListener('error', r)))), new Promise((r) => setTimeout(r, 3000))]));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}${name}.png` });
}
test.skip(!process.env.PQ_GATEC, 'review screenshots only');
for (const [w, h] of [[390, 844], [375, 812]]) test(`fight A ${w}`, async ({ page }) => {
  test.setTimeout(200_000);
  await setup(page, { hero: 6, monster: 1 });
  await page.setViewportSize({ width: w, height: h });
  await newGame(page, { adv: 'golden-turtle', heroes: [{ cls: 'knight' }, { cls: 'healer' }] });
  await autoplay(page, { stopAt: 'c5-4', stopPhase: 'heroAction' });
  await shot(page, `${w}-1-tiles`);
  await page.click('[data-act=fightAction][data-id^="atk:"]');
  if (await page.evaluate(() => window.__pq.S.run.fight.phase === 'pickTarget')) { await shot(page, `${w}-2-pick`); await page.click('[data-act=target]'); }
  await shot(page, `${w}-3-roll`);
  await page.click('[data-act=roll]');
  await page.waitForFunction(() => window.__pq.S.run.fight.phase === 'note');
  await shot(page, `${w}-4-hit`);
  await setDice(page, 1, 6);
  await page.click('[data-act=fightNext]');
  for (let i = 0; i < 30; i++) {
    const ph = await page.evaluate(() => window.__pq.S.run.fight && window.__pq.S.run.fight.phase);
    
    const n = await page.evaluate(() => window.__pq.S.run.fight && window.__pq.S.run.fight.note && window.__pq.S.run.fight.note.title);
    if (ph === 'note' && n === 'So close!') { await shot(page, `${w}-5-miss`); break; }
    if (ph === 'monsterRoll') await shot(page, `${w}-6-monster`);
    if (ph === 'shellAsk') await shot(page, `${w}-7-shell`);
    const sel = { note: '[data-act=fightNext]', heroAction: '[data-act=fightAction][data-id^="atk:"]', pickTarget: '[data-act=target]', heroRoll: '.dice-sheet [data-act=roll]', monsterRoll: '.dice-sheet [data-act=roll]', shellAsk: '[data-act=shell][data-yes="1"]', shieldAsk: '[data-act=shield][data-yes="0"]' }[ph];
    if (!sel) break;
    await page.click(sel);
    await page.waitForFunction(() => !window.__pq.ui.busy);
    await page.waitForTimeout(150);
  }
});
