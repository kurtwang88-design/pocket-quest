// The play screen: party bar, scene engine (PRD §7.5), fight view, kid-mode puzzles.
import { S, ui, ctx, on, commit, rerender, save, awardSticker } from './core.js';
import { esc, md, die, diceRow, boxes, monsterBoxes, poolIcons, toast, sparkle, shake } from './ui.js';
import { CLASSES, ITEMS, STATS, HEALTH_LABELS, TUTU_LABELS, GEAR, heroArt, hasBonus, gearList, heroArmor } from './classes.js';
import { rollPool, highest } from './dice.js';
import * as F from './fight.js';
import { sfx, speak, canSpeak } from './fx.js';

const DIFF = { 4: 'Easy', 5: 'Normal', 6: 'Hard' };
const run = () => S.run;
const adv = () => ctx.adv;
const scene = () => adv().scenes[run().sceneId];

// ---------- navigation ----------

export function goto(id) {
  const r = run();
  const sc = adv().scenes[id];
  if (!sc) { console.error('Missing scene', id); return; }
  r.sceneId = id;
  r.sub = {};
  r.fight = null;
  if (sc.type === 'fight') F.startFight(r, adv(), sc);
  if ((sc.type === 'chapterEnd' || sc.type === 'ending') && sc.sticker) awardSticker(sc.sticker);
  commit();
  window.scrollTo(0, 0);
}

function nextOf(sc) {
  if (sc.next) return sc.next;
  if (sc.options) return sc.options[0].next;
  if (sc.success) return sc.success.next;
  return null;
}

// ---------- effects ----------

function applyEffects(effects = [], heroIdx = 0) {
  const r = run();
  const lines = [];
  for (const e of effects) {
    if (e.flag) r.flags[e.flag] = true;
    if (e.coins) {
      r.coins = (r.coins || 0) + e.coins;
      lines.push(`You found ${e.coins} coin${e.coins === 1 ? '' : 's'}! 🪙`);
      toast(`+${e.coins} 🪙`);
    }
    if (e.sticker) awardSticker(e.sticker);
    if (e.potion === 'roller') {
      const h = r.party[heroIdx];
      h.potions += 1;
      lines.push(`${h.name} gets a potion! 🧪`);
    }
    if (e.potion === 'choose') {
      if (r.party.length === 1) { r.party[0].potions += 1; lines.push(`${r.party[0].name} gets a potion! 🧪`); }
      else r.sub.potionPick = true;
    }
    if (e.loseItem) {
      const h = r.party[heroIdx];
      if (h.item === e.loseItem) { h.item = null; if (e.text) lines.push(e.text); }
    }
  }
  return lines;
}

function potionPicker() {
  if (!run().sub.potionPick) return '';
  return `<div class="potion-pick"><p><b>Who gets the potion? 🧪</b></p><div class="row">${run().party.map((h, i) =>
    `<button class="btn" data-act="givePotion" data-i="${i}">${esc(h.name)}</button>`).join('')}</div></div>`;
}
on('givePotion', (d) => {
  const h = run().party[Number(d.i)];
  h.potions += 1;
  run().sub.potionPick = false;
  toast(`${h.name} gets a potion! 🧪`);
  commit();
});

// ---------- party bar ----------

function partyBar() {
  const r = run();
  const a = adv();
  const heroes = r.party.map((h, i) => `
    <button class="chip" data-act="heroCard" data-i="${i}" aria-label="${esc(h.name)} card">
      <img src="${heroArt(h)}" alt="">
      <span class="chip-body">
        <b class="chip-name">${esc(h.name)}</b>
        ${boxes(h.dmg, HEALTH_LABELS)}
        <span class="chip-items">${h.potions ? `🧪${h.potions}` : ''}${h.item ? ITEMS[h.item].icon : ''}${gearList(h).map((g) => g.icon).join('')}${h.pinch ? '🤏' : ''}${h.aim ? '🎯' : ''}</span>
      </span>
    </button>`).join('');
  const tutu = (a.allies || []).includes('tutu') && r.sceneId !== a.start ? `
    <button class="chip tutu" data-act="tutuCard" aria-label="Tutu card">
      <img src="art/tutu-glow.svg" alt="">
      <span class="chip-body"><b class="chip-name">Tutu</b>${boxes(r.tutu.dmg, TUTU_LABELS)}</span>
    </button>` : '';
  const tracker = a.tracker ? `<div class="tracker" aria-label="Jewel tracker">${a.tracker.map((t) =>
    `<span class="gem ${r.flags[t.id] ? 'on' : ''}" style="--c:${t.color}" title="${esc(t.label)}">${r.flags[t.id] ? t.icon : ''}</span>`).join('')}</div>` : '';
  const gm = r.gmBonus ? `<span class="gm-ready">✨+${r.gmBonus}</span>` : '';
  return `<div class="party">${heroes}${tutu}${tracker}${gm}</div>`;
}

function topbar(title) {
  return `<header class="topbar">
    <button class="icon-btn" data-act="home" aria-label="Home">🏠</button>
    <div class="topbar-title">${esc(title || '')}</div>
    <span class="purse" aria-label="${run().coins || 0} coins" data-testid="purse"><i class="coin"></i> ${run().coins || 0}</span>
    <button class="icon-btn" data-act="openDice" aria-label="Dice roller">🎲</button>
    <button class="icon-btn gm-btn" data-act="openGM" aria-label="GM Magic">✨</button>
  </header>`;
}

// ---------- shared blocks ----------

function art(src, alt = '') {
  return src ? `<div class="art"><img src="${src}" alt="${esc(alt)}"></div>` : '';
}

function readAloud(paras, label = 'Read aloud') {
  if (!paras || !paras.length) return '';
  const list = Array.isArray(paras) ? paras : [paras];
  return `<section class="read"><div class="read-label">📖 ${label}</div>${list.map((p) => `<p>${md(p)}</p>`).join('')}</section>`;
}

function says(list) {
  if (!list || !list.length) return '';
  return list.map((s) => bubble(s.who, s.text)).join('');
}

function bubble(who, text) {
  const sp = (adv().speakers || {})[who] || { name: who, art: '' };
  return `<div class="bubble"><img src="${sp.art}" alt=""><div><b>${esc(sp.name)}</b><p>${md(text)}</p></div></div>`;
}

function gmBlock(sc) {
  const open = S.settings.gmNotesOpen ? 'open' : '';
  const read = sc.gmRead ? `<p class="gm-read"><b>GM read:</b> ${md(sc.gmRead)}</p>` : '';
  const noteText = sc.gmNote ? `<p>${md(sc.gmNote)}</p>` : '';
  return `${read}<details class="gm" ${open}><summary>GM note</summary>${noteText}
    <button class="hold-btn" data-hold="skip"><span class="hold-fill"></span>⏭ Hold to skip this scene</button></details>`;
}

function actionsBar(html) {
  return `<div class="actions">${html}</div>`;
}

function shell(sc, body, footer = '') {
  return `${topbar(sc.title)}${partyBar()}<main class="scene scene-${sc.type}">${body}</main>${footer ? actionsBar(footer) : ''}`;
}

// ---------- roll widget ----------

function rollWidget(n, ctxName, label) {
  const total = n + (run().gmBonus || 0);
  if (S.settings.diceMode === 'real') {
    return `<div class="roll-box real" data-testid="roll-box">
      <div class="roll-label">${label}</div>
      <div class="roll-big">Roll <b>${total}</b> ${total === 1 ? 'die' : 'dice'}!</div>
      <div class="dice-row">${Array.from({ length: total }, () => die(6, { cls: 'blank' })).join('')}</div>
      <div class="pad-label">What's your biggest number?</div>
      <div class="pad">${[1, 2, 3, 4, 5, 6].map((v) => `<button class="pad-btn" data-act="pad" data-ctx="${ctxName}" data-v="${v}">${die(v)}<span>${v}</span></button>`).join('')}</div>
    </div>`;
  }
  return `<div class="roll-box" data-testid="roll-box">
    <div class="roll-label">${label}</div>
    <div class="dice-row">${Array.from({ length: total }, () => die(6, { cls: 'blank' })).join('')}</div>
    <button class="btn big roll-btn" data-act="roll" data-ctx="${ctxName}" data-n="${total}">🎲 Tap to roll ${total} ${total === 1 ? 'die' : 'dice'}!</button>
  </div>`;
}

on('roll', (d, el) => {
  if (ui.busy) return;
  ui.busy = true;
  const n = Number(d.n);
  const box = el.closest('.roll-box');
  sfx.rattle();
  const values = rollPool(n, 'hero');
  const row = box.querySelector('.dice-row');
  box.classList.add('rolling');
  el.disabled = true;
  let ticks = 0;
  const fast = !!globalThis.__pqFast;
  const timer = setInterval(() => {
    ticks++;
    row.innerHTML = values.map(() => die(1 + Math.floor(Math.random() * 6), { cls: 'tumble' })).join('');
    if (ticks >= (fast ? 1 : 7)) {
      clearInterval(timer);
      row.innerHTML = diceRow(values).replace(/^<div class="dice-row ">|<\/div>$/g, '');
      setTimeout(() => { ui.busy = false; resolveRoll(d.ctx, values); }, fast ? 0 : 450);
    }
  }, 80);
});

on('pad', (d) => resolveRoll(d.ctx, [Number(d.v)]));

function resolveRoll(ctxName, values) {
  const r = run();
  r.gmBonus = 0;
  if (ctxName === 'fight-hero') F.resolveHeroRoll(r, adv(), values);
  else if (ctxName === 'fight-monster') F.resolveMonsterRoll(r, adv(), values);
  else if (ctxName === 'test') testRolled(values);
  const n = r.fight && r.fight.note;
  if (n && r.fight.phase === 'note') {
    if (n.tone === 'hit' || n.tone === 'ouch') { sfx.hit(); shake(); } else if (n.tone === 'miss') sfx.miss();
  }
  commit();
}

// ---------- scene views ----------

export function playView() {
  const sc = scene();
  if (!sc) return `<div class="loading">Scene not found.</div>`;
  const v = VIEWS[sc.type];
  return v ? v(sc) : shell(sc, `<p>Unknown scene type ${esc(sc.type)}</p>`);
}

const VIEWS = {
  story(sc) {
    return shell(sc, `${art(sc.art)}${readAloud(sc.readAloud)}${says(sc.says)}${readAloud(sc.readAloud2)}${gmBlock(sc)}`,
      `<button class="btn big primary" data-act="next">Next ▶</button>`);
  },

  talk(sc) {
    const shown = run().sub.line || 0;
    const lines = sc.lines.slice(0, shown).map((t) => bubble(sc.speaker, t)).join('');
    const more = shown < sc.lines.length;
    return shell(sc, `${art(sc.art)}${readAloud(sc.readAloud)}<div class="bubbles">${lines}</div>${gmBlock(sc)}`,
      more ? `<button class="btn big primary" data-act="talkLine">💬 ${shown === 0 ? `${esc(speakerName(sc.speaker))} says…` : 'Next line'} (${shown + 1}/${sc.lines.length})</button>`
        : `<button class="btn big primary" data-act="next">Next ▶</button>`);
  },

  choice(sc) {
    const r = run();
    let prompt = sc.prompt;
    if (sc.who === 'each') {
      const i = r.sub.hero || 0;
      prompt = `${r.party[i].name}, ${sc.prompt}`;
    }
    const opts = sc.options.map((o, i) => `<button class="kid-opt" data-act="choose" data-i="${i}">
      <span class="kid-icon">${o.icon}</span><span>${esc(o.label)}</span></button>`).join('');
    return shell(sc, `${art(sc.art)}${readAloud(sc.readAloud)}${says(sc.says)}${gmBlock(sc)}
      <section class="kid-zone"><h2 class="kid-prompt">${esc(prompt)}</h2><div class="kid-opts n${sc.options.length}">${opts}</div></section>`);
  },

  test(sc) { return testView(sc); },
  puzzle(sc) { return puzzleView(sc); },
  magicWord(sc) { return magicView(sc); },
  fight(sc) { return fightView(sc); },
  shop(sc) { return shopView(sc); },

  chapterEnd(sc) {
    const st = adv().stickers[sc.sticker];
    return `${topbar(sc.title)}<main class="celebrate">
      <div class="confetti">🎉</div>
      ${st ? `<div class="medal" style="--c:${st.color}"><span>${st.emoji}</span></div><div class="medal-name">Sticker: ${esc(st.name)}</div>` : ''}
      <h1>${md(sc.text)}</h1>
      <p class="rest-note">Short rest: everybody feels a little better.</p>
      ${gmBlock(sc)}
    </main>${actionsBar(`<button class="btn big" data-act="stopHere">🌙 Stop here for today</button><button class="btn big primary" data-act="next">Keep playing ▶</button>`)}`;
  },

  ending(sc) {
    const r = run();
    if (r.sub.stage === 'celebrate') {
      const mine = r.stickers.map((id) => adv().stickers[id]).filter(Boolean);
      return `${topbar('The End')}<main class="celebrate">
        <div class="confetti">🏆</div><h1>The End!</h1><p>Stickers from this adventure:</p>
        <div class="sticker-grid">${mine.map((s) => `<div class="sticker"><div class="medal small" style="--c:${s.color}"><span>${s.emoji}</span></div><span>${esc(s.name)}</span></div>`).join('')}</div>
      </main>${actionsBar(`<button class="btn big primary" data-act="finish">🏠 Back to Home</button>`)}`;
    }
    return shell(sc, `${art(sc.art)}${readAloud(sc.readAloud)}${says(sc.says)}${readAloud(sc.closing)}${gmBlock(sc)}`,
      `<button class="btn big primary" data-act="endingDone">🎉 The End</button>`);
  },
};

function speakerName(who) {
  return ((adv().speakers || {})[who] || { name: who }).name;
}

on('next', () => {
  const sc = scene();
  if (sc.type === 'fight') return;
  const n = nextOf(sc);
  if (n) goto(n);
});

on('talkLine', () => { run().sub.line = (run().sub.line || 0) + 1; sfx.tap(); commit(); });

on('choose', (d) => {
  const sc = scene();
  const r = run();
  const o = sc.options[Number(d.i)];
  sfx.tap();
  if (sc.who === 'each') {
    const i = r.sub.hero || 0;
    if (sc.store === 'item') r.party[i].item = o.value;
    if (i + 1 < r.party.length) { r.sub.hero = i + 1; commit(); return; }
    goto(sc.next);
    return;
  }
  goto(o.next);
});

on('stopHere', () => {
  const sc = scene();
  run().sceneId = sc.next;
  run().sub = {};
  S.screen = 'home';
  commit();
});

on('endingDone', () => { run().sub.stage = 'celebrate'; sfx.win(); commit(); });

on('finish', () => {
  if (!S.completed.includes(run().advId)) S.completed.push(run().advId);
  S.run = null;
  S.screen = 'home';
  commit();
});

on('skip', () => {
  const sc = scene();
  if (sc.type === 'fight' && run().fight) { F.winNow(run()); commit(); toast('Skipped: the heroes win!'); return; }
  const n = nextOf(sc);
  if (n) { toast('Scene skipped ⏭'); goto(n); }
});

// ---------- ability tests ----------

function testPool(sc, i) {
  const r = run();
  const h = r.party[i];
  const stat = sc.statChoice ? r.sub.stat && r.sub.stat[i] : sc.stat;
  if (!stat) return null;
  const parts = [{ label: '1 base die', n: 1 }];
  const sv = CLASSES[h.cls].stats[stat];
  if (sv) parts.push({ label: `${STATS[stat].icon} ${STATS[stat].name}`, n: sv });
  (sc.skills || []).forEach((sk) => {
    const b = CLASSES[h.cls].bonuses.find((x) => x.id === sk);
    if (b) parts.push({ label: `⭐ ${b.name}`, n: 1 });
  });
  const items = [];
  Object.entries(sc.items || {}).forEach(([id, it]) => {
    if (h.item === id) { parts.push({ label: `${ITEMS[id].icon} ${it.label || ITEMS[id].name}`, n: 1 }); items.push(id); }
  });
  return { stat, parts, n: parts.reduce((a, p) => a + p.n, 0), items };
}

function testView(sc) {
  const r = run();
  const sub = r.sub;
  const stage = sub.stage || 'intro';
  const statLabel = sc.statChoice ? sc.statChoice.map((s) => `${STATS[s].icon} ${STATS[s].name}`).join(' or ') : `${STATS[sc.stat].icon} ${STATS[sc.stat].name}`;
  const card = `<div class="test-card"><div class="test-title">🎲 ${esc(sc.testName || 'Ability test')}</div>
    <div>Roll <b>${statLabel}</b>. Need <b>${sc.difficulty}</b> or more (${DIFF[sc.difficulty]}).</div>
    ${sc.mode === 'each' ? '<div class="small">Every hero tries.</div>' : r.party.length > 1 ? '<div class="small">Both heroes may try. If either one succeeds, you all succeed!</div>' : ''}</div>`;
  const results = (sub.results || []).map((x) => `<div class="test-result ${x.success ? 'ok' : 'no'}">
      <b>${esc(r.party[x.hero].name)}</b> ${diceRow(x.dice, { cls: 'small' })}<span class="verdict">${x.success ? '✓ Success!' : '✗ Not this time'}</span></div>`).join('');

  if (stage === 'intro') {
    return shell(sc, `${art(sc.art)}${readAloud(sc.readAloud)}${card}${gmBlock(sc)}`,
      `<button class="btn big primary" data-act="testStart">Let's roll! 🎲</button>`);
  }
  if (stage === 'roll') {
    const i = sub.idx;
    const h = r.party[i];
    if (sc.statChoice && !(sub.stat && sub.stat[i])) {
      const btns = sc.statChoice.map((s) => {
        const tmp = { ...sub, stat: { ...(sub.stat || {}), [i]: s } };
        const saveSub = r.sub; r.sub = tmp; const p = testPool(sc, i); r.sub = saveSub;
        return `<button class="kid-opt" data-act="testStat" data-s="${s}"><span class="kid-icon">${STATS[s].icon}</span><span>${(sc.statLabels && sc.statLabels[s]) || STATS[s].name}<br><small>${p.n} dice</small></span></button>`;
      }).join('');
      return shell(sc, `${card}${results}<section class="kid-zone"><h2 class="kid-prompt">${esc(h.name)}, how do you do it?</h2><div class="kid-opts n2">${btns}</div></section>${gmBlock(sc)}`);
    }
    const p = testPool(sc, i);
    const parts = `<div class="pool-parts">${p.parts.map((x) => `<span>${esc(x.label)}${x.n > 1 ? ` ×${x.n}` : ''}</span>`).join('<i>+</i>')}${r.gmBonus ? '<i>+</i><span>✨ GM Magic</span>' : ''}</div>`;
    return shell(sc, `${card}${results}<h2 class="turn-banner">${esc(h.name)}'s turn to try!</h2>${parts}${rollWidget(p.n, 'test', `Need ${sc.difficulty} or more`)}${gmBlock(sc)}`);
  }
  // done
  const out = sub.outcome || [];
  return shell(sc, `${card}${results}<section class="outcome">${out.map((t) => `<p>${md(t)}</p>`).join('')}</section>${potionPicker()}${gmBlock(sc)}`,
    sub.potionPick ? '' : `<button class="btn big primary" data-act="testNext">Next ▶</button>`);
}

on('testStart', () => { Object.assign(run().sub, { stage: 'roll', idx: 0, results: [], stat: {} }); commit(); });
on('testStat', (d) => { run().sub.stat[run().sub.idx] = d.s; commit(); });

function testRolled(values) {
  const sc = scene();
  const r = run();
  const sub = r.sub;
  const i = sub.idx;
  const p = testPool(sc, i);
  const success = highest(values) >= sc.difficulty;
  sub.results.push({ hero: i, dice: values, success, items: p.items });
  const out = [];
  // consume items that say so
  p.items.forEach((id) => {
    const it = sc.items[id];
    if (it.consume && r.party[i].item === id) { r.party[i].item = null; if (it.consumeText) out.push(it.consumeText); }
  });
  sub.consumed = (sub.consumed || []).concat(out);
  if (sc.mode === 'each') {
    if (i + 1 < r.party.length) { sub.idx = i + 1; return; }
    const lines = [];
    sub.results.forEach((x) => {
      const o = x.success ? sc.success : sc.fail;
      lines.push(`**${r.party[x.hero].name}:** ${o.text}`);
      lines.push(...applyEffects(o.effects, x.hero));
    });
    sub.outcome = [...lines, ...sub.consumed];
    sub.next = sc.next || sc.success.next;
    sub.stage = 'done';
    return;
  }
  if (!success && i + 1 < r.party.length) { sub.idx = i + 1; return; }
  const o = success ? sc.success : sc.fail;
  sub.outcome = [o.text, ...sub.consumed, ...applyEffects(o.effects, i)];
  sub.next = o.next || sc.next;
  sub.stage = 'done';
  if (success) sfx.win();
}

on('testNext', () => goto(run().sub.next));

// ---------- puzzles (kid mode) ----------

const SHAPES = {
  circle: '<circle cx="50" cy="50" r="38"/>',
  square: '<rect x="14" y="14" width="72" height="72" rx="10"/>',
  triangle: '<path d="M50 10 L90 86 L10 86 Z" stroke-linejoin="round"/>',
  star: '<path d="M50 6 L62 38 L96 38 L68 58 L79 92 L50 71 L21 92 L32 58 L4 38 L38 38 Z" stroke-linejoin="round"/>',
  diamond: '<path d="M50 6 L92 50 L50 94 L8 50 Z" stroke-linejoin="round"/>',
};
const COLORS = { red: '#ef5350', blue: '#3a8ee6', green: '#4caf50', yellow: '#ffca28', purple: '#9c6ade', orange: '#ff9800', white: '#f4f1ea' };

function shape(s, color, size = 64) {
  return `<svg class="shape" viewBox="0 0 100 100" width="${size}" height="${size}" aria-label="${color} ${s}"><g fill="${COLORS[color] || color}" stroke="#2b2d42" stroke-width="5">${SHAPES[s]}</g></svg>`;
}

function pieceVisual(p, size = 72) {
  if (p.art) return `<img src="${p.art}" alt="" width="${size}" height="${size}">`;
  if (p.shape) return shape(p.shape, p.color || 'white', size);
  return `<span class="emoji" style="font-size:${size * 0.75}px">${p.emoji || '❓'}</span>`;
}

function puzzleView(sc) {
  const r = run();
  const sub = r.sub;
  const stage = sub.stage || 'intro';
  const z = sc.puzzle;
  if (stage === 'intro') {
    const skip = sc.skippable ? `<button class="btn big" data-act="next">Skip ⏭</button>` : '';
    return shell(sc, `${art(sc.art)}${readAloud(sc.readAloud)}${says(sc.says)}${readAloud(sc.readAloud2)}${gmBlock(sc)}`,
      `${skip}<button class="btn big primary" data-act="puzzleStart">${sc.skippable ? '⭐ Try the bonus!' : 'Start puzzle 🧩'}</button>`);
  }
  if (stage === 'solved') {
    const st = sc.sticker && adv().stickers[sc.sticker];
    const bonus = sc.bonus && !sub.bonusOffered ? `<button class="btn big bonus" data-act="bonus">⭐ Bonus puzzle?</button>` : '';
    return shell(sc, `<div class="solved"><div class="confetti">🌟</div>${(sub.outcome || []).map((t) => `<p>${md(t)}</p>`).join('')}
      ${st ? `<div class="medal small" style="--c:${st.color}"><span>${st.emoji}</span></div><div class="medal-name">Sticker: ${esc(st.name)}</div>` : ''}</div>${potionPicker()}${gmBlock(sc)}`,
      sub.potionPick ? '' : `${bonus}<button class="btn big primary" data-act="next">Next ▶</button>`);
  }
  // kid mode
  let body = '';
  const hint = sub.wrong >= 2;
  const react = sub.reaction ? `<div class="reaction">${md(sub.reaction)}</div>` : '';
  if (z.kind === 'pickOne') {
    body = `<div class="pick-grid n${z.options.length}">${z.options.map((o, i) => `<button class="pick ${hint && o.correct ? 'wiggle' : ''} ${(sub.tried || []).includes(i) ? 'tried' : ''}" data-act="pzPick" data-i="${i}">
      ${pieceVisual(o, 96)}<span>${esc(o.label)}</span></button>`).join('')}</div>`;
  } else if (z.kind === 'pattern') {
    body = `<div class="pattern-row">${z.sequence.map((s) => `<span class="pat">${shape(s.shape, s.color, 52)}</span>`).join('')}<span class="pat q">?</span></div>
      <div class="pick-grid n${z.options.length}">${z.options.map((o, i) => `<button class="pick ${hint && o.correct ? 'wiggle' : ''}" data-act="pzPick" data-i="${i}">${shape(o.shape, o.color, 80)}<span>${esc(o.label || '')}</span></button>`).join('')}</div>`;
  } else if (z.kind === 'match') {
    const placed = sub.placed || {};
    const sel = sub.sel;
    const slots = z.slots.map((s) => {
      const p = Object.keys(placed).find((pid) => placed[pid] === s.id);
      const piece = p && z.pieces.find((x) => x.id === p);
      const showHint = hint && sel && z.pieces.find((x) => x.id === sel).slot === s.id;
      return `<button class="slot ${piece ? 'filled' : ''} ${showHint ? 'wiggle' : ''}" data-act="pzSlot" data-id="${s.id}">${piece ? pieceVisual(piece, 70) : pieceVisual({ ...s, color: s.color || 'white' }, 70)}<span>${esc(s.label)}</span></button>`;
    }).join('');
    const pieces = z.pieces.filter((p) => !placed[p.id]).map((p) => `<button class="piece ${sel === p.id ? 'sel' : ''}" data-act="pzPiece" data-id="${p.id}">${pieceVisual(p, 70)}<span>${esc(p.label)}</span></button>`).join('');
    body = `<div class="slots">${slots}</div><p class="kid-help">${sel ? 'Now tap the matching hole!' : 'Tap a piece!'}</p><div class="pieces">${pieces}</div>`;
  } else if (z.kind === 'count') {
    body = `<div class="count-objs">${Array.from({ length: z.n }, () => `<span>${z.emoji}</span>`).join('')}</div>
      <div class="pad ten">${Array.from({ length: z.max || 10 }, (_, i) => `<button class="pad-btn ${hint && i + 1 === z.n ? 'wiggle' : ''}" data-act="pzCount" data-v="${i + 1}">${i + 1}</button>`).join('')}</div>`;
  }
  return `<div class="kid-screen" data-testid="kid-screen">
    <header class="kid-top"><button class="icon-btn" data-act="puzzleBack" aria-label="Back">↩︎</button><div class="kid-q">${md(z.prompt || sc.title)}</div><button class="icon-btn gm-btn" data-act="openGM" aria-label="GM Magic">✨</button></header>
    ${react}<div class="kid-body">${body}</div></div>`;
}

on('puzzleStart', () => { Object.assign(run().sub, { stage: 'kid', wrong: 0, tried: [], placed: {}, sel: null, reaction: null }); commit(); });
on('puzzleBack', () => { run().sub.stage = 'intro'; commit(); });
on('bonus', () => { const sc = scene(); run().sub.bonusOffered = true; goto(sc.bonus); });

function wrong(text) {
  const sub = run().sub;
  sub.wrong = (sub.wrong || 0) + 1;
  sub.reaction = text || 'Oops! Try again!';
  sfx.miss();
  commit();
}

function solved() {
  const sc = scene();
  const sub = run().sub;
  const out = [sc.solveText || 'You did it!'];
  if (sc.sticker) awardSticker(sc.sticker);
  out.push(...applyEffects(sc.effects, 0));
  sub.stage = 'solved';
  sub.outcome = out;
  sfx.win();
  sparkle('Hooray!');
  commit();
}

on('pzPick', (d) => {
  const z = scene().puzzle;
  const i = Number(d.i);
  const o = z.options[i];
  if (o.correct) return solved();
  run().sub.tried = [...(run().sub.tried || []), i];
  wrong(o.reaction || z.wrongText);
});

on('pzPiece', (d) => { run().sub.sel = d.id; sfx.tap(); commit(); });

on('pzSlot', (d) => {
  const z = scene().puzzle;
  const sub = run().sub;
  if (!sub.sel) { sub.reaction = 'Tap a piece first!'; commit(); return; }
  const piece = z.pieces.find((p) => p.id === sub.sel);
  if (Object.values(sub.placed).includes(d.id)) return;
  if (piece.slot !== d.id) return wrong(z.wrongText || 'Hmm, that one does not fit. Try another hole!');
  sub.placed[piece.id] = d.id;
  sub.sel = null;
  sub.wrong = 0;
  sub.reaction = '*Click!*';
  sfx.tap();
  if (Object.keys(sub.placed).length === z.pieces.length) return solved();
  commit();
});

on('pzCount', (d) => {
  const z = scene().puzzle;
  if (Number(d.v) === z.n) return solved();
  wrong(z.wrongText || "Let's count them together, one by one!");
});

// ---------- magic word ----------

function magicView(sc) {
  const sub = run().sub;
  const stage = sub.stage || 'intro';
  if (stage === 'intro') {
    return shell(sc, `${art(sc.art)}${readAloud(sc.readAloud)}${gmBlock(sc)}`,
      `<button class="btn big primary" data-act="magicStart">Show the magic word ✨</button>`);
  }
  if (stage === 'done') {
    const st = sc.sticker && adv().stickers[sc.sticker];
    return shell(sc, `${art(sc.art)}${readAloud(sc.successText)}
      ${st ? `<div class="solved"><div class="medal small" style="--c:${st.color}"><span>${st.emoji}</span></div><div class="medal-name">Sticker: ${esc(st.name)}</div></div>` : ''}${gmBlock(sc)}`,
      `<button class="btn big primary" data-act="next">Next ▶</button>`);
  }
  const letters = sc.word.split('').map((c, i) => `<span class="letter" data-li="${i}">${esc(c)}</span>`).join('');
  return `<div class="kid-screen magic" data-testid="kid-screen">
    <header class="kid-top"><button class="icon-btn" data-act="puzzleBack" aria-label="Back">↩︎</button><div class="kid-q">Read the magic word!</div><button class="icon-btn gm-btn" data-act="openGM" aria-label="GM Magic">✨</button></header>
    <div class="kid-body"><div class="word" aria-label="${esc(sc.word)}">${letters}</div>
    <img class="word-pic" src="${sc.picture}" alt="">
    <div class="word-btns">
      ${canSpeak() ? `<button class="btn big" data-act="hear">🔊 Hear it</button>` : ''}
      <button class="btn big" data-act="letters">🔤 Letter by letter</button>
      <button class="btn big primary" data-act="magicRead">✅ She read it!</button>
    </div></div></div>`;
}

on('magicStart', () => { run().sub.stage = 'kid'; commit(); });
on('hear', () => speak(scene().word.toLowerCase()));
on('letters', () => {
  const els = [...document.querySelectorAll('.letter')];
  els.forEach((e) => e.classList.remove('lit'));
  els.forEach((e, i) => setTimeout(() => {
    els.forEach((x) => x.classList.remove('lit'));
    e.classList.add('lit');
    if (canSpeak()) speak(e.textContent.toLowerCase(), 0.7);
    if (i === els.length - 1) setTimeout(() => e.classList.remove('lit'), 900);
  }, i * 1000));
});
on('magicRead', () => {
  const sc = scene();
  if (sc.sticker) awardSticker(sc.sticker);
  run().sub.stage = 'done';
  sfx.win();
  sparkle('Magic!');
  commit();
});

// ---------- fight view ----------

function monsterCards(f, selectable) {
  return `<div class="monsters n${f.monsters.length}">${f.monsters.map((m) => {
    const def = adv().monsters[m.type];
    const status = [m.frozen ? '🧊' : '', m.tripped ? '💫' : '', m.smokeActive ? '💨' : ''].join('');
    const can = selectable && !m.gone && !(f.pending.picks || []).includes(m.uid);
    return `<${can ? 'button' : 'div'} class="mon ${m.gone ? 'gone' : ''} ${can ? 'target' : ''}" ${can ? `data-act="target" data-id="${m.uid}"` : ''}>
      <img src="${def.art}" alt="">
      <b>${esc(m.name)}</b>
      ${m.gone ? '<span class="ran">Ran away! 🏃</span>' : monsterBoxes(m.hp, m.max)}
      <span class="mon-pools">${poolIcons(def.stats)}</span>
      ${status ? `<span class="status">${status}</span>` : ''}
    </${can ? 'button' : 'div'}>`;
  }).join('')}</div>`;
}

function fightView(sc) {
  const r = run();
  const f = r.fight;
  const a = adv();
  if (!f) return shell(sc, '<p>Loading fight…</p>');
  const p = f.pending;
  let body = '';
  let footer = '';
  const mons = monsterCards(f, f.phase === 'pickTarget' && p.targetKind === 'monster');

  switch (f.phase) {
    case 'intro':
      body = `${art(sc.art)}${readAloud(sc.readAloud)}${mons}${gmBlock(sc)}`;
      footer = `<button class="btn big primary" data-act="fightBegin">⚔️ Start the fight!</button>`;
      break;
    case 'heroAction': {
      const h = r.party[p.hero];
      const opts = F.heroOptions(r, p.hero);
      body = `${mons}<h2 class="turn-banner"><img src="${heroArt(h)}" alt="">${esc(h.name)}'s turn!</h2>
        <div class="action-grid">${opts.map((o) => `<button class="act-btn ${o.group}" data-act="fightAction" data-id="${o.id}" ${o.enabled ? '' : 'disabled'}>
          <span class="act-icon">${o.icon}</span><span>${esc(o.label)}</span><small>${o.group === 'attack' ? 'Attack' : o.group === 'special' ? 'Special' : 'Item'}</small></button>`).join('')}</div>${gmBlock(sc)}`;
      break;
    }
    case 'pickTarget': {
      const h = r.party[p.hero];
      if (p.targetKind === 'monster') {
        const q = p.need === 2 ? (p.picks.length ? 'Now pick a different monster!' : 'Pick the first monster!') : 'Who do you attack?';
        body = `<h2 class="turn-banner">${esc(h.name)}: ${q}</h2>${mons}`;
      } else {
        const t = F.targetOptions(r);
        body = `${mons}<h2 class="turn-banner">${p.action === 'potion' ? '🧪 Who drinks the potion?' : '💖 Who gets the Healing Light?'}</h2>
          <div class="kid-opts n${t.length}">${t.map((x) => `<button class="kid-opt" data-act="target" data-id="${x.id}" ${x.enabled ? '' : 'disabled'}><span class="kid-icon">${x.id === 'tutu' ? '🐶' : '🧒'}</span><span>${esc(x.name)}</span></button>`).join('')}</div>`;
      }
      footer = `<button class="btn" data-act="fightCancel">↩︎ Back</button>`;
      break;
    }
    case 'heroRoll': {
      const h = r.party[p.hero];
      const m = f.monsters.find((x) => x.uid === p.uid);
      const def = a.monsters[m.type];
      body = `${mons}<h2 class="turn-banner">${esc(h.name)}: ${esc(p.name)}!</h2>
        <p class="vs">vs <b>${esc(m.name)}</b> · Armor ${'🛡️'.repeat(def.stats.armor)}</p>
        ${p.mods.length ? `<p class="mods">${p.mods.map(esc).join(' · ')}</p>` : ''}
        ${p.gear && p.gear.n ? `<p class="mods">${gearList(h).filter((g) => g.attack).map((g) => `${g.icon} ${esc(g.name)}`).join(' + ')}: ${p.gear.n > 0 ? '+' : ''}${p.gear.n} to your biggest number</p>` : ''}
        ${rollWidget(p.pool, 'fight-hero', `${esc(h.name)}, roll!`)}${gmBlock(sc)}`;
      break;
    }
    case 'monsterRoll': {
      const h = r.party[p.hero];
      const m = f.monsters.find((x) => x.uid === p.uid);
      const armor = heroArmor(h);
      const ag = gearList(h).filter((g) => g.armor);
      const agN = ag.reduce((n, g) => n + g.armor, 0);
      body = `${mons}<h2 class="turn-banner danger">${esc(m.name)} attacks ${esc(h.name)}!</h2>
        <p class="vs"><b>${esc(h.name)}, roll your Armor!</b> 🛡️</p>
        ${ag.length ? `<p class="mods">${ag.map((g) => `${g.icon} ${esc(g.name)}`).join(' + ')}: ${agN > 0 ? '+' : ''}${agN} to your biggest number</p>` : ''}
        ${rollWidget(armor, 'fight-monster', `${esc(m.name)} uses ${esc(p.name)}`)}${gmBlock(sc)}`;
      break;
    }
    case 'shieldAsk': {
      const k = r.party[p.knight];
      const h = r.party[p.hero];
      body = `${mons}${diceTray({ a: p.monDice, aLabel: 'Monster', b: p.heroDice, bLabel: h.name, bMod: (p.gear || {}).n, bModLabel: (p.gear || {}).label, hit: true })}
        <h2 class="turn-banner">🛡️ ${esc(k.name)}, jump in front of ${esc(h.name)} with your shield?</h2>`;
      footer = `<button class="btn big" data-act="shield" data-yes="0">No</button><button class="btn big primary" data-act="shield" data-yes="1">Yes! 🛡️</button>`;
      break;
    }
    case 'note': {
      const n = f.note;
      const sp = n.speaker ? `<img class="note-speaker" src="${(a.speakers[n.speaker] || {}).art}" alt="">` : '';
      body = `${mons}<div class="note tone-${n.tone}">
        ${n.dice ? diceTray(n.dice) : ''}
        <div class="note-title">${sp}${esc(n.title)}</div>
        ${n.lines.map((l) => `<p>${md(l)}</p>`).join('')}</div>${gmBlock(sc)}`;
      footer = `<button class="btn big primary" data-act="fightNext">Next ▶</button>`;
      break;
    }
    case 'victory': {
      const v = sc.victory || {};
      body = `<div class="solved"><div class="confetti">🎉</div><h2>Victory!</h2>${readAloud(v.text)}${says(v.says)}</div>${gmBlock(sc)}`;
      footer = `<button class="btn big primary" data-act="fightWin">Next ▶</button>`;
      break;
    }
  }
  return shell(sc, body, footer);
}

function score(dice, mod, label) {
  const hi = highest(dice);
  if (!mod) return `<div class="tray-hi">Biggest: <b>${hi}</b></div>`;
  return `<div class="tray-hi">Biggest: ${hi} ${mod > 0 ? '+' : '−'} ${Math.abs(mod)} ${label || ''}</div><div class="tray-total">= <b>${hi + mod}</b></div>`;
}

function diceTray(d) {
  return `<div class="tray">
    <div class="tray-side"><div class="tray-label">${esc(d.aLabel)}</div>${diceRow(d.a)}${score(d.a, d.aMod, d.aModLabel)}</div>
    <div class="tray-vs">vs</div>
    <div class="tray-side"><div class="tray-label">${esc(d.bLabel)}</div>${d.b.length ? diceRow(d.b) : '<div class="small">no dice</div>'}${score(d.b, d.bMod, d.bModLabel)}</div>
  </div>`;
}

on('fightBegin', () => { F.begin(run(), adv()); commit(); });
on('fightAction', (d) => { F.chooseAction(run(), adv(), d.id); sfx.tap(); commit(); });
on('target', (d) => { F.chooseTarget(run(), adv(), d.id); sfx.tap(); commit(); });
on('fightCancel', () => { const f = run().fight; f.phase = 'heroAction'; f.pending = { hero: f.pending.hero }; commit(); });
on('shield', (d) => { F.shieldDecision(run(), adv(), d.yes === '1'); sfx.hit(); commit(); });
on('fightNext', () => {
  F.next(run(), adv());
  const f = run().fight;
  if (f.phase === 'note' && f.note.tone === 'rescue') { sparkle(f.note.title); sfx.sparkle(); }
  if (f.phase === 'victory') sfx.win();
  commit();
});
on('fightWin', () => {
  const sc = scene();
  F.endFight(run());
  const v = sc.victory || {};
  applyEffects(v.effects, 0);
  goto(v.next || sc.next);
});

// ---------- shops ----------
// type 'shop': stock lists GEAR ids. Gear goes on the hero being shopped for;
// potions go to a hero picked after buying. Gear can be given back for a full refund.

const COIN = '<i class="coin"></i>';

function coinRow(n) {
  return `<span class="coins">${n ? COIN.repeat(Math.min(n, 12)) : '<em>empty</em>'}${n > 12 ? ` +${n - 12}` : ''}</span>`;
}

function shopView(sc) {
  const r = run();
  const sub = r.sub;
  const coins = r.coins || 0;
  const hi = sub.hero || 0;
  const hasGear = sc.stock.some((id) => GEAR[id].slot !== 'potion');
  const h = r.party[hi];
  const tabs = hasGear && r.party.length > 1 ? `<div class="seg shop-tabs">${r.party.map((x, i) =>
    `<button class="${i === hi ? 'sel' : ''}" data-act="shopHero" data-i="${i}">${esc(x.name)}</button>`).join('')}</div>` : '';
  if (sub.potionPick) {
    return shell(sc, `<section class="kid-zone"><h2 class="kid-prompt">Who gets the potion? 🧪</h2><div class="kid-opts n${r.party.length}">${r.party.map((x, i) =>
      `<button class="kid-opt" data-act="shopPotionTo" data-i="${i}"><img src="${heroArt(x)}" alt="" width="56"><span>${esc(x.name)}</span></button>`).join('')}</div></section>`);
  }
  const cards = sc.stock.map((id) => {
    const g = GEAR[id];
    const owned = g.slot !== 'potion' && h[g.slot] === id;
    const current = g.slot !== 'potion' && h[g.slot] ? GEAR[h[g.slot]] : null;
    const cost = g.price - (current && !owned ? current.price : 0); // swapping refunds the old item
    const short = cost - coins;
    let btn;
    if (owned) btn = `<button class="btn" data-act="shopReturn" data-id="${id}">✓ Wearing · give back</button>`;
    else if (short > 0) btn = `<button class="btn" disabled>Need ${short} more ${COIN}</button>`;
    else btn = `<button class="btn primary" data-act="shopBuy" data-id="${id}">${current ? `Swap · ${g.price} ${COIN}` : `Buy · ${g.price} ${COIN}`}</button>`;
    return `<div class="shop-item ${owned ? 'owned' : ''}"><span class="shop-icon">${g.icon}</span>
      <div class="shop-info"><b>${esc(g.name)}</b><small>${esc(g.desc)}</small><span class="price">${COIN.repeat(g.price)}</span></div>${btn}</div>`;
  }).join('');
  const who = hasGear ? `<h2 class="shop-for"><img src="${heroArt(h)}" alt="">Shopping for ${esc(h.name)} <small>(${CLASSES[h.cls].name})</small></h2>` : '';
  const sk = (adv().speakers || {})[sc.speaker];
  return shell(sc, `${art(sc.art)}${readAloud(sc.readAloud)}${says(sc.says)}
    <div class="purse-box" data-testid="purse-box"><b>Purse:</b> ${coinRow(coins)} <span class="purse-n">${coins} coin${coins === 1 ? '' : 's'}</span></div>
    ${tabs}${who}<div class="shop">${cards}</div>${gmBlock(sc)}`,
    `<button class="btn big primary" data-act="next">${esc(sc.doneLabel || 'Done shopping ▶')}</button>`);
}

on('shopHero', (d) => { run().sub.hero = Number(d.i); commit(); });

on('shopBuy', (d) => {
  const r = run();
  const g = GEAR[d.id];
  if (g.slot === 'potion') {
    if ((r.coins || 0) < g.price) return;
    r.coins -= g.price;
    if (r.party.length === 1) { r.party[0].potions += 1; toast(`${r.party[0].name} gets a potion! 🧪`); }
    else r.sub.potionPick = true;
    sfx.tap();
    commit();
    return;
  }
  const h = r.party[r.sub.hero || 0];
  const refund = h[g.slot] ? GEAR[h[g.slot]].price : 0;
  if ((r.coins || 0) + refund < g.price) return;
  r.coins = (r.coins || 0) + refund - g.price;
  h[g.slot] = d.id;
  sfx.sparkle();
  toast(`${h.name} gets the ${g.name}! ${g.icon}`);
  commit();
});

on('shopReturn', (d) => {
  const r = run();
  const h = r.party[r.sub.hero || 0];
  const g = GEAR[d.id];
  if (h[g.slot] !== d.id) return;
  h[g.slot] = null;
  r.coins = (r.coins || 0) + g.price;
  commit();
});

on('shopPotionTo', (d) => {
  const h = run().party[Number(d.i)];
  h.potions += 1;
  run().sub.potionPick = false;
  toast(`${h.name} gets a potion! 🧪`);
  commit();
});

// ---------- cards ----------

export function heroCardModal(i) {
  const h = run().party[i];
  const c = CLASSES[h.cls];
  const stats = Object.entries(c.stats).map(([k, v]) => `<div class="stat"><span>${STATS[k].icon} ${STATS[k].name}</span><span>${v ? '<b class="mini-die"></b>'.repeat(v) : '—'}</span></div>`).join('');
  return `<div class="card-modal"><img class="card-art" src="${heroArt(h)}" alt="">
    <h2>${esc(h.name)} <small>the ${c.name}</small></h2>
    <div class="card-health">${boxes(h.dmg, HEALTH_LABELS)} <span>${h.dmg ? HEALTH_LABELS[h.dmg - 1] : 'Feeling great!'}</span></div>
    <div class="stats">${stats}</div>
    <p><b>Attack:</b> ${c.attacks.map((a) => `${a.icon} ${a.name} (${STATS[a.stat].name})`).join(' or ')}</p>
    <p><b>Special:</b> ${c.special.icon} ${c.special.name}: ${c.special.desc}</p>
    ${c.bonuses.map((b) => `<p><b>${b.name}:</b> ${b.desc}</p>`).join('')}
    ${gearList(h).length ? `<p><b>Gear:</b> ${gearList(h).map((g) => `${g.icon} ${g.name} (${g.desc})`).join(' · ')}</p>
` : ''}
    <p><b>Bag:</b> 🧪 ${h.potions} potion${h.potions === 1 ? '' : 's'}${h.item ? ` · ${ITEMS[h.item].icon} ${ITEMS[h.item].name}: ${ITEMS[h.item].desc}` : ''}</p>
    <button class="btn big primary" data-act="closeModal">Close</button></div>`;
}

export function tutuCardModal() {
  const t = run().tutu;
  return `<div class="card-modal"><img class="card-art" src="art/tutu-glow.svg" alt="">
    <h2>Tutu <small>the very good dog</small></h2>
    <div class="card-health">${boxes(t.dmg, TUTU_LABELS)} <span>${t.dmg ? TUTU_LABELS[t.dmg - 1] : 'Happy!'}</span></div>
    <div class="stats"><div class="stat"><span>⚔️ Melee</span><span><b class="mini-die"></b><b class="mini-die"></b></span></div><div class="stat"><span>🛡️ Armor</span><span><b class="mini-die"></b></span></div></div>
    <p><b>Attack:</b> Tug-of-War Chomp (grabs a sleeve, never bites).</p>
    <p><b>Big Bark:</b> once per fight, "WOOF!!!" Weak monsters may run away.</p>
    <p><b>Good Boy:</b> once per fight, licks a knocked-out hero awake.</p>
    <p class="small">Tutu takes his turn by himself, after the heroes.</p>
    <button class="btn big primary" data-act="closeModal">Close</button></div>`;
}

export { F };
