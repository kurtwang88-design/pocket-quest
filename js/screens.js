// Home, setup, sticker book, settings, and the modal sheets (GM Magic, dice roller, cards).
import { S, ui, ctx, on, commit, rerender, loadIndex, loadAdventure } from './core.js';
import { esc, md, die, diceRow, sparkle, toast, medal } from './ui.js';
import { CLASSES, CLASS_ORDER, STATS, newHero, heroArt } from './classes.js';
import { rollPool, highest } from './dice.js';
import { clearState } from './store.js';
import { sfx } from './fx.js';
import { VERSION, DOWNLOAD_MB } from './version.js';
import * as P from './play.js';

// ---------- home ----------

export function homeView() {
  const badge = ui.offline === true ? '<span class="badge ok">Ready offline ✓</span>'
    : ui.offline === 'unsupported' ? '<span class="badge">Online only</span>'
      : ui.progress && ui.progress.artTotal ? `<span class="badge wait">Downloading pictures ${ui.progress.artCached}/${ui.progress.artTotal}…</span>`
        : '<span class="badge wait">Getting ready…</span>';
  const firstNote = ui.offline !== true && !S.seenDownloadNote ? `<p class="small first-note">First download is about ${DOWNLOAD_MB} MB. Wi-Fi is best. 📶</p>` : '';
  if (ui.offline === true && !S.seenDownloadNote) S.seenDownloadNote = true;
  const cont = S.run ? `<button class="btn huge primary" data-act="continue">▶ Continue<small>${esc(S.run.advTitle || '')}</small></button>` : '';
  return `<main class="home">
    <div class="home-badge" data-testid="offline-badge">${badge}</div>${firstNote}
    <img class="logo" src="art/app-icon.webp" alt="">
    <h1>Pocket Quest</h1>
    <p class="tag">A family adventure game</p>
    <div class="home-btns">
      ${cont}
      <button class="btn huge ${S.run ? '' : 'primary'}" data-act="newGame">✨ New Adventure</button>
      <div class="row">
        <button class="btn" data-act="stickers">🏅 Stickers</button>
        <button class="btn" data-act="openDice">🎲 Dice</button>
        <button class="btn" data-act="settings">⚙️ Settings</button>
      </div>
    </div>
  </main>`;
}

on('continue', async () => {
  await loadAdventure(S.run.advId);
  S.screen = 'play';
  commit();
});

on('home', () => { S.screen = 'home'; ui.modal = null; commit(); });

// ---------- setup ----------

on('newGame', async () => {
  if (S.run && !confirm('Start a new adventure? Your current game will be replaced.')) return;
  await loadIndex();
  ui.draft = { step: 'adventure', heroes: [], idx: 0 };
  S.screen = 'setup';
  commit();
});

export function setupView() {
  const d = ui.draft;
  const top = `<header class="topbar"><button class="icon-btn" data-act="setupBack" aria-label="Back">↩︎</button><div class="topbar-title">New Adventure</div><span class="icon-btn"></span></header>`;
  if (d.step === 'adventure') {
    const cards = ctx.index.adventures.map((a) => `<div class="adv-card">
      <img src="${a.cover}" alt="">
      <div class="adv-body"><h2>${esc(a.title)}</h2><p>${esc(a.pitch)}</p><p class="small">${esc(a.length)}${S.completed.includes(a.id) ? ' · ✓ played' : ''}</p>
      <div class="row"><button class="btn" data-act="advInfo" data-id="${a.id}">ℹ️ GM info</button><button class="btn primary" data-act="pickAdv" data-id="${a.id}">Choose ▶</button></div></div></div>`).join('');
    return `${top}<main class="setup"><h1 class="step-title">Choose an adventure</h1>${cards}</main>`;
  }
  if (d.step === 'size') {
    return `${top}<main class="setup"><h1 class="step-title">How many heroes?</h1>
      <div class="kid-opts n2"><button class="kid-opt" data-act="pickSize" data-n="1"><span class="kid-icon">🧒</span><span>1 hero</span></button>
      <button class="kid-opt" data-act="pickSize" data-n="2"><span class="kid-icon">🧒🧑</span><span>2 heroes</span></button></div></main>`;
  }
  // hero step
  const i = d.idx;
  const h = d.heroes[i];
  const taken = d.heroes.filter((x, j) => j !== i).map((x) => x.cls);
  const classes = CLASS_ORDER.map((c) => {
    const C = CLASSES[c];
    const dis = taken.includes(c);
    return `<button class="class-card ${h.cls === c ? 'sel' : ''}" data-act="pickClass" data-c="${c}" ${dis ? 'disabled' : ''}>
      <img src="${heroArt({ cls: c, look: h.cls === c ? h.look : 1 })}" alt=""><b>${C.name}</b><small>${esc(C.blurb)}</small>
      <span class="class-stats">${Object.entries(C.stats).filter(([, v]) => v).map(([k, v]) => `${STATS[k].icon}${v}`).join(' ')}</span>
      ${dis ? '<span class="taken">Taken</span>' : ''}</button>`;
  }).join('');
  const looks = h.cls ? `<div class="looks"><span>Look:</span>${[1, 2].map((l) => `<button class="look ${h.look === l ? 'sel' : ''}" data-act="pickLook" data-l="${l}"><img src="${heroArt({ cls: h.cls, look: l })}" alt="Look ${l}"></button>`).join('')}</div>` : '';
  const last = i === d.heroes.length - 1;
  return `${top}<main class="setup"><h1 class="step-title">Hero ${i + 1}${d.heroes.length > 1 ? ` of ${d.heroes.length}` : ''}</h1>
    <div class="class-grid">${classes}</div>${looks}
    <label class="name-field">Name <input id="heroName" type="text" maxlength="14" autocomplete="off" autocapitalize="words" value="${esc(h.name)}" placeholder="Hero ${i + 1}"></label>
  </main><div class="actions"><button class="btn big primary" data-act="heroDone" ${h.cls ? '' : 'disabled'}>${last ? '🚀 Start the adventure!' : 'Next hero ▶'}</button></div>`;
}

function grabName() {
  const el = document.getElementById('heroName');
  if (el && ui.draft && ui.draft.heroes[ui.draft.idx]) ui.draft.heroes[ui.draft.idx].name = el.value.trim();
}

on('setupBack', () => {
  const d = ui.draft;
  grabName();
  if (d.step === 'adventure') { S.screen = 'home'; ui.draft = null; }
  else if (d.step === 'size') d.step = 'adventure';
  else if (d.idx > 0) d.idx -= 1;
  else d.step = 'size';
  commit();
});
on('pickAdv', (dd) => { ui.draft.adv = dd.id; ui.draft.step = 'size'; commit(); });
on('advInfo', (dd) => { ui.modal = { type: 'advInfo', id: dd.id }; rerender(); });
on('pickSize', (dd) => {
  const n = Number(dd.n);
  ui.draft.heroes = Array.from({ length: n }, (_, i) => ui.draft.heroes[i] || { cls: null, look: 1, name: '' });
  ui.draft.idx = 0;
  ui.draft.step = 'hero';
  commit();
});
on('pickClass', (dd) => { grabName(); const h = ui.draft.heroes[ui.draft.idx]; h.cls = dd.c; sfx.tap(); commit(); });
on('pickLook', (dd) => { grabName(); ui.draft.heroes[ui.draft.idx].look = Number(dd.l); commit(); });
on('heroDone', async () => {
  grabName();
  const d = ui.draft;
  if (d.idx < d.heroes.length - 1) { d.idx += 1; commit(); return; }
  const a = await loadAdventure(d.adv);
  S.run = {
    advId: a.id,
    advTitle: a.title,
    sceneId: a.start,
    sub: {},
    party: d.heroes.map((h, i) => newHero(h.cls, h.look, h.name || `Hero ${i + 1}`)),
    tutu: { dmg: 0 },
    flags: {},
    stickers: [],
    gmBonus: 0,
    coins: (a.startCoinsPerHero || 0) * d.heroes.length,
    tutuLinesUsed: [],
    teamItem: null,
    teamItemUsed: false,
    grants: {},
    allies: {},
    buddies: [],
    levelsDone: [],
    effectsDone: [],
    fight: null,
  };
  ui.draft = null;
  S.screen = 'play';
  P.goto(a.start);
});

// ---------- sticker book ----------

export function stickersView() {
  const list = S.stickers;
  const facts = Array.isArray(S.facts) ? S.facts : [];
  const tab = ui.bookTab === 'facts' ? 'facts' : 'stickers';
  const tabs = `<div class="seg book-tabs"><button class="${tab === 'stickers' ? 'sel' : ''}" data-act="bookTab" data-t="stickers">🏅 Stickers</button><button class="${tab === 'facts' ? 'sel' : ''}" data-act="bookTab" data-t="facts">⭐ Fact Book</button></div>`;
  const body = tab === 'facts'
    ? (facts.length ? `<div class="fact-grid">${facts.map((f, i) => `<button class="fact-tile" data-act="bookFact" data-i="${i}"><img src="${f.art}" alt=""><span>${esc(f.title)}</span></button>`).join('')}</div>`
      : '<p class="empty">No facts yet. Tap "⭐ Fact!" on an adventure to collect some!</p>')
    : (list.length ? `<div class="sticker-grid">${list.map((s) => `<div class="sticker">${medal(s, s.id, 'small')}<span>${esc(s.name)}</span><small>${esc(s.adventure)}</small></div>`).join('')}</div>`
      : '<p class="empty">No stickers yet. Go on an adventure to earn some!</p>');
  return `<header class="topbar"><button class="icon-btn" data-act="home" aria-label="Home">🏠</button><div class="topbar-title">Sticker Book</div><span class="icon-btn"></span></header>
    <main class="setup">${tabs}${body}</main>`;
}
on('bookTab', (d) => { ui.bookTab = d.t; commit(); });
on('bookFact', (d) => { const f = (S.facts || [])[Number(d.i)]; if (f) { ui.modal = { type: 'fact', fact: f }; commit(); } });
on('stickers', () => { S.screen = 'stickers'; commit(); });

// ---------- settings ----------

export function settingsView() {
  const s = S.settings;
  const seg = (key, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${s[key] === v ? 'sel' : ''}" data-act="setting" data-k="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
  return `<header class="topbar"><button class="icon-btn" data-act="home" aria-label="Home">🏠</button><div class="topbar-title">Settings</div><span class="icon-btn"></span></header>
    <main class="setup settings">
      <div class="set-row"><div><b>Dice</b><small>App dice: tap the screen to roll. Real dice: roll real dice, then tap the biggest number.</small></div>${seg('diceMode', [['app', '📱 App'], ['real', '🎲 Real']])}</div>
      <div class="set-row"><div><b>GM notes</b><small>Keep the GM notes open on every scene.</small></div>${seg('gmNotesOpen', [[false, 'Closed'], [true, 'Open']])}</div>
      <div class="set-row"><div><b>Sound</b><small>Little dice and sparkle sounds.</small></div>${seg('sound', [[false, 'Off'], [true, 'On']])}</div>
      <div class="set-row"><div><b>Text size</b><small>Size of the read-aloud text.</small></div>${seg('textSize', [['s', 'S'], ['m', 'M'], ['l', 'L']])}</div>
      <div class="set-row"><div><b>Credits &amp; thanks</b><small>Photo references, and who helped make the game.</small></div><button class="btn" data-act="credits">📜 Credits</button></div>
      <div class="set-row"><div><b>Reset</b><small>Delete the saved game and all stickers.</small></div><button class="btn danger" data-act="reset">Reset all progress</button></div>
      <p class="small about">Pocket Quest ${esc(VERSION)} · original rules and stories · works offline once installed.</p>
    </main>`;
}
on('settings', () => { S.screen = 'settings'; commit(); });

// ---------- credits (update-spec §8.4): a plain GM page, data/credits.json is precached ----------

export function creditsView() {
  const top = `<header class="topbar"><button class="icon-btn" data-act="settings" aria-label="Back">↩︎</button><div class="topbar-title">Credits &amp; thanks</div><span class="icon-btn"></span></header>`;
  const c = ui.credits;
  if (!c) {
    fetch('data/credits.json').then((r) => r.json()).then((j) => { ui.credits = j; rerender(); })
      .catch(() => { ui.credits = { images: [], notes: [], error: true }; rerender(); });
    return `${top}<main class="setup credits"><p>Loading…</p></main>`;
  }
  const rows = (c.images || []).map((x) => `<li class="credit"><b>${esc(x.name)}</b><br>
    <span class="small">Illustration based on this photo: “${esc(x.title)}” by ${esc(x.author)}, <a href="${esc(x.licenceUrl || x.url)}" target="_blank" rel="noopener">${esc(x.licence)}</a>
    · <a href="${esc(x.url)}" target="_blank" rel="noopener">Wikimedia Commons</a></span></li>`).join('');
  return `${top}<main class="setup credits" data-testid="credits">
    <h2>Real places</h2>
    ${rows ? `<ul class="credit-list">${rows}</ul>` : '<p class="small">No photo-based pictures.</p>'}
    <h2>Thanks</h2>${(c.notes || []).map((n) => `<p>${esc(n)}</p>`).join('')}
  </main>`;
}
on('credits', () => { S.screen = 'credits'; commit(); });
on('setting', (d) => {
  let v = d.v;
  if (v === 'true') v = true;
  if (v === 'false') v = false;
  S.settings[d.k] = v;
  commit();
});
on('reset', () => {
  if (!confirm('Reset all progress? This deletes the saved game and every sticker. It cannot be undone.')) return;
  clearState();
  S.run = null;
  S.stickers = [];
  S.completed = [];
  S.screen = 'home';
  commit();
  toast('All progress reset.');
});

// ---------- modals ----------

export function modalView() {
  const m = ui.modal;
  if (!m) return '';
  let inner = '';
  if (m.type === 'gm') inner = gmSheet();
  if (m.type === 'gmTrip') inner = pickSheet('Which monster trips?', S.run.fight.monsters.filter((x) => !x.gone).map((x) => [x.uid, x.name]), 'gmTripPick');
  if (m.type === 'gmPotion') inner = pickSheet('Who finds the potion?', S.run.party.map((h, i) => [i, h.name]), 'gmPotionPick');
  if (m.type === 'dice') inner = diceSheet();
  if (m.type === 'hero') inner = P.heroCardModal(m.i);
  if (m.type === 'tutu') inner = P.tutuCardModal();
  if (m.type === 'bag') inner = P.bagCardModal();
  if (m.type === 'fact') return `<div class="sheet-bg"></div><div class="sheet fact-sheet" role="dialog">${P.factModal(m.fact)}</div>`;
  if (m.type === 'advInfo') {
    const a = ctx.index.adventures.find((x) => x.id === m.id);
    inner = `<div class="card-modal"><h2>${esc(a.title)}</h2>${(a.gmInfo || []).map((p) => `<p>${md(p)}</p>`).join('')}<button class="btn big primary" data-act="closeModal">Close</button></div>`;
  }
  return `<div class="sheet-bg" data-act="closeModal"></div><div class="sheet" role="dialog">${inner}</div>`;
}

function gmSheet() {
  const f = S.run && S.run.fight;
  const canTrip = f && f.monsters.some((x) => !x.gone) && f.phase !== 'intro' && f.phase !== 'victory';
  return `<div class="gm-sheet"><h2>✨ GM Magic</h2><p class="small">Official game master magic. Use it sparingly!</p>
    <button class="gm-opt" data-act="gmDie"><span>🎲</span><span><b>+1 die</b><small>Add a die to the next hero roll.</small></span></button>
    <button class="gm-opt" data-act="gmTrip" ${canTrip ? '' : 'disabled'}><span>💫</span><span><b>Monster trips!</b><small>One monster skips its next turn.</small></span></button>
    <button class="gm-opt" data-act="gmPotion"><span>🧪</span><span><b>Found a potion!</b><small>Give a potion to a hero.</small></span></button>
    <button class="btn" data-act="closeModal">Close</button></div>`;
}

function pickSheet(title, list, act) {
  return `<div class="gm-sheet"><h2>${esc(title)}</h2>${list.map(([id, name]) => `<button class="gm-opt" data-act="${act}" data-id="${id}"><span>👉</span><span><b>${esc(name)}</b></span></button>`).join('')}<button class="btn" data-act="closeModal">Close</button></div>`;
}

function gmDone() {
  ui.modal = null;
  sfx.sparkle();
  commit();
  sparkle('GM Magic!');
}
on('openGM', () => { ui.modal = { type: 'gm' }; rerender(); });
on('gmDie', () => { S.run.gmBonus = (S.run.gmBonus || 0) + 1; gmDone(); });
on('gmTrip', () => {
  const live = S.run.fight.monsters.filter((x) => !x.gone);
  if (live.length === 1) { P.F.tripMonster(S.run, live[0].uid); gmDone(); return; }
  ui.modal = { type: 'gmTrip' }; rerender();
});
on('gmTripPick', (d) => { P.F.tripMonster(S.run, d.id); gmDone(); });
on('gmPotion', () => {
  if (S.run.party.length === 1) { S.run.party[0].potions += 1; gmDone(); return; }
  ui.modal = { type: 'gmPotion' }; rerender();
});
on('gmPotionPick', (d) => { S.run.party[Number(d.id)].potions += 1; gmDone(); });

function diceSheet() {
  const res = ui.diceResult;
  return `<div class="gm-sheet dice-sheet"><h2>🎲 Dice</h2>
    <div class="seg">${[1, 2, 3, 4, 5, 6].map((n) => `<button class="${ui.diceN === n ? 'sel' : ''}" data-act="diceN" data-n="${n}">${n}</button>`).join('')}</div>
    <div class="dice-out">${res ? `${diceRow(res)}<p>Biggest: <b>${highest(res)}</b></p>` : `<div class="dice-row">${Array.from({ length: ui.diceN }, () => die(6, { cls: 'blank' })).join('')}</div>`}</div>
    <button class="btn big primary" data-act="diceRoll">Roll ${ui.diceN} ${ui.diceN === 1 ? 'die' : 'dice'}!</button>
    <button class="btn" data-act="closeModal">Close</button></div>`;
}
on('openDice', () => { ui.modal = { type: 'dice' }; ui.diceResult = null; rerender(); });
on('diceN', (d) => { ui.diceN = Number(d.n); ui.diceResult = null; rerender(); });
on('diceRoll', () => { sfx.rattle(); ui.diceResult = rollPool(ui.diceN, 'hero'); rerender(); });
on('heroCard', (d) => { ui.modal = { type: 'hero', i: Number(d.i) }; rerender(); });
on('tutuCard', () => { ui.modal = { type: 'tutu' }; rerender(); });
on('bagCard', () => { ui.modal = { type: 'bag' }; rerender(); });
on('closeModal', () => { ui.modal = null; rerender(); });
