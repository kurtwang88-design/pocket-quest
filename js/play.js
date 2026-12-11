// The play screen: party bar, scene engine (PRD §7.5), fight view, kid-mode puzzles.
import { S, ui, ctx, on, commit, rerender, save, awardSticker } from './core.js';
import { esc, md, die, diceRow, boxes, monsterBoxes, poolIcons, toast, sparkle, shake, medal } from './ui.js';
import { CLASSES, ITEMS, STATS, HEALTH_LABELS, TUTU_LABELS, GEAR, heroArt, hasBonus, gearList, heroArmor, NEW_SKILLS, TEAM_SKILLS, grants, capTotal } from './classes.js';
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
  // An item moment that has nothing to say without its item is skipped when the team didn't pack it.
  if (sc.type === 'itemMoment' && !hasItem(sc) && !(sc.without.text || []).length && !sc.without.says) return goto(sc.without.next);
  r.sceneId = id;
  r.sub = {};
  r.fight = null;
  if (sc.type === 'fight') F.startFight(r, adv(), sc);
  if ((sc.type === 'chapterEnd' || sc.type === 'ending') && sc.sticker) awardSticker(sc.sticker);
  if (sc.type === 'chapterEnd') F.longRest(r);
  if (sc.type === 'levelUp' && !(r.levelsDone || []).includes(id)) applyGrants(sc, id);
  if (sc.effects && !(r.effectsDone || []).includes(id)) { // scene-level join effects (allyJoin, buddy)
    r.effectsDone = [...(r.effectsDone || []), id];
    // join effects anywhere; coins/flags on screens that have no other place to pay them out
    const all = ['chapterEnd', 'ending', 'levelUp', 'story', 'talk'].includes(sc.type);
    const lines = applyEffects(sc.effects.filter((e) => all || e.allyJoin || e.buddy), 0);
    r.sub.effectLines = lines;
  }
  commit();
  window.scrollTo(0, 0);
}

function nextOf(sc) {
  if (sc.next) return sc.next;
  if (sc.type === 'itemMoment') return (run().sub && run().sub.next) || sc.without.next;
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
    // loseItem: the team dropped its bag item while running (only if it is still unused).
    if (e.loseItem && r.teamItem && !r.teamItemUsed && (e.loseItem === 'any' || e.loseItem === r.teamItem)) {
      const name = ITEMS[r.teamItem] ? ITEMS[r.teamItem].name : 'item';
      r.teamItemUsed = true;
      r.teamItemLost = true;
      lines.push((e.text || 'You dropped your [item]!').replace('[item]', name.toLowerCase()) + ` ${ITEMS[r.teamItem] ? ITEMS[r.teamItem].icon : ''}`);
    }
    if (e.weakenNextFight) {
      r.weaken = (r.weaken || 0) + e.weakenNextFight;
      if (e.monster) r.weakenMonster = e.monster; // which monster the story says leaves
    }
    if (e.escapeHeadStart) r.headStart = (r.headStart || 0) + e.escapeHeadStart;
    if (e.allyJoin) joinAlly(e.allyJoin);
    if (e.buddy) {
      const b = (adv().buddyDefs || {})[e.buddy] || adv().buddy;
      if (b && !(r.buddies || []).some((x) => x.id === b.id)) r.buddies = [...(r.buddies || []), b];
    }
  }
  return lines;
}

function joinAlly(id) {
  const r = run();
  if (id === 'tutu') { r.tutuJoined = true; return; }
  const def = (adv().allyDefs || {})[id];
  if (!def) return;
  r.allies = r.allies || {};
  if (!r.allies[id]) { r.allies[id] = { name: def.name, art: def.art, dmg: 0 }; toast(`${def.name} joins the team! 🎉`); }
}

// ---------- level up (update-spec §1.3) ----------

function applyGrants(sc, id) {
  const r = run();
  const G = grants(r);
  r.levelsDone = [...(r.levelsDone || []), id];
  for (const g of sc.grants || []) {
    if (g.kind === 'ally') joinAlly(g.ally);
    if (g.kind === 'attackBonus') { G.attackBonus += g.value || 1; G.labels.push(g.label || `+${g.value || 1} to every attack`); }
    if (g.kind === 'attackDie') { G.attackDie += g.value || 1; G.labels.push(g.label || '+1 attack die'); }
    if (g.kind === 'skill') r.party.forEach((h) => { if (g.byClass && g.byClass[h.cls]) h.skill = g.byClass[h.cls]; });
    if (g.kind === 'teamSkill' && !G.team.includes(g.skill)) G.team.push(g.skill);
  }
}

function levelUpView(sc) {
  const r = run();
  const G = grants(r);
  const cards = [];
  for (const g of sc.grants || []) {
    if (g.kind === 'ally') {
      const d = (adv().allyDefs || {})[g.ally] || {};
      cards.push(`<div class="lu-card"><img src="${d.art || ''}" alt=""><b>${esc(d.name || g.ally)} joins the team!</b><small>${esc(g.label || 'A new friend fights with you.')}</small></div>`);
    }
    if (g.kind === 'attackBonus') cards.push(`<div class="lu-card"><span class="lu-ic">✨</span><b>${esc(g.label || '+1 to every attack')}</b></div>`);
    if (g.kind === 'attackDie') cards.push(`<div class="lu-card"><span class="lu-ic">🎲</span><b>${esc(g.label || '+1 attack die')}</b></div>`);
    if (g.kind === 'teamSkill') { const t = TEAM_SKILLS[g.skill] || { name: g.skill, icon: '⭐', desc: '' }; cards.push(`<div class="lu-card"><span class="lu-ic">${t.icon}</span><b>${esc(t.name)}</b><small>${esc(t.desc)}</small></div>`); }
    if (g.kind === 'skill') r.party.forEach((h) => {
      const k = NEW_SKILLS[h.skill];
      if (k) cards.push(`<div class="lu-card"><img src="${heroArt(h)}" alt=""><b>${esc(h.name)}: ${k.icon} ${esc(sc.trilogy ? k.trilogy : k.name)}</b><small>${esc(k.desc)}</small></div>`);
    });
  }
  return `${topbar(sc.title || 'Level Up!')}<main class="celebrate levelup">
    <div class="confetti">🎉</div>
    <div class="lu-heroes">${r.party.map((h) => `<img class="glow" src="${heroArt(h)}" alt="">`).join('')}</div>
    ${sc.art ? art(sc.art) : ''}
    <h1>${esc(sc.title || 'Level Up!')}</h1>
    ${readAloud(sc.readAloud)}${says(sc.says)}
    <div class="lu-cards">${cards.join('')}</div>
    ${gmBlock(sc)}
  </main>${actionsBar(`<button class="btn big primary" data-act="next">🎉 Hooray!</button>`)}`;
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

// ---------- team bag and item moments (update-spec §1.9) ----------

function optionShown(o) {
  const r = run();
  if (o.requires && o.requires.teamItem) return r.teamItem === o.requires.teamItem && !r.teamItemUsed;
  return true;
}

function teamBagText() {
  const r = run();
  const it = ITEMS[r.teamItem];
  if (!it) return 'empty';
  if (r.teamItemUsed) return `${r.teamItemLost ? 'dropped' : 'used'} (${it.name.toLowerCase()})`;
  return `${it.name.toLowerCase()} ${it.icon}`;
}

function bagChip() {
  const r = run();
  const it = ITEMS[r.teamItem];
  if (!it) return '';
  return `<button class="bag-chip ${r.teamItemUsed ? 'used' : ''}" data-act="bagCard" data-testid="bag-chip" aria-label="Team bag: ${esc(teamBagText())}">🎒<img class="ico" src="art/icon-${r.teamItem}.webp" alt="">${r.teamItemUsed ? '<i class="stamp">used</i>' : ''}</button>`;
}

function hintsBlock(sc) {
  if (!sc.hints || !sc.hints.length) return '';
  const who = sc.hintsBy && (adv().speakers || {})[sc.hintsBy];
  const text = sc.hints.map((t) => md(t)).join(' … ');
  if (who) return `<p class="gm-read hints"><b>Hints:</b></p>${bubble(sc.hintsBy, sc.hints.join(' … '))}`;
  return `<p class="gm-read hints"><b>GM read (hints):</b> ${text}</p>`;
}

function hasItem(sc) {
  const r = run();
  return r.teamItem === sc.item && !r.teamItemUsed;
}

function itemMomentView(sc) {
  const r = run();
  const sub = r.sub;
  const it = ITEMS[sc.item] || { name: sc.item, icon: '🎒' };
  const have = hasItem(sc);
  // The GM line names the item only when the team packed it; otherwise the scene never mentions it.
  const gm = { gmNote: sc.gmNote };
  if (!sub.stage && have) {
    // Kid screen: the item, big and glowing, and one big button.
    return `<div class="play-wrap${adv().background ? ' has-bg' : ''}"${bgStyle()}>${topbar(sc.title)}${partyBar()}<main class="scene scene-itemMoment">
      ${readAloud(sc.readAloud)}${says(sc.says)}${gmBlock({ ...gm, gmRead: `Our team bag has the ${esc(it.name.toLowerCase())}! Who wants to press the button?` })}
      <section class="item-kid" data-testid="item-kid"><div class="item-glow"><img src="art/icon-${sc.item}.webp" alt=""></div></section>
      </main>${actionsBar(`<button class="btn big primary item-use" data-act="itemUse">Use the ${esc(it.name.toLowerCase())}! ${it.icon}</button>`)}</div>`;
  }
  if (sub.stage === 'used') {
    return shell(sc, `<section class="item-used"><div class="item-glow small"><img src="art/icon-${sc.item}.webp" alt=""></div>
      ${readAloud(sc.use.text)}${(sub.effectLines || []).map((t) => `<p class="effect-line">${md(t)}</p>`).join('')}</section>${potionPicker()}${gmBlock(gm)}`,
      sub.potionPick ? '' : `<button class="btn big primary" data-act="itemNext">Next ▶</button>`);
  }
  // Not packed (or already used up): the story carries on without it, and never names it.
  return shell(sc, `<section data-testid="nobody">${readAloud(sc.readAloud)}${says(sc.says)}
    ${readAloud(sc.without.text)}${says(sc.without.says)}</section>${gmBlock(gm)}`,
    `<button class="btn big primary" data-act="itemNext">Next ▶</button>`);
}

on('itemUse', () => {
  const sc = scene();
  const r = run();
  if (sc.type !== 'itemMoment' || r.teamItem !== sc.item || r.teamItemUsed) return;
  r.teamItemUsed = true;
  r.sub.stage = 'used';
  r.sub.next = sc.use.next;
  r.sub.effectLines = applyEffects(sc.use.effects || [], 0);
  sfx.sparkle();
  sparkle(`${(ITEMS[sc.item] || {}).icon || '✨'}`);
  commit();
});

on('itemNext', () => {
  const sc = scene();
  const r = run();
  goto(r.sub.stage === 'used' ? sc.use.next : sc.without.next);
});

// ---------- party bar ----------

function partyBar() {
  const r = run();
  const a = adv();
  const heroes = r.party.map((h, i) => `
    <button class="chip" data-act="heroCard" data-i="${i}" aria-label="${esc(h.name)} card">
      <b class="chip-name">${esc(h.name)}</b>
      <span class="chip-row"><img src="${heroArt(h)}" alt="">${boxes(h.dmg, HEALTH_LABELS)}</span>
    </button>`).join('');
  const tutuOn = a.tutuJoins ? r.tutuJoined : (a.allies || []).includes('tutu') && r.sceneId !== a.start;
  const allies = Object.entries(r.allies || {}).map(([id, x]) => `
    <div class="chip ally" aria-label="${esc(x.name)}">
      <b class="chip-name">${esc(x.name)}</b><span class="chip-row"><img src="${x.art}" alt="">${boxes(x.dmg, TUTU_LABELS)}</span>
    </div>`).join('');
  const buddies = (r.buddies || []).map((b) => `<div class="chip buddy" aria-label="${esc(b.name)}"><b class="chip-name">${esc(b.name)}</b><span class="chip-row"><img src="${b.art}" alt=""></span></div>`).join('');
  const G = grants(r);
  const team = G.team.length ? `<span class="team-badges">${G.team.map((t) => (TEAM_SKILLS[t] || {}).icon || '').join('')}</span>` : '';
  const tutu = tutuOn ? `
    <button class="chip tutu" data-act="tutuCard" aria-label="Tutu card">
      <b class="chip-name">Tutu</b>
      <span class="chip-row"><img src="${(a.speakers && a.speakers.tutu && a.speakers.tutu.art) || 'art/tutu-glow.svg'}" alt="">${boxes(r.tutu.dmg, TUTU_LABELS)}</span>
    </button>` : '';
  const tracker = a.tracker ? `<div class="tracker" aria-label="Jewel tracker">${a.tracker.map((t) =>
    `<span class="gem ${r.flags[t.id] ? 'on' : ''}" style="--c:${t.color}" title="${esc(t.label)}">${r.flags[t.id] ? t.icon : ''}</span>`).join('')}</div>` : '';
  const gm = r.gmBonus ? `<span class="gm-ready">✨+${r.gmBonus}</span>` : '';
  return `<div class="party">${heroes}${tutu}${allies}${buddies}${tracker}${team}${gm}</div>`;
}

function topbar(title) {
  return `<header class="topbar">
    <button class="icon-btn" data-act="home" aria-label="Home">🏠</button>
    <div class="topbar-title">${esc(title || '')}</div>
    <span class="purse" aria-label="${run().coins || 0} coins" data-testid="purse"><i class="coin"></i> ${run().coins || 0}</span>${bagChip()}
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

function bgStyle() {
  const bg = adv().background;
  return bg ? ` style="--scene-bg:url('${bg}')"` : '';
}

function shell(sc, body, footer = '') {
  const withBg = adv().background ? ' has-bg' : '';
  return `<div class="play-wrap${withBg}"${bgStyle()}>${topbar(sc.title)}${partyBar()}<main class="scene scene-${sc.type}">${body}</main>${footer ? actionsBar(footer) : ''}</div>`;
}

// ---------- fact cards (update-spec §1.5) ----------

function factBtn(sc) {
  return sc.fact ? `<button class="btn big fact-btn" data-act="openFact">⭐ Fact!</button>` : '';
}

export function factModal(given) {
  const f = given || scene().fact;
  if (!f) return '';
  return `<div class="fact-card" data-testid="fact-card">
    <div class="fact-pic"><img src="${f.art}" alt=""></div>
    <h2 class="fact-name">${esc(f.title)}</h2>
    ${f.size ? `<div class="size-chip"><span class="kid-sil" aria-hidden="true">🧒</span>${esc(f.size)}</div>` : ''}
    <div class="fact-text">${f.text.map((t) => `<p>${md(t)}</p>`).join('')}</div>
    <button class="btn big primary wow" data-act="factWow">Wow! ⭐</button>
  </div>`;
}

on('openFact', () => {
  const f = scene().fact;
  if (!f) return;
  S.facts = Array.isArray(S.facts) ? S.facts : [];
  if (!S.facts.some((x) => x.title === f.title)) S.facts.push({ ...f, adventure: adv().title });
  ui.modal = { type: 'fact' };
  sfx.sparkle();
  commit();
});
on('factWow', () => { ui.modal = null; rerender(); });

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
      `${factBtn(sc)}<button class="btn big primary" data-act="next">Next ▶</button>`);
  },

  talk(sc) {
    const shown = run().sub.line || 0;
    const lines = sc.lines.slice(0, shown).map((t) => bubble(sc.speaker, t)).join('');
    const more = shown < sc.lines.length;
    return shell(sc, `${art(sc.art)}${readAloud(sc.readAloud)}<div class="bubbles">${lines}</div>${gmBlock(sc)}`,
      more ? `<button class="btn big primary" data-act="talkLine">💬 ${shown === 0 ? `${esc(speakerName(sc.speaker))} says…` : 'Next line'} (${shown + 1}/${sc.lines.length})</button>`
        : `${factBtn(sc)}<button class="btn big primary" data-act="next">Next ▶</button>`);
  },

  choice(sc) {
    const r = run();
    let prompt = sc.prompt;
    if (sc.who === 'each') {
      const i = r.sub.hero || 0;
      prompt = `${r.party[i].name}, ${sc.prompt}`;
    }
    const isItem = sc.store === 'item' || sc.store === 'teamItem';
    const shown = sc.options.map((o, i) => [o, i]).filter(([o]) => optionShown(o));
    const opts = shown.map(([o, i]) => {
      const cost = (o.cost && o.cost.coins) || 0;
      const short = cost - (r.coins || 0);
      return `<button class="kid-opt" data-act="choose" data-i="${i}" ${short > 0 ? 'disabled' : ''}>
      <span class="kid-icon">${isItem && o.value ? `<img class="ico" src="art/icon-${o.value}.webp" alt="">` : ''}${o.icon}</span><span>${esc(o.label)}</span>${cost ? `<small class="cost">${short > 0 ? `Need ${short} more` : `${cost} 🪙`}</small>` : ''}</button>`;
    }).join('');
    return shell(sc, `${art(sc.art)}${readAloud(sc.readAloud)}${says(sc.says)}${hintsBlock(sc)}${gmBlock(sc)}
      <section class="kid-zone"><h2 class="kid-prompt">${esc(prompt)}</h2><div class="kid-opts n${shown.length}">${opts}</div></section>`);
  },

  itemMoment(sc) { return itemMomentView(sc); },

  test(sc) { return testView(sc); },
  puzzle(sc) { return puzzleView(sc); },
  magicWord(sc) { return magicView(sc); },
  fight(sc) { return fightView(sc); },
  levelUp(sc) { return levelUpView(sc); },
  shop(sc) { return shopView(sc); },

  chapterEnd(sc) {
    const st = adv().stickers[sc.sticker];
    return `${topbar(sc.title)}<main class="celebrate">
      <div class="confetti">🎉</div>
      ${st ? `${medal(st, sc.sticker)}<div class="medal-name">Sticker: ${esc(st.name)}</div>` : ''}
      <h1>${md(sc.text)}</h1>
      <p class="rest-note">Everyone rests. Full health! ❤️❤️❤️</p>
      ${gmBlock(sc)}
    </main>${actionsBar(`<button class="btn big" data-act="stopHere">🌙 Stop here for today</button><button class="btn big primary" data-act="next">Keep playing ▶</button>`)}`;
  },

  ending(sc) {
    const r = run();
    if (r.sub.stage === 'celebrate') {
      const mine = r.stickers.map((id) => adv().stickers[id]).filter(Boolean);
      return `${topbar('The End')}<main class="celebrate">
        <div class="confetti">🏆</div><h1>The End!</h1><p>Stickers from this adventure:</p>
        <div class="sticker-grid">${r.stickers.map((id) => [id, adv().stickers[id]]).filter(([, s]) => s).map(([id, s]) => `<div class="sticker">${medal(s, id, 'small')}<span>${esc(s.name)}</span></div>`).join('')}</div>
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
  if (!o || !optionShown(o)) return;
  if (o.requires && o.requires.teamItem) { r.teamItemUsed = true; sparkle(`${ITEMS[r.teamItem].icon}`); }
  if (sc.who === 'team' && sc.store === 'teamItem') {
    r.teamItem = o.value;
    r.teamItemUsed = false;
    r.teamItemLost = false;
    sfx.sparkle();
    goto(o.next || sc.next);
    return;
  }
  if (o.cost && o.cost.coins) {
    if ((r.coins || 0) < o.cost.coins) return;
    r.coins -= o.cost.coins;
  }
  sfx.tap();
  if (sc.who === 'each') {
    const i = r.sub.hero || 0;
    if (sc.store === 'flag' && o.value) r.flags[`${sc.flagPrefix || ''}${o.value}`] = true;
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
  // v4.2: items no longer add dice to tests; they only matter at their item moment (§1.9).
  return { stat, parts, n: parts.reduce((a, p) => a + p.n, 0) };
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
  sub.results.push({ hero: i, dice: values, success });
  sub.consumed = sub.consumed || [];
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
      ${st ? `${medal(st, sc.sticker || sc.success && sc.success.sticker, 'small')}<div class="medal-name">Sticker: ${esc(st.name)}</div>` : ''}</div>${potionPicker()}${gmBlock(sc)}`,
      sub.potionPick ? '' : `${bonus}${factBtn(sc)}<button class="btn big primary" data-act="next">Next ▶</button>`);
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
      ${st ? `<div class="solved">${medal(st, sc.sticker || sc.success && sc.success.sticker, 'small')}<div class="medal-name">Sticker: ${esc(st.name)}</div></div>` : ''}${gmBlock(sc)}`,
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
  // Fight A (Gate B): every monster in the arena at once, big cut-outs with hearts and a shield badge.
  return `<div class="arena monsters n${f.monsters.length}">${f.monsters.map((m) => {
    const def = adv().monsters[m.type];
    const status = [m.frozen ? '🧊' : '', m.tripped ? '💫' : '', m.smokeActive ? '💨' : ''].join('');
    const can = selectable && !m.gone && !(f.pending.picks || []).includes(m.uid);
    const leaning = f.phase === 'monsterRoll' && f.pending && f.pending.uid === m.uid;
    return `<${can ? 'button' : 'div'} class="mon ${m.gone ? 'gone' : ''} ${can ? 'target' : ''} ${leaning ? 'lean' : ''}" ${can ? `data-act="target" data-id="${m.uid}"` : ''}>
      <img src="${def.art}" alt="">
      <span class="mon-tag">${m.gone ? '<span class="ran">Ran away! 🏃</span>' : monsterBoxes(m.hp, m.max)}${def.armorFixed ? `<span class="shield-badge" title="Armor ${def.armorFixed}">${def.armorFixed}</span>` : ''}</span>
      <b class="mon-name">${esc(m.name)}</b>
      ${def.armorFixed ? '' : `<span class="mon-pools">${poolIcons(def.stats)}</span>`}
      ${status ? `<span class="status">${status}</span>` : ''}
    </${can ? 'button' : 'div'}>`;
  }).join('')}</div>`;
}

function banner(h, text, cls = '') {
  return `<h2 class="turn-banner ${cls}">${h ? `<img src="${heroArt(h)}" alt="">` : ''}${text}</h2>`;
}

// The thumb zone: whose turn, then 3–4 big picture tiles (§8.1.4).
function fightTiles(opts) {
  return `<div class="tiles n${opts.length}">${opts.map((o) => `<button class="tile act-btn ${o.group}" data-act="fightAction" data-id="${o.id}" ${o.enabled ? '' : 'disabled'} aria-label="${esc(o.label)}">
    <span class="tile-ic">${o.img ? `<img class="ico" src="${o.img}" alt="">` : ''}${o.icon}</span>
    <span class="tile-word">${esc(o.word || o.label)}${o.count > 1 ? ` <small>×${o.count}</small>` : ''}</span>
    <small class="tile-sub">${o.group === 'new' ? '✨ New skill' : esc(o.label)}</small></button>`).join('')}</div>`;
}

function sheet(inner, cls = '') {
  return `<div class="dice-sheet ${cls}"><div class="grab"></div>${inner}</div>`;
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
      body = `${art(sc.art)}${readAloud(sc.readAloud)}${says(sc.says)}${f.weakened ? `<p class="weak-note" data-testid="weakened">${f.weakHurt ? 'One monster is already hurt' : 'One less to fight'}, thanks to your item! ✨</p>` : ''}${mons}${gmBlock(sc)}`;
      footer = `<button class="btn big primary" data-act="fightBegin">⚔️ Start the fight!</button>`;
      break;
    case 'heroAction': {
      const h = r.party[p.hero];
      body = `${mons}${gmBlock(sc)}`;
      footer = `<div class="fight-dock">${banner(h, `${esc(h.name)}'s turn!`)}${fightTiles(F.heroOptions(r, p.hero))}</div>`;
      break;
    }
    case 'pickTarget': {
      const h = r.party[p.hero];
      if (p.targetKind === 'monster') {
        const q = p.need === 2 ? (p.picks.length ? 'Now pick another one!' : 'Pick the first monster!') : 'Tap a monster!';
        body = `${mons}`;
        footer = `<div class="fight-dock">${banner(h, q, 'picking')}<button class="btn" data-act="fightCancel">↩︎ Back</button></div>`;
      } else {
        const t = F.targetOptions(r);
        body = `${mons}`;
        footer = `<div class="fight-dock">${banner(h, p.action === 'potion' ? '🧪 Who drinks it?' : '💖 Who gets better?')}
          <div class="tiles n${t.length}">${t.map((x) => `<button class="tile kid-opt" data-act="target" data-id="${x.id}" ${x.enabled ? '' : 'disabled'}><span class="tile-ic">${x.id === 'tutu' ? '🐶' : x.id.startsWith('a:') ? '🐢' : '🧒'}</span><span class="tile-word">${esc(x.name)}</span></button>`).join('')}</div>
          <button class="btn" data-act="fightCancel">↩︎ Back</button></div>`;
      }
      break;
    }
    case 'heroRoll': {
      const h = r.party[p.hero];
      const m = f.monsters.find((x) => x.uid === p.uid);
      const def = a.monsters[m.type];
      const gn = (p.gear && p.gear.n) || 0;
      const need = def.armorFixed
        ? `<p class="vs need" data-testid="need">Need <span class="shield-badge big">${def.armorFixed}</span>${gn ? `<span class="need-small">You need <b>${Math.max(1, def.armorFixed - gn)}</b>! <small>(${def.armorFixed} − ${gn} ${esc(p.gear.label)})</small></span>` : ''}</p>`
        : `<p class="vs">vs <b>${esc(m.name)}</b> · Armor ${'🛡️'.repeat(def.stats.armor)}</p>`;
      body = `${mons}${gmBlock(sc)}`;
      footer = sheet(`${banner(h, `${esc(h.name)}: ${esc(p.name)}!`)}${need}
        ${p.mods.length ? `<p class="mods">${p.mods.map(esc).join(' · ')}</p>` : ''}
        ${gn ? `<p class="mods">${gearList(h).filter((g) => g.attack).map((g) => `${g.icon} ${esc(g.name)}`).join(' + ')}${p.gear.bonus ? ' + ✨ level-up' : ''}: ${gn > 0 ? '+' : ''}${gn} to your biggest number</p>` : ''}
        ${rollWidget(p.pool, 'fight-hero', `${esc(h.name)}, roll!`)}`);
      break;
    }
    case 'monsterRoll': {
      const h = r.party[p.hero];
      const m = f.monsters.find((x) => x.uid === p.uid);
      const armor = heroArmor(h);
      const ag = gearList(h).filter((g) => g.armor);
      const agN = ag.reduce((n, g) => n + g.armor, 0);
      body = `${mons}${gmBlock(sc)}`;
      footer = sheet(`${banner(h, `${esc(m.name)} attacks ${esc(h.name)}!`, 'danger')}
        <p class="vs"><b>${esc(h.name)}, roll your Armor!</b> 🛡️</p>
        ${ag.length ? `<p class="mods">${ag.map((g) => `${g.icon} ${esc(g.name)}`).join(' + ')}: ${agN > 0 ? '+' : ''}${agN} to your biggest number</p>` : ''}
        ${rollWidget(armor, 'fight-monster', `${esc(m.name)} uses ${esc(p.name)}`)}`, 'danger');
      break;
    }
    case 'shieldAsk': {
      const k = r.party[p.knight];
      const h = r.party[p.hero];
      body = `${mons}`;
      footer = sheet(`${diceTray({ a: p.monDice, aLabel: 'Monster', b: p.heroDice, bLabel: h.name, bMod: (p.gear || {}).n, bModLabel: (p.gear || {}).label, hit: true })}
        ${banner(k, `🛡️ ${esc(k.name)}, protect ${esc(h.name)}?`)}
        <div class="row2"><button class="btn big" data-act="shield" data-yes="0">No</button><button class="btn big primary" data-act="shield" data-yes="1">Yes! 🛡️</button></div>`);
      break;
    }
    case 'shellAsk': {
      const h = r.party[p.hero];
      const d = a.allyDefs[p.ally];
      body = `${mons}`;
      footer = sheet(`${diceTray({ a: p.monDice, aLabel: 'Monster', b: p.heroDice, bLabel: h.name, bMod: (p.gear || {}).n, bModLabel: (p.gear || {}).label, hit: true })}
        <h2 class="turn-banner"><img src="${d.art}" alt="">${esc(d.name)} can block that! Use ${esc(d.special.name)}?</h2>
        <div class="row2"><button class="btn big" data-act="shell" data-yes="0">No</button><button class="btn big primary" data-act="shell" data-yes="1">Yes! 🐢</button></div>`);
      break;
    }
    case 'note': {
      const n = f.note;
      const spArt = n.speaker ? ((a.speakers || {})[n.speaker] || (a.allyDefs || {})[n.speaker] || {}).art : '';
      const sp = spArt ? `<img class="note-speaker" src="${spArt}" alt="">` : '';
      body = `${mons}${gmBlock(sc)}`;
      footer = sheet(`<div class="note tone-${n.tone}">
        <div class="note-title">${sp}${esc(n.title)}</div>
        ${n.dice ? diceTray(n.dice) : ''}
        ${n.lines.map((l) => `<p>${md(l)}</p>`).join('')}</div>
        <button class="btn big primary" data-act="fightNext">Next ▶</button>`, `tone-${n.tone}`);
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
  if (!mod) return `<div class="tray-chips"><span class="chip-n">${hi}</span></div>`;
  return `<div class="tray-chips"><span class="chip-n">${hi}</span>${mod > 0 ? '+' : '−'}<span class="chip-n">${Math.abs(mod)} ${label || ''}</span></div><div class="tray-total">= <b>${capTotal(hi + mod)}</b></div>`;
}

function diceTray(d) {
  return `<div class="tray">
    <div class="tray-side"><div class="tray-label">${esc(d.aLabel)}</div>${diceRow(d.a)}${score(d.a, d.aMod, d.aModLabel)}</div>
    <div class="tray-vs">vs</div>
    <div class="tray-side"><div class="tray-label">${esc(d.bLabel)}</div>${d.bFixed
      ? `<div class="tray-need"><span class="shield-badge big">${d.bFixed}</span><div class="tray-hi">Need <b>${d.bFixed}</b></div></div>`
      : `${d.b.length ? diceRow(d.b) : '<div class="small">no dice</div>'}${score(d.b, d.bMod, d.bModLabel)}`}</div>
  </div>`;
}

on('fightBegin', () => { F.begin(run(), adv()); commit(); });
on('fightAction', (d) => { F.chooseAction(run(), adv(), d.id); sfx.tap(); commit(); });
on('target', (d) => { F.chooseTarget(run(), adv(), d.id); sfx.tap(); commit(); });
on('fightCancel', () => { const f = run().fight; f.phase = 'heroAction'; f.pending = { hero: f.pending.hero }; commit(); });
on('shell', (d) => { F.shellDecision(run(), adv(), d.yes === '1'); sfx.hit(); commit(); });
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
    return `<div class="shop-item ${owned ? 'owned' : ''}"><span class="shop-icon"><img class="ico" src="art/icon-${id}.webp" alt="">${g.icon}</span>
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
    <p><b>Bag:</b> 🧪 ${h.potions} potion${h.potions === 1 ? '' : 's'}</p>
    <p><b>Team bag:</b> ${teamBagText()}</p>
    <button class="btn big primary" data-act="closeModal">Close</button></div>`;
}

// Tapping the 🎒 chip in the top bar: what the team packed and whether it's still there.
export function bagCardModal() {
  const r = run();
  const it = ITEMS[r.teamItem];
  if (!it) return `<div class="card-modal bag-card"><h2>🎒 Team bag</h2><p>The team bag is empty.</p><button class="btn big primary" data-act="closeModal">Close</button></div>`;
  const status = !r.teamItemUsed ? `Ready! You'll get to use it when the story needs it. ✨`
    : r.teamItemLost ? 'Oh no, it got dropped along the way.' : 'Already used. Great job, team! ✅';
  return `<div class="card-modal bag-card" data-testid="bag-card"><h2>🎒 Team bag</h2>
    <div class="item-glow small${r.teamItemUsed ? ' used' : ''}"><img src="art/icon-${r.teamItem}.webp" alt=""></div>
    <h3>${esc(it.name)} ${it.icon}</h3><p>${esc(it.desc)}</p><p class="bag-status"><b>${status}</b></p>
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
