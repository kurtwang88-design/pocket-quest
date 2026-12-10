// Small rendering helpers shared by every screen.
import { highest } from './dice.js';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Very small markup: **bold**, *italic*. Everything else is escaped.
export function md(s) {
  return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');
}

const PIPS = { 1: [5], 2: [3, 7], 3: [3, 5, 7], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };

export function die(v, { glow = false, cls = '' } = {}) {
  const cells = Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[v] && PIPS[v].includes(i + 1) ? 'pip' : ''}"></i>`).join('');
  return `<span class="die ${glow ? 'glow' : ''} ${cls}" data-v="${v}" aria-label="${v}">${cells}</span>`;
}

export function diceRow(arr, { glowHighest = true, cls = '' } = {}) {
  const hi = highest(arr);
  let glowed = false;
  return `<div class="dice-row ${cls}">${arr.map((v) => {
    const g = glowHighest && !glowed && v === hi;
    if (g) glowed = true;
    return die(v, { glow: g });
  }).join('')}</div>`;
}

// Health as hearts (update-spec §8.1.6): full hearts left, white hearts lost; the word is small, for the GM.
export function boxes(dmg, labels, max = 3) {
  const word = dmg > 0 && labels ? labels[Math.min(dmg, max) - 1] : '';
  return `<span class="boxes hearts" aria-label="${max - dmg} of ${max} health">${Array.from({ length: max }, (_, i) =>
    `<span class="box ${i >= max - dmg ? 'full' : ''}">${i >= max - dmg ? '🤍' : '❤️'}</span>`).join('')}${word ? `<small class="hp-word">${esc(word)}</small>` : ''}</span>`;
}

export function monsterBoxes(hp, max) {
  return `<span class="boxes mbox hearts" aria-label="${hp} of ${max} health">${Array.from({ length: max }, (_, i) =>
    `<span class="box ${i < hp ? 'hp' : 'lost'}">${i < hp ? '❤️' : '🤍'}</span>`).join('')}</span>`;
}

export function poolIcons(stats) {
  const icons = { melee: '⚔️', ranged: '🏹', magic: '✨', armor: '🛡️' };
  return Object.entries(icons).filter(([k]) => stats[k] > 0)
    .map(([k, ic]) => `<span class="pool">${ic}×${stats[k]}</span>`).join('');
}

let toastTimer;
export function toast(msg) {
  const el = document.getElementById('toast') || Object.assign(document.createElement('div'), { id: 'toast' });
  if (!el.parentNode) document.body.appendChild(el);
  el.textContent = msg;
  el.className = 'show';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 2600);
}

export function sparkle(caption = 'GM Magic!') {
  const el = document.createElement('div');
  el.className = 'sparkle-fx';
  const stars = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2;
    const r = 90 + (i % 3) * 40;
    return `<span style="--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r}px;--d:${(i % 5) * 60}ms">${i % 2 ? '✨' : '⭐'}</span>`;
  }).join('');
  el.innerHTML = `<div class="sparkle-cap">${esc(caption)}</div>${stars}`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1600);
}

export function shake() {
  const el = document.getElementById('app');
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

// Sticker medal: the 3D sticker picture sits over the emoji, so the emoji shows if the picture is missing.
export function medal(st, id, cls = '') {
  return `<div class="medal ${cls}" style="--c:${st.color}"><span>${st.emoji}</span>${id ? `<img class="medal-art" src="art/sticker-${id}.webp" alt="">` : ''}</div>`;
}
