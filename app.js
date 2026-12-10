// Pocket Quest entry point: rendering, events, offline status and updates.
import { S, ui, ctx, actions, setRender, commit, rerender, loadAdventure, loadIndex } from './js/core.js';
import { homeView, setupView, stickersView, settingsView, creditsView, modalView } from './js/screens.js';
import { playView } from './js/play.js';
import { setSound, initSpeech, keepAwake } from './js/fx.js';

const app = document.getElementById('app');
const overlay = document.getElementById('overlay');

// Missing WebP art → old SVG fallback → hide (never a broken-image icon).
import { artFallback } from './js/classes.js';
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement)) return;
  const fb = img.dataset.fb ? '' : artFallback(img.getAttribute('src'));
  if (fb) { img.dataset.fb = '1'; img.src = fb; } else img.style.visibility = 'hidden';
}, true);

function render() {
  setSound(S.settings.sound);
  document.documentElement.dataset.text = S.settings.textSize;
  let html = '';
  if (S.screen === 'play') {
    if (!S.run) { S.screen = 'home'; return render(); }
    if (!ctx.adv || ctx.adv.id !== S.run.advId) {
      app.innerHTML = '<div class="loading">Loading adventure…</div>';
      loadAdventure(S.run.advId).then(render).catch((e) => { app.innerHTML = `<div class="loading">Could not load the adventure. ${e.message}</div>`; });
      return;
    }
    html = playView();
  } else if (S.screen === 'setup' && ui.draft) html = setupView();
  else if (S.screen === 'stickers') html = stickersView();
  else if (S.screen === 'settings') html = settingsView();
  else if (S.screen === 'credits') html = creditsView();
  else { S.screen = 'home'; html = homeView(); }
  app.innerHTML = html + (ui.update ? '<button class="update-bar" data-act="applyUpdate">Update available — tap to refresh</button>' : '');
  overlay.innerHTML = modalView();
  app.dataset.screen = S.screen;
  keepAwake(S.screen === 'play');
}
setRender(render);

// ---------- events ----------

function handle(el, name) {
  const fn = actions[name];
  if (!fn) return;
  try {
    const out = fn(el.dataset, el);
    if (out && out.catch) out.catch((e) => console.error(e));
  } catch (e) {
    console.error(e);
  }
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  handle(el, el.dataset.act);
});

// Long-press ("hold") buttons, used for the GM's hidden scene skip.
let holdTimer = null;
let holdEl = null;
function cancelHold() {
  clearTimeout(holdTimer);
  if (holdEl) holdEl.classList.remove('holding');
  holdEl = null;
}
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('[data-hold]');
  if (!el) return;
  holdEl = el;
  el.classList.add('holding');
  holdTimer = setTimeout(() => { const n = el.dataset.hold; cancelHold(); handle(el, n); }, 900);
});
['pointerup', 'pointercancel'].forEach((t) => document.addEventListener(t, cancelHold, true));
document.addEventListener('pointerleave', (e) => { if (e.target === holdEl) cancelHold(); }, true);
document.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-hold]')) e.preventDefault(); });

// ---------- offline readiness and updates ----------

function askStatus(sw) {
  return new Promise((resolve) => {
    const ch = new MessageChannel();
    const t = setTimeout(() => resolve(null), 3000);
    ch.port1.onmessage = (ev) => { clearTimeout(t); resolve(ev.data); };
    sw.postMessage({ type: 'status' }, [ch.port2]);
  });
}

async function watchOffline() {
  if (!('serviceWorker' in navigator)) { ui.offline = 'unsupported'; rerender(); return; }
  try {
    const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
    const onWaiting = () => { if (navigator.serviceWorker.controller) { ui.update = true; rerender(); } };
    if (reg.waiting) onWaiting();
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      if (nw) nw.addEventListener('statechange', () => { if (nw.state === 'installed') onWaiting(); });
    });
    actions.applyUpdate = () => {
      const w = reg.waiting;
      if (w) w.postMessage({ type: 'skipWaiting' });
      else location.reload();
    };
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (ui.update && !reloading) { reloading = true; location.reload(); }
    });
    await navigator.serviceWorker.ready;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    // Ask the worker to fill in pictures a few at a time; "Ready offline ✓" only once every file is cached.
    for (let fails = 0; fails < 40;) {
      const sw = reg.active;
      const st = sw ? await askStatus(sw) : null;
      if (st && st.ready) { ui.offline = true; ui.progress = null; if (S.screen === 'home') rerender(); break; }
      if (st) {
        const was = ui.progress && ui.progress.cached;
        ui.progress = st;
        if (st.cached === was) fails++; else fails = 0;
        // Update the badge text in place: a full re-render would swallow taps on the home screen.
        const badge = document.querySelector('[data-testid=offline-badge] .badge');
        if (badge && st.artTotal) badge.textContent = `Downloading pictures ${st.artCached}/${st.artTotal}…`;
      } else fails++;
      await new Promise((r) => setTimeout(r, navigator.onLine ? 400 : 3000));
    }
    // Check for a new version now and then while online.
    setInterval(() => { if (navigator.onLine) reg.update().catch(() => {}); }, 30 * 60 * 1000);
    if (navigator.onLine) reg.update().catch(() => {});
  } catch (e) {
    console.warn('Service worker failed', e);
    ui.offline = false;
    rerender();
  }
}

// ---------- start ----------
initSpeech(() => { if (S.screen === 'play') render(); });
(async () => {
  try {
    await loadIndex();
    if (S.screen === 'play' && S.run) await loadAdventure(S.run.advId);
  } catch (e) { console.error(e); }
  render();
  watchOffline();
})();

// Test hook: lets Playwright read state.
window.__pq = { S, ui, ctx, commit, render };
