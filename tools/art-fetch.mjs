// Download a generated image into art-src/ and log it in art/manifest.json (update-spec §7.6).
// Usage: node tools/art-fetch.mjs <id> <url> <credits> <model> [subdir] [--approved] [--note "..."]
// The prompt is read from tools/art-plan.json when the id is there.
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const [id, url, credits, model, subdir = ''] = process.argv.slice(2);
const approved = process.argv.includes('--approved');
const noteIx = process.argv.indexOf('--note');
const note = noteIx > 0 ? process.argv[noteIx + 1] : undefined;
if (!id || !url) { console.error('usage: art-fetch <id> <url> <credits> <model> [subdir]'); process.exit(1); }

const res = await fetch(url);
if (!res.ok) throw new Error(`download failed ${res.status}`);
const buf = Buffer.from(await res.arrayBuffer());
const dir = join(root, 'art-src', subdir);
await mkdir(dir, { recursive: true });
const ext = buf.subarray(0, 4).toString() === 'RIFF' ? 'webp' : buf[0] === 0x89 ? 'png' : 'jpg';
const file = join(dir, `${id}.${ext}`);
await writeFile(file, buf);

let plan = [];
try { plan = JSON.parse(await readFile(join(root, 'tools/art-plan.json'), 'utf8')).assets || []; } catch {}
const entry = plan.find((a) => a.id === id);

// Simple lock so several batches can log at the same time without losing entries.
import { mkdir as mk, rmdir } from 'node:fs/promises';
const lock = join(root, 'art/.manifest.lock');
for (let i = 0; ; i++) {
  try { await mk(lock); break; } catch { if (i > 200) throw new Error('manifest lock stuck: remove art/.manifest.lock'); await new Promise((r) => setTimeout(r, 50)); }
}
const mPath = join(root, 'art/manifest.json');
let manifest = { assets: [] };
try { manifest = JSON.parse(await readFile(mPath, 'utf8')); } catch {}
let m = manifest.assets.find((a) => a.id === id);
if (!m) { m = { id, attempts: 0, credits: 0 }; manifest.assets.push(m); }
m.attempts += 1;
m.credits += Number(credits || 0);
m.model = model;
m.sourceUrl = url;
m.src = `art-src/${subdir ? subdir + '/' : ''}${id}.${ext}`;
if (entry) m.prompt = entry.prompt;
m.approved = approved;
if (note) (m.notes ||= []).push(note);
manifest.totalCredits = manifest.assets.reduce((s, a) => s + a.credits, 0);
await writeFile(mPath, JSON.stringify(manifest, null, 2) + '\n');
await rmdir(lock);
console.log(`${m.src}  (${buf.length >> 10} KB)  total credits ${manifest.totalCredits}`);
