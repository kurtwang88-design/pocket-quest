// Rewrites the ASSETS list in sw.js with every file the app serves.
// Run after adding or removing any file: `npm run precache`.
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const include = ['index.html', 'app.js', 'styles.css', 'manifest.webmanifest', 'js', 'data', 'art', 'icons'];
const files = [];
function walk(p) {
  const s = statSync(p);
  if (s.isDirectory()) readdirSync(p).sort().forEach((f) => { if (!f.startsWith('.') && f !== 'manifest.json') walk(join(p, f)); });
  else files.push(relative(root, p).split('\\').join('/'));
}
include.forEach((f) => walk(join(root, f)));
const list = ['./', ...files.map((f) => './' + f)];
const sw = readFileSync(join(root, 'sw.js'), 'utf8');
const out = sw.replace(/\/\/ ASSETS-START[\s\S]*\/\/ ASSETS-END/, `// ASSETS-START\nconst ASSETS = ${JSON.stringify(list, null, 2)};\n// ASSETS-END`);
writeFileSync(join(root, 'sw.js'), out);
console.log(`sw.js: ${list.length} assets`);
