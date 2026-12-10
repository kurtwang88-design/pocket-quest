// Shared app state, persistence and the action registry.
import { loadState, saveState } from './store.js';
import { migrate, SCHEMA } from './migrate.js';

const DEFAULT_SETTINGS = { diceMode: 'app', gmNotesOpen: false, sound: false, textSize: 'm', catchUp: true };

function init() {
  const raw = loadState();
  const s = raw ? migrate(raw) : { schema: SCHEMA, campaigns: {}, facts: [] };
  s.settings = { ...DEFAULT_SETTINGS, ...(s.settings || {}) };
  s.stickers = Array.isArray(s.stickers) ? s.stickers : [];
  s.completed = Array.isArray(s.completed) ? s.completed : [];
  s.run = s.run || null;
  s.screen = s.screen === 'play' && s.run ? 'play' : 'home';
  return s;
}

// S is saved to localStorage after every change (via commit).
export const S = init();

// ui holds screen-only state that does not need saving.
export const ui = { modal: null, draft: null, busy: false, diceN: 2, diceResult: null, offline: null, update: false };

// ctx holds loaded data.
export const ctx = { adv: null, index: null };

let renderFn = () => {};
export function setRender(fn) { renderFn = fn; }

export function save() { saveState(S); }
export function commit() { saveState(S); renderFn(); }
export function rerender() { renderFn(); }

export const actions = {};
export function on(name, fn) { actions[name] = fn; }

export async function fetchJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Could not load ${url}`);
  return r.json();
}

export async function loadIndex() {
  if (!ctx.index) ctx.index = await fetchJSON('data/adventures/index.json');
  return ctx.index;
}

export async function loadAdventure(id) {
  if (ctx.adv && ctx.adv.id === id) return ctx.adv;
  const idx = await loadIndex();
  const entry = idx.adventures.find((a) => a.id === id);
  ctx.adv = await fetchJSON(entry.file);
  return ctx.adv;
}

export function awardSticker(id, adv = ctx.adv) {
  const def = adv && adv.stickers && adv.stickers[id];
  if (!def) return null;
  if (S.run && !S.run.stickers.includes(id)) S.run.stickers.push(id);
  if (!S.stickers.some((s) => s.id === id)) {
    S.stickers.push({ id, name: def.name, emoji: def.emoji, color: def.color, adventure: adv.title, date: new Date().toISOString().slice(0, 10) });
  }
  return def;
}
