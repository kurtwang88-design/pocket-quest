// Sound effects synthesised with WebAudio (no audio files), speech, and wake lock.

let ctx = null;
let enabled = false;

export function setSound(on) { enabled = !!on; }

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, type = 'sine', vol = 0.15, slideTo = null) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(start, dur, vol = 0.12) {
  const c = ac();
  if (!c) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = c.createBufferSource();
  const g = c.createGain();
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1800;
  s.buffer = buf;
  g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination);
  s.start(c.currentTime + start);
}

export const sfx = {
  rattle() { if (!enabled) return; for (let i = 0; i < 6; i++) noise(i * 0.08, 0.05, 0.2); },
  hit() { if (!enabled) return; tone(220, 0, 0.25, 'square', 0.12, 110); noise(0, 0.12, 0.25); },
  miss() { if (!enabled) return; tone(600, 0, 0.3, 'sine', 0.1, 300); },
  sparkle() { if (!enabled) return; [880, 1175, 1480, 1760].forEach((f, i) => tone(f, i * 0.07, 0.3, 'triangle', 0.08)); },
  win() { if (!enabled) return; [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.12, 0.35, 'triangle', 0.12)); },
  tap() { if (!enabled) return; tone(700, 0, 0.06, 'sine', 0.05); },
};

// ---------- speech ----------
let voice = null;
function findVoice() {
  if (!('speechSynthesis' in window)) return null;
  const vs = speechSynthesis.getVoices() || [];
  // Prefer local (offline) English voices.
  const en = vs.filter((v) => /^en[-_]/i.test(v.lang) || v.lang === 'en');
  voice = en.find((v) => v.localService && /en[-_](US|GB|AU)/i.test(v.lang)) || en.find((v) => v.localService) || en[0] || null;
  return voice;
}
export function initSpeech(onChange) {
  if (!('speechSynthesis' in window)) return;
  findVoice();
  speechSynthesis.addEventListener?.('voiceschanged', () => { findVoice(); onChange && onChange(); });
}
export const canSpeak = () => !!(voice || findVoice());
export function speak(text, rate = 0.8) {
  if (!canSpeak()) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = rate;
  speechSynthesis.speak(u);
}

// ---------- wake lock ----------
let lock = null;
let wantLock = false;
export async function keepAwake(on) {
  wantLock = on;
  try {
    if (on && !lock && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } else if (!on && lock) {
      await lock.release();
      lock = null;
    }
  } catch (e) { lock = null; }
}
document.addEventListener('visibilitychange', () => { if (wantLock && document.visibilityState === 'visible') keepAwake(true); });
