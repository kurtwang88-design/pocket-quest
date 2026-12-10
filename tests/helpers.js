// Test helpers: an automatic player that drives the real UI.
import { expect } from '@playwright/test';

// dice: { hero, monster } fixed values, or a function name installed on window.
// PQ_JSCLICK=1: click through the DOM instead of real mouse input (for machines where headless
// WebKit gets no mouse events, e.g. while the Mac's display is asleep). Game logic is the same.
const JS_CLICK = !!process.env.PQ_JSCLICK;
function patchClicks(page) {
  if (!JS_CLICK || page.__pqPatched) return;
  page.__pqPatched = true;
  page.click = async (sel) => { const l = page.locator(sel).first(); await l.waitFor({ state: 'attached' }); await l.evaluate((n) => n.click()); };
}

export async function setup(page, { hero = 6, monster = 1, fresh = true } = {}) {
  patchClicks(page);
  await page.addInitScript(({ hero, monster, fresh }) => {
    window.__pqFast = true;
    window.__pqDice = { hero, monster };
    window.__pqForceDice = (kind) => window.__pqDice[kind];
    if (fresh && !sessionStorage.getItem('pq-test-started')) {
      localStorage.clear();
      sessionStorage.setItem('pq-test-started', '1');
    }
  }, { hero, monster, fresh });
}

export async function setDice(page, hero, monster) {
  await page.evaluate(([h, m]) => { window.__pqDice = { hero: h, monster: m }; }, [hero, monster]);
}

export async function newGame(page, { adv, heroes, diceMode = 'app' }) {
  await page.goto('./');
  if (diceMode !== 'app') {
    await page.click('[data-act=settings]');
    await page.click(`[data-act=setting][data-k=diceMode][data-v=${diceMode}]`);
    await page.click('[data-act=home]');
  }
  await page.click('[data-act=newGame]');
  await page.click(`[data-act=pickAdv][data-id="${adv}"]`);
  await page.click(`[data-act=pickSize][data-n="${heroes.length}"]`);
  for (const h of heroes) {
    await page.click(`[data-act=pickClass][data-c=${h.cls}]`);
    if (h.look) await page.click(`[data-act=pickLook][data-l="${h.look}"]`);
    if (h.name) await page.fill('#heroName', h.name);
    await page.click('[data-act=heroDone]');
  }
  await expect(page.locator('.scene, .kid-screen').first()).toBeVisible();
}

const state = (page) => page.evaluate(() => {
  const S = window.__pq.S;
  const r = S.run;
  if (!r) return { done: true, screen: S.screen };
  const sc = window.__pq.ctx.adv.scenes[r.sceneId];
  return { screen: S.screen, id: r.sceneId, type: sc.type, sub: r.sub, fight: r.fight && { phase: r.fight.phase, tone: r.fight.note && r.fight.note.tone }, sc };
});

// Scrolls the element to the middle of the screen (clear of the sticky footer), then taps it.
export async function tap(page, sel) {
  const el = typeof sel === 'string' ? page.locator(sel).first() : sel;
  await el.evaluate((n) => n.scrollIntoView({ block: 'center' }));
  if (JS_CLICK) await el.evaluate((n) => n.click());
  else await el.click({ force: true });
}
const click = tap;

// Plays until the adventure ends (or `until` returns true). Records what happened.
// plan: { choices: {sceneId: optionIndex}, bonus: bool, wrongFirst: bool, stopAt: sceneId }
export async function autoplay(page, plan = {}) {
  const log = { scenes: [], rescues: 0, tests: [], notes: 0, phases: new Set() };
  for (let step = 0; step < 900; step++) {
    const s = await state(page);
    if (s.done) return log;
    if (plan.stopAt && s.id === plan.stopAt && (!plan.stopPhase || (s.fight && s.fight.phase === plan.stopPhase))) return log;
    if (s.screen === 'home') { await click(page, '[data-act=continue]'); continue; }
    if (log.scenes[log.scenes.length - 1] !== s.id) log.scenes.push(s.id);
    if (plan.onStep) await plan.onStep(page, s, log);
    const sub = s.sub || {};
    switch (s.type) {
      case 'story':
      case 'levelUp':
      case 'chapterEnd':
        await click(page, '[data-act=next]');
        break;
      case 'talk':
        await click(page, '[data-act=talkLine], [data-act=next]');
        break;
      case 'choice': {
        const i = (plan.choices && plan.choices[s.id]) ?? 0;
        await click(page, `[data-act=choose][data-i="${i}"]`);
        break;
      }
      case 'test':
        if (!sub.stage || sub.stage === 'intro') await click(page, '[data-act=testStart]');
        else if (sub.stage === 'roll') {
          if (await page.locator('[data-act=testStat]').count()) await click(page, '[data-act=testStat]');
          else await roll(page);
        } else {
          log.tests.push({ id: s.id, results: sub.results.map((r) => r.success) });
          if (sub.potionPick) await click(page, '[data-act=givePotion]');
          else await click(page, '[data-act=testNext]');
        }
        break;
      case 'puzzle':
        if (!sub.stage || sub.stage === 'intro') {
          if (s.sc.skippable && !plan.bonus) await click(page, '[data-act=next]');
          else await click(page, '[data-act=puzzleStart]');
        } else if (sub.stage === 'kid') await solvePuzzle(page, s.sc.puzzle, sub, plan);
        else if (sub.potionPick) await click(page, '[data-act=givePotion]');
        else if (plan.bonus && s.sc.bonus && !sub.bonusOffered) await click(page, '[data-act=bonus]');
        else await click(page, '[data-act=next]');
        break;
      case 'magicWord':
        if (!sub.stage || sub.stage === 'intro') await click(page, '[data-act=magicStart]');
        else if (sub.stage === 'kid') await click(page, '[data-act=magicRead]');
        else await click(page, '[data-act=next]');
        break;
      case 'fight': {
        const ph = s.fight.phase;
        log.phases.add(ph);
        if (ph === 'intro') await click(page, '[data-act=fightBegin]');
        else if (ph === 'heroAction') {
          const pref = plan.action ? `[data-act=fightAction][data-id="${plan.action}"]:not([disabled])` : null;
          if (pref && await page.locator(pref).count()) await click(page, pref);
          else await click(page, '[data-act=fightAction]:not([disabled])');
        } else if (ph === 'pickTarget') await click(page, '[data-act=target]:not([disabled])');
        else if (ph === 'heroRoll' || ph === 'monsterRoll') await roll(page);
        else if (ph === 'shieldAsk') await click(page, '[data-act=shield][data-yes="1"]');
        else if (ph === 'shellAsk') { log.shell = (log.shell || 0) + 1; await click(page, '[data-act=shell][data-yes="1"]'); }
        else if (ph === 'note') {
          log.notes++;
          await click(page, '[data-act=fightNext]');
          const after = await state(page);
          if (after.fight && after.fight.tone === 'rescue' && after.fight.phase === 'note') { log.rescues++; if (plan.onRescue) await plan.onRescue(page); }
        } else if (ph === 'victory') await click(page, '[data-act=fightWin]');
        break;
      }
      case 'shop': {
        if (sub.potionPick) { await click(page, '[data-act=shopPotionTo]'); break; }
        log.shopped = log.shopped || {};
        if (!log.shopped[s.id]) {
          log.shopped[s.id] = true;
          const gear = s.sc.stock.includes('dagger');
          const n = await page.evaluate(() => window.__pq.S.run.party.length);
          const buys = gear ? (plan.gear || ['dagger', 'vest']) : (plan.potions === 0 ? [] : ['potion']);
          for (let i = 0; i < (gear ? n : 1); i++) {
            if (gear && n > 1) await click(page, `[data-act=shopHero][data-i="${i}"]`);
            for (const id of buys) {
              const b = page.locator(`[data-act=shopBuy][data-id="${id}"]`);
              if (await b.count()) {
                await tap(page, b.first());
                if (await page.locator('[data-act=shopPotionTo]').count()) await click(page, '[data-act=shopPotionTo]');
              }
            }
          }
          break;
        }
        await click(page, '[data-act=next]');
        break;
      }
      case 'itemMoment':
        log.items = log.items || {};
        if (!sub.stage && await page.locator('[data-act=itemUse]').count()) { log.items[s.id] = 'use'; await click(page, '[data-act=itemUse]'); }
        else if (sub.potionPick) await click(page, '[data-act=givePotion]');
        else { if (!log.items[s.id]) log.items[s.id] = 'without'; await click(page, '[data-act=itemNext]'); }
        break;
      case 'ending':
        if (sub.stage === 'celebrate') await click(page, '[data-act=finish]');
        else await click(page, '[data-act=endingDone]');
        break;
      default:
        throw new Error('Unknown scene type ' + s.type);
    }
  }
  throw new Error('autoplay did not finish');
}

async function roll(page) {
  if (await page.locator('[data-act=pad]').count()) {
    const v = await page.evaluate(() => window.__pqDice.hero);
    await click(page, `[data-act=pad][data-v="${v}"]`);
  } else {
    await click(page, '[data-act=roll]');
  }
  await page.waitForFunction(() => !window.__pq.ui.busy);
}

async function solvePuzzle(page, z, sub, plan) {
  if (z.kind === 'pickOne' || z.kind === 'pattern') {
    const correct = z.options.findIndex((o) => o.correct);
    const wrongs = z.options.map((o, i) => i).filter((i) => i !== correct);
    if (plan.wrongFirst && (sub.wrong || 0) < 2) {
      await click(page, `[data-act=pzPick][data-i="${wrongs[(sub.wrong || 0) % wrongs.length]}"]`);
      if ((sub.wrong || 0) + 1 >= 2) await expect(page.locator('.pick.wiggle')).toHaveCount(1);
      return;
    }
    await click(page, `[data-act=pzPick][data-i="${correct}"]`);
  } else if (z.kind === 'match') {
    for (const p of z.pieces) {
      if (sub.placed && sub.placed[p.id]) continue;
      await click(page, `[data-act=pzPiece][data-id="${p.id}"]`);
      if (plan.wrongFirst) {
        const wrongSlot = z.slots.find((x) => x.id !== p.slot && !Object.values(sub.placed || {}).includes(x.id));
        if (wrongSlot) await click(page, `[data-act=pzSlot][data-id="${wrongSlot.id}"]`);
      }
      await click(page, `[data-act=pzSlot][data-id="${p.slot}"]`);
      return;
    }
  } else if (z.kind === 'count') {
    if (plan.wrongFirst && (sub.wrong || 0) < 2) { await click(page, `[data-act=pzCount][data-v="${z.n + 1}"]`); return; }
    await click(page, `[data-act=pzCount][data-v="${z.n}"]`);
  }
}
