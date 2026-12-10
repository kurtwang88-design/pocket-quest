// Gate C screenshots (update-spec §7.6): one real in-app shot of each kid-facing screen kind per adventure.
// Only runs with PQ_GATEC=1. Output: art-review/shots/gc-<adv>-NN-<scene>.png, then tools/contact-sheet.mjs.
import { test } from '@playwright/test';
import { setup, newGame, autoplay } from './helpers.js';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../art-review/shots/', import.meta.url));
test.skip(!process.env.PQ_GATEC, 'Gate C only');

for (const adv of ['golden-turtle', 'christmas-eve']) {
  test(`gate C shots · ${adv}`, async ({ page }) => {
    test.setTimeout(300_000);
    await setup(page, { hero: 6, monster: 6 });
    await newGame(page, { adv, heroes: [{ cls: 'knight' }, { cls: 'healer', look: 2 }] });
    const seen = new Set();
    let n = 0;
    const shot = async (s, key) => {
      if (seen.has(key) || n >= 18) return;
      seen.add(key);
      await page.addStyleTag({ content: '#toast, .sparkle-fx { display: none !important; }' });
      await page.waitForTimeout(700);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: `${out}gc-${adv}-${String(++n).padStart(2, '0')}-${s.id}.png` });
    };
    await autoplay(page, {
      gear: ['dagger'],
      onStep: async (p, s) => {
        const sub = s.sub || {};
        if (s.type === 'story' && s.sc.fact) {
          await shot(s, 'story');
          if (!seen.has('fact')) { await p.click('[data-act=openFact]'); await shot(s, 'fact'); await p.click('[data-act=factWow]'); }
        }
        if (s.type === 'talk') await shot(s, 'talk');
        if (s.type === 'choice') await shot(s, 'choice');
        if (s.type === 'shop') await shot(s, 'shop');
        if (s.type === 'puzzle' && sub.stage === 'kid') await shot(s, 'puzzle-' + s.sc.puzzle.kind);
        if (s.type === 'magicWord' && sub.stage === 'kid') await shot(s, 'magic');
        if (s.type === 'test' && sub.stage === 'roll') await shot(s, 'test');
        if (s.type === 'levelUp') await shot(s, 'levelUp');
        if (s.type === 'chapterEnd') await shot(s, 'chapterEnd');
        if (s.fight) {
          const f = s.fight.phase;
          const boss = Object.values(s.sc.roster).flat().some((m) => /mist|grumpkin|knight/i.test(m));
          if (f === 'heroAction') await shot(s, boss ? 'fight-champ' : 'fight');
          if (f === 'heroRoll' && boss) await shot(s, 'need');
          if (f === 'note' && s.fight.tone === 'tutu') await shot(s, 'ally-note');
          if (f === 'shellAsk') await shot(s, 'shell');
        }
      },
    });
  });
}
