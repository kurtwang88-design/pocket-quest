// Save migration (update-spec §1.10). S.schema starts at 4 (pq-v4.x saves had no schema).
// Each step takes the state from schema N to N+1. Pure data, so the unit tests can run it in Node.

export const SCHEMA = 5; // 5 = pq-v4.2: one team bag per adventure

const STEPS = {
  // v4 → v4.2: the team bag lives in run.teamItem; heroes no longer carry items.
  4(s) {
    const r = s.run;
    if (r) {
      if (!('teamItem' in r)) {
        const first = (r.party || []).find((h) => h && h.item);
        r.teamItem = first ? first.item : null;
        r.teamItemUsed = false;
      }
      (r.party || []).forEach((h) => { delete h.item; });
      // Fill v4 fields an older save may lack (fixes "older save lacks coins or gear").
      if (typeof r.coins !== 'number') r.coins = 0;
      if (!r.grants || typeof r.grants !== 'object') r.grants = {};
      if (!r.allies || typeof r.allies !== 'object') r.allies = {};
      if (!Array.isArray(r.buddies)) r.buddies = [];
      if (!Array.isArray(r.levelsDone)) r.levelsDone = [];
      if (!Array.isArray(r.effectsDone)) r.effectsDone = [];
      if (!Array.isArray(r.stickers)) r.stickers = [];
      if (!Array.isArray(r.tutuLinesUsed)) r.tutuLinesUsed = [];
      if (!r.flags || typeof r.flags !== 'object') r.flags = {};
      if (!r.tutu) r.tutu = { dmg: 0 };
      if (!r.sub || typeof r.sub !== 'object') r.sub = {};
      // A v4 pack-your-bag scene half-done (one pick per hero) restarts as one team pick.
      if (r.sub && 'hero' in r.sub && r.fight == null) delete r.sub.hero;
    }
    if (!s.campaigns || typeof s.campaigns !== 'object') s.campaigns = {};
    if (!Array.isArray(s.facts)) s.facts = [];
  },
};

export function migrate(s) {
  if (!s || typeof s !== 'object') return s;
  let v = typeof s.schema === 'number' ? s.schema : 4;
  while (v < SCHEMA) {
    if (STEPS[v]) STEPS[v](s);
    v += 1;
  }
  s.schema = SCHEMA;
  return s;
}
