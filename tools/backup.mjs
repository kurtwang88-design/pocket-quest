// npm run backup (update-spec §12): copy the art originals, review pages and Recraft log
// (all kept off GitHub) into a dated folder in iCloud Drive. Run after every art batch.
// Override the place with PQ_BACKUP_DIR=/some/private/folder.
import { cpSync, existsSync, mkdirSync, statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const base = process.env.PQ_BACKUP_DIR || join(homedir(), 'Library/Mobile Documents/com~apple~CloudDocs/Pocket Quest backup');
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const dest = join(base, stamp);
if (!existsSync(join(base, '..'))) { console.error(`Backup place not found: ${base}. Is iCloud Drive on? Or set PQ_BACKUP_DIR.`); process.exit(1); }
mkdirSync(dest, { recursive: true });
const size = (p) => (statSync(p).isDirectory() ? readdirSync(p).reduce((n, f) => n + size(join(p, f)), 0) : statSync(p).size);
let total = 0;
for (const p of ['art-src', 'art-review', 'art/manifest.json']) {
  const src = join(root, p);
  if (!existsSync(src)) { console.log(`skip ${p} (not found)`); continue; }
  cpSync(src, join(dest, p), { recursive: true });
  const s = size(src); total += s;
  console.log(`✓ ${p} (${(s / 1048576).toFixed(1)} MB)`);
}
console.log(`Backed up ${(total / 1048576).toFixed(1)} MB to ${dest}`);
