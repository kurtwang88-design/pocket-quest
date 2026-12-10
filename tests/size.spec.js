// Offline size budget (update-spec §9): whole precache under 40 MB, every art file within its §7.6 budget.
import { test, expect } from '@playwright/test';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const sw = readFileSync(join(root, 'sw.js'), 'utf8');
const assets = JSON.parse(/const ASSETS = (\[[\s\S]*?\]);/.exec(sw)[1]).filter((a) => a !== './');

function budget(name) {
  if (/^bg-/.test(name)) return 250_000;
  if (/^(fact|cover|lvl|esc)-/.test(name)) return 180_000;
  if (/^(pz-|word-|icon-|sticker-|foot-|shell-|starfish|app-icon)/.test(name)) return 25_000;
  if (name.endsWith('.webp')) return 70_000; // characters and monsters
  return 60_000; // old SVG fallbacks
}

test('precache stays under 40 MB and nothing in art-src or art-review is shipped', () => {
  let total = 0;
  for (const a of assets) {
    expect(a, 'never ship originals or review pages').not.toMatch(/art-src|art-review|manifest\.json$/);
    total += statSync(join(root, a)).size;
  }
  console.log(`precache: ${assets.length} files, ${(total / 1048576).toFixed(1)} MB`);
  expect(total).toBeLessThan(40 * 1024 * 1024);
});

test('every art file is within its size budget', () => {
  const over = [];
  for (const a of assets.filter((x) => x.startsWith('./art/'))) {
    const name = a.slice(6);
    const size = statSync(join(root, a)).size;
    if (size > budget(name)) over.push(`${name} ${(size / 1000).toFixed(0)} KB > ${budget(name) / 1000} KB`);
  }
  expect(over).toEqual([]);
});
