// npm run release (update-spec §12): one command instead of the manual release steps.
// Runs every check, regenerates credits.json and the precache list, sets CACHE_VERSION from
// package.json "version", updates the first-download note, and prints a summary.
// Refuses to finish if any step fails. Commit and push stay manual.
//   npm run release            do it
//   npm run release -- --check  change nothing; fail if anything is stale or the version wasn't bumped
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { budget, TOTAL_MAX } from './budget.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const check = process.argv.includes('--check');
const R = (p) => readFileSync(join(root, p), 'utf8');
const summary = [];
let failed = false;

function step(name, fn) {
  try {
    const out = fn();
    summary.push(`✓ ${name}${out ? ` — ${out}` : ''}`);
  } catch (e) {
    failed = true;
    summary.push(`✗ ${name} — ${String(e.message || e).trim().split('\n').slice(-6).join('\n    ')}`);
  }
}
const node = (...args) => execFileSync(process.execPath, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const run = (...args) => { try { return node(...args); } catch (e) { throw new Error((e.stdout || '') + (e.stderr || '')); } };

// 1. version
const pkg = JSON.parse(R('package.json'));
const [maj, min, pat] = String(pkg.version || '0.0.0').split('.').map(Number);
const VERSION = `pq-v${maj}.${min}${pat ? `.${pat}` : ''}`;
const swNow = R('sw.js');
const current = /const CACHE_VERSION = '([^']+)'/.exec(swNow)[1];
let released = null;
try { released = /const CACHE_VERSION = '([^']+)'/.exec(execFileSync('git', ['show', 'HEAD:sw.js'], { cwd: root, encoding: 'utf8' }))[1]; } catch { /* no git */ }
step(`version ${VERSION}`, () => {
  if (released && released === VERSION) throw new Error(`CACHE_VERSION ${VERSION} is already released (HEAD). Bump "version" in package.json.`);
  if (check && current !== VERSION) throw new Error(`sw.js has ${current}, package.json says ${VERSION}: run npm run release`);
  return released ? `was ${released}` : '';
});

// 2. content and art checks
step('adventures', () => {
  const files = readdirSync(join(root, 'data/adventures')).filter((f) => f.endsWith('.json') && f !== 'index.json');
  const idx = JSON.parse(R('data/adventures/index.json'));
  for (const a of idx.adventures) if (!files.includes(a.file.split('/').pop())) throw new Error(`index.json lists missing ${a.file}`);
  let scenes = 0;
  for (const f of files) { const out = run('tools/check-adventure.mjs', `data/adventures/${f}`); scenes += Number(/(\d+) scenes/.exec(out)[1]); }
  return `${files.length} adventures, ${scenes} scenes`;
});
step('unit tests', () => { const out = (() => { try { return execFileSync(process.execPath, ['--test', 'unit/'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { throw new Error(e.stdout || e.message); } })(); return `${/pass (\d+)/.exec(out)[1]} passed`; });

// 3. credits and precache
step('credits.json', () => (check ? run('tools/make-credits.mjs', '--check') : run('tools/make-credits.mjs')).trim());
step('precache list', () => {
  if (!check) return run('tools/update-precache.mjs').trim();
  const before = R('sw.js');
  run('tools/update-precache.mjs');
  const after = R('sw.js');
  writeFileSync(join(root, 'sw.js'), before);
  if (before !== after) throw new Error('sw.js ASSETS list is stale: run npm run release');
  return 'up to date';
});
step('art (strict)', () => run('tools/check-art.mjs', '--strict').trim().split('\n').pop());

// 4. size budget and the first-download note
const assets = () => JSON.parse(/const ASSETS = (\[[\s\S]*?\]);/.exec(R('sw.js'))[1]).filter((a) => a !== './');
const totalBytes = () => assets().reduce((n, a) => n + statSync(join(root, a)).size, 0);
let mb = 0;
step('size budget', () => {
  const over = assets().filter((a) => a.startsWith('./art/')).map((a) => [a.slice(6), statSync(join(root, a)).size]).filter(([n, s]) => s > budget(n));
  if (over.length) throw new Error(over.map(([n, s]) => `${n} ${(s / 1000).toFixed(0)} KB > ${budget(n) / 1000} KB`).join('\n'));
  const t = totalBytes();
  if (t > TOTAL_MAX) throw new Error(`precache ${(t / 1048576).toFixed(1)} MB > 40 MB`);
  mb = Math.max(1, Math.ceil(t / 1048576));
  return `${assets().length} files, ${(t / 1048576).toFixed(1)} MB`;
});

if (!failed && !check) {
  step('write CACHE_VERSION and js/version.js', () => {
    writeFileSync(join(root, 'sw.js'), R('sw.js').replace(/const CACHE_VERSION = '[^']+'/, `const CACHE_VERSION = '${VERSION}'`));
    writeFileSync(join(root, 'js/version.js'), `// Written by \`npm run release\` (tools/release.mjs): do not edit by hand.\nexport const VERSION = '${VERSION}';\nexport const DOWNLOAD_MB = ${mb};\n`);
    return `first-download note: about ${mb} MB`;
  });
} else if (check) {
  step('js/version.js', () => {
    const v = R('js/version.js');
    if (!v.includes(`'${VERSION}'`)) throw new Error('js/version.js is stale: run npm run release');
    if (!v.includes(`DOWNLOAD_MB = ${mb};`)) throw new Error(`first-download note is stale (should be ${mb} MB): run npm run release`);
    return 'up to date';
  });
}

console.log(`\nPocket Quest release ${check ? 'check' : ''} · ${VERSION}\n${'─'.repeat(40)}\n${summary.join('\n')}\n${'─'.repeat(40)}`);
if (failed) { console.log('RELEASE STOPPED: fix the ✗ above and run it again.'); process.exit(1); }
console.log(check ? 'Everything is up to date.' : 'Ready. Next (by hand): run the Playwright suite, commit, push.');
