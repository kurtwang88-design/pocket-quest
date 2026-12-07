// Renders icons/icon.svg to the PNG icons iOS and the manifest need. Run: node tools/make-icons.mjs
import { webkit } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const svgText = readFileSync(join(root, 'icons', 'icon.svg'), 'utf8')
  .replace('<rect width="200" height="200" rx="44"', '<rect width="200" height="200" rx="0"'); // full square; iOS rounds corners itself
const browser = await webkit.launch();
for (const [name, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0;background:#3a9be0">${svgText.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body>`);
  await page.screenshot({ path: join(root, 'icons', name), omitBackground: false });
  await page.close();
}
await browser.close();
console.log('icons written');
