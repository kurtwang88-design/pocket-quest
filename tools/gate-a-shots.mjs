// Renders the Gate A sample kid screens inside the real app at 390×844 (update-spec §7.6 step 3).
// Needs the dev server: npm run serve. Output: art-review/shots/*.png
import { webkit, devices } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BASE = process.env.PQ_BASE || 'http://localhost:8123/pocket-quest/';
const OUT = fileURLToPath(new URL('../art-review/shots/', import.meta.url));
await mkdir(OUT, { recursive: true });

const browser = await webkit.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
await ctx.addInitScript(() => {
  window.__pqFast = true;
  window.__pqDice = { hero: 4, monster: 2 };
  window.__pqForceDice = (k) => window.__pqDice[k];
});
const page = await ctx.newPage();
const shot = async (name) => { await page.waitForTimeout(500); await page.screenshot({ path: OUT + name + '.png' }); console.log('shot', name); };
const tap = async (sel) => { const el = page.locator(sel).first(); await el.evaluate((n) => n.scrollIntoView({ block: 'center' })); await el.click({ force: true }); };

async function newGame(adv, heroes) {
  await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  await page.goto(BASE);
  await tap('[data-act=newGame]');
  await tap(`[data-act=pickAdv][data-id="${adv}"]`);
  await tap(`[data-act=pickSize][data-n="${heroes.length}"]`);
  for (const h of heroes) {
    await tap(`[data-act=pickClass][data-c=${h.cls}]`);
    await page.fill('#heroName', h.name);
    await tap('[data-act=heroDone]');
  }
  await page.locator('.scene, .kid-screen').first().waitFor();
}

// --- A3: story screen + lake fact card ---
await newGame('golden-turtle', [{ cls: 'knight', name: 'Mia' }, { cls: 'wizard', name: 'Leo' }]);
await page.evaluate(() => { const r = window.__pq.S.run; r.party[0].weapon = 'dagger'; r.party[0].armor = 'vest'; r.party[1].weapon = 'dagger'; window.__pq.commit(); });
await page.evaluate(() => window.scrollTo(0, 0));
await shot('a3-story');
await tap('[data-act=openFact]');
await page.waitForTimeout(600);
await shot('a3-fact-lake');
await tap('[data-act=factWow]');

// --- A3: Fog Knight fight ---
await tap('[data-act=next]');
await tap('[data-act=fightBegin]');
await page.evaluate(() => window.scrollTo(0, 0));
await shot('a3-fight-turn');
await tap('[data-act=fightAction][data-id="atk:sword"]');
await tap('[data-act=target][data-id=m0]');
await page.evaluate(() => window.scrollTo(0, 0));
await shot('a3-fight-need');
await tap('[data-act=roll]');
await page.waitForTimeout(400);
await page.evaluate(() => window.scrollTo(0, 0));
await shot('a3-fight-hit');

// --- A4: gingerbread windows match puzzle ---
await newGame('christmas-eve', [{ cls: 'knight', name: 'Mia' }]);
await tap('[data-act=next]');
await tap('[data-act=puzzleStart]');
await shot('a4-puzzle');
await tap('[data-act=pzPiece][data-id=lolly]');
await tap('[data-act=pzSlot][data-id=circle]');
await tap('[data-act=pzPiece][data-id=choc]');
await shot('a4-puzzle-progress');

await browser.close();
