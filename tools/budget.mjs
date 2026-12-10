// Size budgets (update-spec §7.6, §9). Shared by tests/size.spec.js and tools/release.mjs.
export const TOTAL_MAX = 40 * 1024 * 1024;
export function budget(name) {
  if (/^bg-/.test(name)) return 250_000;
  if (/^(fact|cover|lvl|esc)-/.test(name)) return 180_000;
  if (/^(pz-|word-|icon-|sticker-|foot-|shell-|starfish|app-icon)/.test(name)) return 25_000;
  if (/^fx-/.test(name)) return 70_000;
  if (name.endsWith('.webp')) return 70_000; // characters and monsters
  return 60_000; // old SVG fallbacks
}
