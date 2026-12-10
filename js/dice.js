// Dice and randomness. Uses crypto.getRandomValues (PRD §11).
// Tests can force results by defining globalThis.__pqForceDice = (kind) => 1..6,
// where kind is 'hero' (hero and Tutu rolls) or 'monster' (monster and app-only rolls).

function randUint32() {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0];
}

export function randInt(n) {
  if (n <= 1) return 0;
  if (typeof globalThis.__pqRandom === 'function') return Math.floor(globalThis.__pqRandom() * n) % n; // seeded (balance sim)
  const limit = Math.floor(0x100000000 / n) * n;
  let x;
  do { x = randUint32(); } while (x >= limit);
  return x % n;
}

export function d6(kind = 'hero') {
  const force = globalThis.__pqForceDice;
  if (typeof force === 'function') {
    const v = force(kind);
    if (v >= 1 && v <= 6) return v;
  }
  return randInt(6) + 1;
}

export function rollPool(n, kind = 'hero') {
  return Array.from({ length: Math.max(0, n) }, () => d6(kind));
}

export const highest = (arr) => (arr && arr.length ? Math.max(...arr) : 0);

export function pick(arr) {
  return arr[randInt(arr.length)];
}
