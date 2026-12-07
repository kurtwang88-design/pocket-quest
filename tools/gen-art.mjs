// Generates all original SVG art into art/ (PRD §10). Run: `npm run art`.
// Characters are drawn in a 200×200 box and reused inside scene illustrations.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'art');
mkdirSync(out, { recursive: true });
const INK = '#2b2d42';
const S = `stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
const s3 = `stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"`;

const svg = (vb, body, bg = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${bg}${body}</svg>\n`;
const place = (inner, x, y, scale = 1, flip = false) =>
  `<g transform="translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})${flip ? ' translate(-200 0)' : ''}">${inner}</g>`;
function write(name, content) { writeFileSync(join(out, name), content); }

// ---------- faces ----------
const eyes = (y = 100, dx = 18, cx = 100) => `
  <ellipse cx="${cx - dx}" cy="${y}" rx="7" ry="9" fill="${INK}"/><ellipse cx="${cx + dx}" cy="${y}" rx="7" ry="9" fill="${INK}"/>
  <circle cx="${cx - dx + 2.5}" cy="${y - 3}" r="2.6" fill="#fff"/><circle cx="${cx + dx + 2.5}" cy="${y - 3}" r="2.6" fill="#fff"/>`;
const smile = (y = 118, cx = 100, w = 14) => `<path d="M${cx - w} ${y} Q${cx} ${y + 14} ${cx + w} ${y}" fill="none" ${S}/>`;
const cheeks = (y = 114, dx = 32, cx = 100) => `<ellipse cx="${cx - dx}" cy="${y}" rx="8" ry="5" fill="#ff8f8f" opacity=".55"/><ellipse cx="${cx + dx}" cy="${y}" rx="8" ry="5" fill="#ff8f8f" opacity=".55"/>`;

// ---------- heroes ----------
const LOOKS = {
  knight: [
    { skin: '#f6cfa8', hair: '#6b3e1f', style: 'short', outfit: '#3a8ee6', trim: '#ffc93c', bg: '#dcefff' },
    { skin: '#a8714a', hair: '#1f1a17', style: 'long', outfit: '#e8505b', trim: '#ffc93c', bg: '#ffe3df' },
  ],
  archer: [
    { skin: '#e8b48c', hair: '#c9772e', style: 'long', outfit: '#4cb860', trim: '#8a5a2b', bg: '#e1f6e4' },
    { skin: '#7a4b2e', hair: '#1f1a17', style: 'curly', outfit: '#20a39e', trim: '#8a5a2b', bg: '#d9f4f2' },
  ],
  healer: [
    { skin: '#f3c9a2', hair: '#f0c75e', style: 'buns', outfit: '#ffffff', trim: '#4cb860', bg: '#eaf8e8' },
    { skin: '#c58c5c', hair: '#3b2416', style: 'short', outfit: '#ffd25e', trim: '#4cb860', bg: '#fff3cf' },
  ],
  wizard: [
    { skin: '#f6d2b4', hair: '#2b2118', style: 'long', outfit: '#7b6cf6', trim: '#ffc93c', bg: '#ece9ff' },
    { skin: '#9a623d', hair: '#e8e2d6', style: 'curly', outfit: '#ff8a3d', trim: '#3a8ee6', bg: '#ffe9d6' },
  ],
};

function hairBack(l) {
  if (l.style === 'long') return `<path d="M52 92 Q48 170 74 178 L126 178 Q152 170 148 92 Z" fill="${l.hair}" ${S}/>`;
  if (l.style === 'curly') return `<g fill="${l.hair}" ${S}>${[[58, 90], [142, 90], [52, 118], [148, 118], [62, 142], [138, 142]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="18"/>`).join('')}</g>`;
  if (l.style === 'buns') return `<g fill="${l.hair}" ${S}><circle cx="56" cy="64" r="18"/><circle cx="144" cy="64" r="18"/></g>`;
  return '';
}
function hairFront(l) {
  if (l.style === 'curly') return `<g fill="${l.hair}" ${S}>${[[70, 66], [92, 56], [116, 57], [136, 68], [80, 74]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="16"/>`).join('')}</g>`;
  return `<path d="M58 96 Q56 52 100 50 Q146 52 142 96 Q128 76 104 72 Q90 84 70 82 Q62 88 58 96 Z" fill="${l.hair}" ${S}/>`;
}
function heroBody(cls, l) {
  const cape = cls === 'knight' ? `<path d="M62 150 L44 200 L156 200 L138 150 Z" fill="${l.trim}" ${S}/>` : '';
  const body = `<path d="M56 200 Q58 150 100 146 Q142 150 144 200 Z" fill="${l.outfit}" ${S}/>`;
  const belt = `<rect x="66" y="180" width="68" height="10" rx="4" fill="${l.trim}" ${s3}/>`;
  return cape + body + belt;
}
function headwear(cls, l) {
  if (cls === 'knight') return `<path d="M60 74 Q100 34 140 74 L140 80 L60 80 Z" fill="#c9d3dd" ${S}/><rect x="94" y="30" width="12" height="20" rx="5" fill="${l.trim}" ${s3}/>`;
  if (cls === 'archer') return `<path d="M54 100 Q50 40 100 38 Q150 40 146 100 Q140 66 100 64 Q60 66 54 100 Z" fill="${l.outfit}" ${S}/><path d="M138 58 L170 34" ${S}/><path d="M164 30 L176 30 L172 42" fill="#ff8a3d" ${s3}/>`;
  if (cls === 'healer') return `<path d="M62 66 Q100 48 138 66" fill="none" stroke="${l.trim}" stroke-width="8" stroke-linecap="round"/>${[70, 88, 106, 124].map((x, i) => `<ellipse cx="${x + 4}" cy="${58 - (i % 2) * 4}" rx="8" ry="5" fill="#7fd48b" ${s3} transform="rotate(-25 ${x + 4} 58)"/>`).join('')}`;
  if (cls === 'wizard') return `<path d="M48 80 Q100 92 152 80 L120 70 L104 4 Q96 30 80 70 Z" fill="${l.outfit}" ${S}/><path d="M48 80 Q100 94 152 80" fill="none" stroke="${l.trim}" stroke-width="7"/><path d="M100 30 l4 9 10 1 -8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 10 -1z" fill="#ffc93c" stroke="${INK}" stroke-width="2.5"/>`;
  return '';
}
function prop(cls, l) {
  if (cls === 'knight') return `<g><path d="M150 140 L186 140 L186 168 Q186 190 168 198 Q150 190 150 168 Z" fill="${l.outfit}" ${S}/><path d="M168 146 L168 190 M156 160 L180 160" stroke="${l.trim}" stroke-width="6" stroke-linecap="round"/></g>`;
  if (cls === 'archer') return `<path d="M24 120 Q4 160 24 200" fill="none" stroke="#8a5a2b" stroke-width="8" stroke-linecap="round"/><path d="M24 120 L24 200" stroke="${INK}" stroke-width="2"/>`;
  if (cls === 'healer') return `<path d="M170 110 L170 200" stroke="#8a5a2b" stroke-width="9" stroke-linecap="round"/><circle cx="170" cy="104" r="14" fill="#9be7a5" ${s3}/><path d="M170 96 v16 M162 104 h16" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`;
  if (cls === 'wizard') return `<path d="M30 116 L30 200" stroke="#8a5a2b" stroke-width="8" stroke-linecap="round"/><circle cx="30" cy="108" r="13" fill="#9fd8ff" ${s3}/><path d="M18 92 l3 5 M42 92 l-3 5 M30 86 v6" stroke="#ffc93c" stroke-width="3" stroke-linecap="round"/>`;
  return '';
}
function hero(cls, look, withBg = true) {
  const l = LOOKS[cls][look - 1];
  return `${withBg ? `<circle cx="100" cy="100" r="100" fill="${l.bg}"/>` : ''}
  ${hairBack(l)}${heroBody(cls, l)}
  <rect x="88" y="132" width="24" height="18" fill="${l.skin}" ${s3}/>
  <ellipse cx="100" cy="98" rx="44" ry="46" fill="${l.skin}" ${S}/>
  ${hairFront(l)}${headwear(cls, l)}${eyes(100)}${cheeks()}${smile(118)}${prop(cls, l)}`;
}

// ---------- Tutu (black-and-tan Shiba-style dog) ----------
function tutu(glow = false) {
  const tan = '#d9944a', black = '#2b2422', cream = '#fbe8cc';
  return `${glow ? `<circle cx="100" cy="108" r="96" fill="url(#tg)"/><defs><radialGradient id="tg"><stop offset="0" stop-color="#fff3a8" stop-opacity=".95"/><stop offset=".7" stop-color="#ffd84d" stop-opacity=".35"/><stop offset="1" stop-color="#ffd84d" stop-opacity="0"/></radialGradient></defs>` : ''}
  <path d="M150 150 Q196 140 180 102 Q170 82 152 96 Q170 104 160 124 Q150 136 138 136 Z" fill="${tan}" ${S}/>
  <path d="M164 104 Q176 112 168 124" fill="none" stroke="${black}" stroke-width="6" stroke-linecap="round"/>
  <path d="M58 196 Q50 140 100 130 Q150 140 142 196 Z" fill="${tan}" ${S}/>
  <path d="M78 196 Q76 152 100 146 Q124 152 122 196 Z" fill="${cream}"/>
  <path d="M46 70 L40 18 L84 50 Z" fill="${black}" ${S}/><path d="M154 70 L160 18 L116 50 Z" fill="${black}" ${S}/>
  <path d="M51 58 L48 32 L72 50 Z" fill="${tan}"/><path d="M149 58 L152 32 L128 50 Z" fill="${tan}"/>
  <path d="M42 96 Q40 44 100 42 Q160 44 158 96 Q156 140 100 142 Q44 140 42 96 Z" fill="${black}" ${S}/>
  <path d="M50 104 Q60 82 82 92 Q92 70 100 70 Q108 70 118 92 Q140 82 150 104 Q148 138 100 140 Q52 138 50 104 Z" fill="${tan}"/>
  <path d="M66 112 Q74 96 100 96 Q126 96 134 112 Q132 136 100 138 Q68 136 66 112 Z" fill="${cream}"/>
  <ellipse cx="76" cy="84" rx="6" ry="4" fill="${tan}"/><ellipse cx="124" cy="84" rx="6" ry="4" fill="${tan}"/>
  <ellipse cx="78" cy="98" rx="6.5" ry="7.5" fill="${INK}"/><ellipse cx="122" cy="98" rx="6.5" ry="7.5" fill="${INK}"/>
  <circle cx="80" cy="95" r="2.2" fill="#fff"/><circle cx="124" cy="95" r="2.2" fill="#fff"/>
  <ellipse cx="100" cy="110" rx="9" ry="6" fill="${INK}"/>
  <path d="M86 118 Q100 136 114 118 Z" fill="#c2354a" ${s3}/><path d="M94 126 Q100 138 106 126 Z" fill="#ff8aa0"/>
  <path d="M82 116 Q90 122 100 116 Q110 122 118 116" fill="none" ${s3}/>
  <ellipse cx="80" cy="190" rx="14" ry="8" fill="${cream}" ${s3}/><ellipse cx="120" cy="190" rx="14" ry="8" fill="${cream}" ${s3}/>`;
}

// ---------- Pip (baby dragon) ----------
function pip() {
  const blue = '#6ec3f2', belly = '#d9f2ff';
  return `<path d="M144 164 Q184 168 176 140 Q172 128 162 136" fill="none" stroke="${blue}" stroke-width="12" stroke-linecap="round"/><path d="M144 164 Q184 168 176 140 Q172 128 162 136" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".6"/>
  <path d="M44 104 Q14 84 22 120 Q30 112 40 122 Z" fill="#8fd3f7" ${S}/><path d="M156 104 Q186 84 178 120 Q170 112 160 122 Z" fill="#8fd3f7" ${S}/>
  <ellipse cx="100" cy="140" rx="58" ry="52" fill="${blue}" ${S}/>
  <ellipse cx="100" cy="152" rx="34" ry="32" fill="${belly}"/>
  <path d="M86 140 h28 M84 154 h32 M88 168 h24" stroke="#a8d8f0" stroke-width="3"/>
  <path d="M72 44 L64 24 L84 38 Z M128 44 L136 24 L116 38 Z" fill="#ffd25e" ${s3}/>
  <ellipse cx="100" cy="76" rx="50" ry="42" fill="${blue}" ${S}/>
  <path d="M92 34 l8 -10 8 10 Z" fill="#ffd25e" ${s3}/>
  <ellipse cx="80" cy="74" rx="12" ry="14" fill="#fff" ${s3}/><ellipse cx="120" cy="74" rx="12" ry="14" fill="#fff" ${s3}/>
  <circle cx="82" cy="77" r="7" fill="${INK}"/><circle cx="122" cy="77" r="7" fill="${INK}"/><circle cx="84" cy="74" r="2.5" fill="#fff"/><circle cx="124" cy="74" r="2.5" fill="#fff"/>
  <circle cx="92" cy="96" r="2.5" fill="${INK}"/><circle cx="108" cy="96" r="2.5" fill="${INK}"/>
  <path d="M88 104 Q100 112 112 104" fill="none" ${s3}/>${cheeks(96, 36)}
  <ellipse cx="74" cy="186" rx="14" ry="8" fill="${blue}" ${s3}/><ellipse cx="126" cy="186" rx="14" ry="8" fill="${blue}" ${s3}/>`;
}

// ---------- monsters ----------
const goblinHead = (skin = '#8fcf6a', extra = '', nose = 10) => `
  <path d="M40 92 L4 70 L44 110 Z M160 92 L196 70 L156 110 Z" fill="${skin}" ${S}/>
  <ellipse cx="100" cy="100" rx="58" ry="50" fill="${skin}" ${S}/>
  ${eyes(92, 22)}<ellipse cx="100" cy="112" rx="${nose}" ry="${nose * 0.8}" fill="#6fb04f" ${s3}/>
  <path d="M76 128 Q100 144 124 128" fill="none" ${S}/><path d="M86 132 l4 7 4 -6 M110 132 l-4 7 -4 -6" fill="#fff" stroke="${INK}" stroke-width="2"/>${extra}`;

function bat() {
  return `<path d="M76 96 Q40 50 6 76 Q22 84 18 100 Q36 92 42 112 Q56 100 76 116 Z" fill="#5fa84a" ${S}/>
  <path d="M124 96 Q160 50 194 76 Q178 84 182 100 Q164 92 158 112 Q144 100 124 116 Z" fill="#5fa84a" ${S}/>
  <path d="M30 80 L50 100 M170 80 L150 100" stroke="#3f7d31" stroke-width="3"/>
  <path d="M72 70 L66 44 L88 62 Z M128 70 L134 44 L112 62 Z" fill="#7a5a8c" ${S}/>
  <ellipse cx="100" cy="104" rx="38" ry="40" fill="#8f6aa3" ${S}/>
  <ellipse cx="86" cy="96" rx="11" ry="12" fill="#fff" ${s3}/><ellipse cx="114" cy="96" rx="11" ry="12" fill="#fff" ${s3}/>
  <circle cx="88" cy="98" r="6" fill="${INK}"/><circle cx="116" cy="98" r="6" fill="${INK}"/>
  <path d="M88 120 Q100 128 112 120" fill="none" ${s3}/><path d="M94 122 l3 6 3 -5" fill="#fff" stroke="${INK}" stroke-width="2"/>
  <path d="M90 142 l-4 10 M110 142 l4 10" ${s3}/>`;
}
function grabber() {
  return `<path d="M58 196 Q60 146 100 142 Q140 146 142 196 Z" fill="#a0784f" ${S}/>
  ${goblinHead()}
  <path d="M150 150 L178 112" stroke="#9aa3ad" stroke-width="8" stroke-linecap="round"/><ellipse cx="182" cy="104" rx="12" ry="16" fill="#c9d3dd" ${s3}/>
  <circle cx="150" cy="156" r="10" fill="#8fcf6a" ${s3}/>`;
}
function king() {
  return `<path d="M50 196 Q54 144 100 140 Q146 144 150 196 Z" fill="#7b6cf6" ${S}/>
  <path d="M60 160 Q100 176 140 160" fill="none" stroke="#fff" stroke-width="8"/>
  ${goblinHead('#9ad874', `<path d="M46 72 L40 18 L70 44 L100 6 L130 44 L160 18 L154 72 Z" fill="#ffc93c" ${S} transform="rotate(-8 100 50)"/><circle cx="100" cy="30" r="6" fill="#e8505b" ${s3} transform="rotate(-8 100 50)"/>`)}
  <path d="M74 84 l10 3 M126 84 l-10 3" ${s3}/>`;
}
function crab() {
  return `<g ${S} fill="#e86a4e"><path d="M60 140 L28 170 M64 150 L40 184 M140 140 L172 170 M136 150 L160 184" fill="none" stroke-width="7"/>
  <path d="M54 110 L24 70" fill="none" stroke-width="9"/><path d="M146 110 L176 70" fill="none" stroke-width="9"/>
  <path d="M8 66 Q20 30 44 54 L30 66 L44 76 Q20 96 8 66 Z"/><path d="M192 66 Q180 30 156 54 L170 66 L156 76 Q180 96 192 66 Z"/>
  <ellipse cx="100" cy="132" rx="62" ry="42"/></g>
  <path d="M84 96 L84 80 M116 96 L116 80" ${S}/>
  <circle cx="84" cy="74" r="12" fill="#fff" ${s3}/><circle cx="116" cy="74" r="12" fill="#fff" ${s3}/><circle cx="86" cy="76" r="6" fill="${INK}"/><circle cx="118" cy="76" r="6" fill="${INK}"/>
  <path d="M84 140 Q100 152 116 140" fill="none" ${S}/>${cheeks(132, 40)}`;
}
function deckhand() {
  return `<path d="M58 196 Q60 146 100 142 Q140 146 142 196 Z" fill="#fff" ${S}/><path d="M64 166 h72 M62 182 h76" stroke="#3a8ee6" stroke-width="7"/>
  ${goblinHead('#8fcf6a', `<path d="M44 82 Q100 30 156 82 L150 70 Q100 46 50 70 Z" fill="#e8505b" ${S}/><path d="M152 76 l20 10 -6 -14" fill="#e8505b" ${s3}/>`)}
  <path d="M160 190 L160 150 M160 150 L148 128 M160 150 L172 128" stroke="#8a5a2b" stroke-width="6" stroke-linecap="round"/><path d="M148 128 Q160 140 172 128" fill="none" stroke="#e8505b" stroke-width="3"/>`;
}
function grubble() {
  return `<path d="M50 196 Q54 144 100 140 Q146 144 150 196 Z" fill="#3a3f63" ${S}/><path d="M96 144 L100 196" stroke="#ffc93c" stroke-width="5"/>
  ${goblinHead('#86c463', `<path d="M30 70 Q100 0 170 70 Q140 56 100 60 Q60 56 30 70 Z" fill="#2b2d42" ${S}/><path d="M86 38 l14 -10 14 10 -14 8 Z" fill="#fff"/><path d="M56 88 l18 0" ${s3}/>`, 20)}
  <path d="M160 168 L160 148 Q160 132 176 134 Q186 138 182 150" fill="none" stroke="#c9d3dd" stroke-width="7" stroke-linecap="round"/>
  <circle cx="44" cy="160" r="13" fill="#fdfdf8" ${s3}/><circle cx="40" cy="155" r="4" fill="#fff"/>`;
}

// ---------- props ----------
const star = (x, y, r = 6, c = '#fff7c2') => `<path transform="translate(${x} ${y}) scale(${r / 10})" d="M0 -10 L3 -3 L10 -3 L4 2 L6 9 L0 5 L-6 9 L-4 2 L-10 -3 L-3 -3 Z" fill="${c}"/>`;
const tree = (x, y, s = 1, c = '#3f8f5a') => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-8" y="0" width="16" height="50" fill="#7a5233" ${s3}/><circle cx="0" cy="-10" r="34" fill="${c}" ${s3}/><circle cx="-24" cy="10" r="22" fill="${c}" ${s3}/><circle cx="24" cy="10" r="22" fill="${c}" ${s3}/></g>`;
const mushroom = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-5" y="-4" width="10" height="18" rx="4" fill="#fff6dd" ${s3}/><path d="M-18 -2 Q0 -26 18 -2 Z" fill="#7ee0c8" ${s3}/><circle cx="-6" cy="-10" r="3" fill="#fff"/><circle cx="7" cy="-8" r="2.5" fill="#fff"/></g>`;
const glowDot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#bff7e8" opacity=".5"/>`;
const tent = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-50 40 L0 -40 L50 40 Z" fill="${c}" ${s3}/><path d="M-10 40 L0 6 L10 40 Z" fill="${INK}" opacity=".7"/></g>`;
const lantern = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><circle cx="0" cy="8" r="34" fill="#fff6b0" opacity=".45"/><rect x="-14" y="-10" width="28" height="36" rx="8" fill="#fff4a8" ${s3}/><path d="M-10 -10 Q0 -24 10 -10" fill="none" ${s3}/><path d="M0 0 a8 8 0 1 0 6 12 a6 6 0 1 1 -6 -12z" fill="#ffd24d"/></g>`;
const islands = (y, n, c = '#4f9b6a') => Array.from({ length: n }, (_, i) => {
  const x = 30 + i * (360 / n) + (i % 2) * 10; const h = 30 + (i * 37) % 40;
  return `<path d="M${x - 22} ${y} Q${x - 18} ${y - h} ${x} ${y - h - 8} Q${x + 18} ${y - h} ${x + 22} ${y} Z" fill="${c}" ${s3}/>`;
}).join('');
const nightSky = (id) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f2a5c"/><stop offset="1" stop-color="#4a5fa8"/></linearGradient></defs><rect width="400" height="300" fill="url(#${id})"/>${[[30, 30], [80, 60], [140, 24], [210, 50], [280, 20], [340, 64], [370, 30], [250, 80]].map(([x, y]) => star(x, y, 5)).join('')}`;
const daySky = (top = '#8fd3ff', bot = '#d9f2ff', id = 'ds') => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bot}"/></linearGradient></defs><rect width="400" height="300" fill="url(#${id})"/>`;
const caveBg = (id) => `<defs><radialGradient id="${id}" cx=".5" cy=".55" r=".75"><stop offset="0" stop-color="#5b6b8c"/><stop offset="1" stop-color="#232a40"/></radialGradient></defs><rect width="400" height="300" fill="url(#${id})"/>
  <path d="M0 0 L40 40 L70 0 L110 52 L150 0 L200 36 L240 0 L290 48 L330 0 L370 40 L400 0 Z" fill="#1b2033"/>${[60, 140, 230, 320].map((x) => `<ellipse cx="${x}" cy="${44 + (x % 3) * 6}" rx="3" ry="5" fill="#9fd8ff" opacity=".7"/>`).join('')}`;
const tower = (x, y, lit) => `<g transform="translate(${x} ${y})"><rect x="-22" y="0" width="44" height="190" fill="#c7b9a5" ${s3}/><path d="M-30 0 L0 -40 L30 0 Z" fill="#e8505b" ${s3}/><rect x="-8" y="40" width="16" height="22" rx="8" fill="#2b2d42"/><path d="M22 10 L48 10 L48 26" fill="none" ${s3}/>${lit ? lantern(48, 44, 0.8) : `<path d="M44 26 a4 4 0 1 0 8 0" fill="none" ${s3}/>`}</g>`;

// ---------- scenes (400×300) ----------
const T = tutu(false), TG = tutu(true);
const scenes = {
  'a1-garden': `${nightSky('n1')}<path d="M0 220 Q200 190 400 220 L400 300 L0 300 Z" fill="#3e7d4f"/><path d="M0 240 L400 240" stroke="#7a5233" stroke-width="0"/>
    <g fill="#8a6a4a" ${s3}>${[20, 70, 120, 170, 330, 380].map((x) => `<rect x="${x}" y="170" width="18" height="60" rx="4"/>`).join('')}</g>
    <path d="M300 30 L250 140" stroke="#fff7c2" stroke-width="4" stroke-dasharray="4 8"/>${star(250, 150, 12, '#fff3a8')}
    <ellipse cx="250" cy="250" rx="40" ry="12" fill="#3a8ee6" ${s3}/><ellipse cx="250" cy="246" rx="30" ry="7" fill="#bfe8ff"/><circle cx="250" cy="246" r="20" fill="#fff6b0" opacity=".6"/>
    ${place(TG, 90, 120, 0.85)}`,
  'a1-tower': `${nightSky('n2')}<path d="M0 240 Q200 220 400 240 L400 300 L0 300 Z" fill="#355f45"/>
    <g fill="#5a4a7a" ${s3}><rect x="230" y="190" width="50" height="60"/><rect x="300" y="200" width="60" height="50"/><path d="M225 190 L255 165 L285 190 Z"/><path d="M295 200 L330 175 L365 200 Z"/></g>
    ${tower(190, 60, false)}${place(TG, 20, 130, 0.8)}<path d="M150 190 L176 160" stroke="#fff" stroke-width="3" stroke-dasharray="3 6"/>`,
  'a1-bin': `${daySky('#ffc98a', '#ffe9c7', 'd1')}<rect x="0" y="230" width="400" height="70" fill="#b9a68f"/>
    <rect x="40" y="70" width="200" height="160" fill="#f3d9b1" ${s3}/><path d="M30 70 L250 70 L240 40 L40 40 Z" fill="#e8505b" ${s3}/><text x="140" y="62" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="18" fill="#fff">BAKERY</text>
    <rect x="70" y="110" width="60" height="50" fill="#bfe8ff" ${s3}/><rect x="160" y="140" width="50" height="90" fill="#8a5a2b" ${s3}/>
    <rect x="270" y="170" width="80" height="80" rx="6" fill="#6e8a9c" ${s3}/><rect x="262" y="160" width="96" height="16" rx="5" fill="#57707f" ${s3}/>
    <path d="M300 160 Q330 120 348 150" fill="none" stroke="#d9944a" stroke-width="16" stroke-linecap="round"/><path d="M342 152 Q370 120 380 140 Q372 150 360 146" fill="#d9944a" ${s3}/>
    <path d="M330 120 Q340 100 352 112" fill="none" stroke="#e8a35a" stroke-width="6" stroke-linecap="round"/><text x="315" y="105" font-size="22">❓</text>
    <path d="M300 190 Q290 214 310 222" fill="none" stroke="#c96b3c" stroke-width="7" stroke-linecap="round"/>`,
  'a1-woods': `<rect width="400" height="300" fill="#24364a"/>${[[40, 120, 1.2, '#2f6b4a'], [130, 100, 1, '#357a52'], [280, 110, 1.3, '#2f6b4a'], [370, 130, 1, '#357a52']].map((t) => tree(...t)).join('')}
    <path d="M0 240 Q200 210 400 240 L400 300 L0 300 Z" fill="#2c4f3a"/><path d="M150 300 Q190 250 210 240 Q230 250 260 300 Z" fill="#8a7a5c" opacity=".7"/>
    ${[[60, 250], [110, 262], [300, 255], [350, 268], [200, 232]].map(([x, y]) => glowDot(x, y - 6, 16) + mushroom(x, y, 1.1)).join('')}
    ${place(bat(), 150, 20, 0.45)}${place(bat(), 240, 40, 0.38)}${place(bat(), 60, 40, 0.34, true)}`,
  'a1-river': `${daySky('#a6dcff', '#e2f5ff', 'd2')}${tree(40, 90, 0.9)}${tree(370, 80, 1)}<rect x="0" y="150" width="400" height="20" fill="#7fc45f"/>
    <path d="M0 170 L400 170 L400 260 L0 260 Z" fill="#4aa3df"/><path d="M20 200 q20 -8 40 0 M120 230 q20 -8 40 0 M260 195 q20 -8 40 0 M320 240 q20 -8 40 0" fill="none" stroke="#bfe8ff" stroke-width="4" stroke-linecap="round"/>
    <rect x="0" y="260" width="400" height="40" fill="#7fc45f"/>
    ${[['#ef5350', 50], ['#3a8ee6', 110], ['#ef5350', 170], ['#3a8ee6', 230], ['#ef5350', 290]].map(([c, x]) => `<ellipse cx="${x}" cy="${215 + (x % 40) / 4}" rx="24" ry="11" fill="${c}" ${s3}/>`).join('')}
    <g transform="translate(350 205)"><ellipse cx="0" cy="8" rx="22" ry="14" fill="#5fbf4a" ${s3}/><circle cx="-9" cy="-4" r="7" fill="#5fbf4a" ${s3}/><circle cx="9" cy="-4" r="7" fill="#5fbf4a" ${s3}/><circle cx="-9" cy="-4" r="3" fill="${INK}"/><circle cx="9" cy="-4" r="3" fill="${INK}"/><path d="M-8 10 Q0 16 8 10" fill="none" ${s3}/></g>`,
  'a1-camp': `${nightSky('n3')}${tree(30, 140, 1.1, '#2f6b4a')}${tree(380, 150, 1, '#2f6b4a')}<path d="M0 230 Q200 210 400 230 L400 300 L0 300 Z" fill="#3a5a3e"/>
    ${tent(110, 200, 0.9, '#c98a4a')}${tent(300, 205, 0.8, '#7a9a5a')}${tent(205, 180, 1.4, '#a0607a')}${lantern(205, 200, 0.8)}
    <path d="M150 250 l10 -16 10 16 Z" fill="#ff8a3d"/>${place(TG, 300, 200, 0.45)}<path d="M323 205 L318 190 M362 205 L367 190" stroke="#2b2422" stroke-width="5" stroke-linecap="round"/>`,
  'a1-king': `${nightSky('n4')}<path d="M0 230 Q200 210 400 230 L400 300 L0 300 Z" fill="#3a5a3e"/>${tent(330, 200, 1, '#a0607a')}
    ${place(king(), 90, 90, 0.95)}${lantern(195, 230, 1.1)}<path d="M170 200 Q160 180 168 170 M220 200 Q232 182 226 170" fill="none" stroke="#9ad874" stroke-width="10" stroke-linecap="round"/>
    <path d="M150 165 q-4 10 0 14" fill="none" stroke="#9fd8ff" stroke-width="4" stroke-linecap="round"/>${place(TG, 250, 150, 0.6)}`,
  'a1-ending': `${nightSky('n5')}<circle cx="320" cy="70" r="38" fill="#fff6c2"/><circle cx="306" cy="60" r="6" fill="#efe2a0"/><circle cx="330" cy="84" r="8" fill="#efe2a0"/>
    <path d="M0 240 Q200 220 400 240 L400 300 L0 300 Z" fill="#355f45"/>${tower(200, 60, true)}${place(T, 40, 150, 0.6)}${place(king(), 280, 170, 0.5)}${star(334, 160, 8, '#fff3a8')}`,
  'a2-village': `${daySky('#9fd6ff', '#e6f7ff', 'd3')}<rect x="0" y="150" width="400" height="60" fill="#5fb3a8"/>${islands(170, 7, '#4f9b6a')}
    <rect x="0" y="200" width="400" height="100" fill="#e9d3a4"/>
    <rect x="200" y="110" width="170" height="130" fill="#f3d9b1" ${s3}/><path d="M190 112 L285 50 L380 112 Z" fill="#c9773a" ${s3}/>
    <rect x="250" y="160" width="56" height="80" fill="#8a5a2b" ${s3}/><circle cx="296" cy="200" r="4" fill="#ffc93c"/>
    <rect x="320" y="140" width="34" height="30" fill="#bfe8ff" ${s3}/>${place(pip(), 150, 140, 0.55)}
    <path d="M30 220 l40 0 l-6 14 l-28 0 Z" fill="#c9773a" ${s3}/>`,
  'a2-door': `${caveBg('c1')}<path d="M80 300 L80 90 Q200 10 320 90 L320 300 Z" fill="#8f8a80" ${s3}/><path d="M110 300 L110 110 Q200 50 290 110 L290 300 Z" fill="#a8a296" ${s3}/>
    <path d="M150 150 q20 -10 30 0" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><ellipse cx="240" cy="150" rx="16" ry="14" fill="#fff" ${s3}/><circle cx="242" cy="152" r="8" fill="${INK}"/>
    <path d="M190 180 l0 30 l14 0" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M160 240 Q200 262 240 240" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M110 200 h20 M270 200 h20 M140 280 h40 M230 120 h20" stroke="#7a756c" stroke-width="4"/>`,
  'a2-cave': `${caveBg('c2')}<path d="M0 240 Q200 220 400 240 L400 300 L0 300 Z" fill="#3a4a62"/><ellipse cx="200" cy="262" rx="70" ry="10" fill="#4aa3df" opacity=".6"/>
    ${place(crab(), 40, 140, 0.6)}${place(crab(), 250, 150, 0.55, true)}`,
  'a2-wall': `${caveBg('c3')}<rect x="40" y="60" width="320" height="180" rx="10" fill="#8f8a80" ${s3}/>
    <circle cx="110" cy="150" r="32" fill="#2b2d42"/><path d="M200 116 L236 182 L164 182 Z" fill="#2b2d42"/><path d="M290 112 L299 138 L326 138 L304 154 L312 180 L290 164 L268 180 L276 154 L254 138 L281 138 Z" fill="#2b2d42"/>
    <rect x="0" y="240" width="400" height="60" fill="#c9b48a"/>
    <g transform="translate(80 268)"><circle r="14" fill="#ffd8c2" ${s3}/></g><g transform="translate(190 270)"><path d="M0 -16 L16 12 L-16 12 Z" fill="#ffe6a8" ${s3}/></g><text x="300" y="282" font-size="34" text-anchor="middle">⭐</text>`,
  'a2-bridge': `${caveBg('c4')}<path d="M0 140 L60 140 L60 300 L0 300 Z M340 140 L400 140 L400 300 L340 300 Z" fill="#4a5470" ${s3}/>
    <rect x="60" y="250" width="280" height="50" fill="#163a5c"/><path d="M80 270 q20 -12 40 0 q20 12 40 0 q20 -12 40 0 q20 12 40 0 q20 -12 40 0" fill="none" stroke="#bfe8ff" stroke-width="4"/>
    <path d="M60 150 Q200 210 340 150" fill="none" stroke="#c9a46b" stroke-width="5"/><path d="M60 120 Q200 180 340 120" fill="none" stroke="#c9a46b" stroke-width="4"/>
    ${Array.from({ length: 12 }, (_, i) => { const x = 74 + i * 22; const y = 150 + Math.sin((i + 0.5) / 12 * Math.PI) * 30; return `<rect x="${x}" y="${y - 4}" width="16" height="9" fill="#a8774a" ${s3} transform="rotate(${(i - 6) * 2} ${x} ${y})"/><path d="M${x + 8} ${y - 3} L${x + 8} ${y - 30}" stroke="#c9a46b" stroke-width="2"/>`; }).join('')}`,
  'a2-basket': `${caveBg('c5')}<path d="M200 0 L200 160" stroke="#c9a46b" stroke-width="5"/><path d="M150 160 L250 160 L238 230 L162 230 Z" fill="#c98a4a" ${s3}/><path d="M156 180 h88 M160 205 h80" stroke="#8a5a2b" stroke-width="4"/>
    <rect x="270" y="190" width="100" height="56" fill="#e9d3a4" ${s3}/><text x="320" y="225" font-family="sans-serif" font-weight="800" font-size="20" text-anchor="middle" fill="${INK}">UP ↑</text><rect x="314" y="246" width="10" height="40" fill="#8a5a2b"/>`,
  'a2-ship': `${caveBg('c6')}<rect x="0" y="210" width="400" height="90" fill="#2c6f8f"/><path d="M0 230 q25 -10 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0" fill="none" stroke="#7fd0f0" stroke-width="4"/>
    <path d="M90 200 L310 200 L290 250 L110 250 Z" fill="#8a5a2b" ${s3}/><path d="M200 200 L200 60" stroke="#6b4423" stroke-width="7"/><path d="M200 70 L270 130 L200 140 Z" fill="#f4f1ea" ${s3}/><path d="M200 60 l30 8 -30 8 Z" fill="${INK}"/>
    ${place(grubble(), 135, 90, 0.5)}${place(deckhand(), 220, 120, 0.4)}${place(deckhand(), 260, 124, 0.38, true)}`,
  'a2-dragon': `${daySky('#ffd59a', '#bfe6ff', 'd4')}<rect x="0" y="200" width="400" height="100" fill="#3fae9f"/>${islands(230, 9, '#4f9b6a')}${islands(270, 6, '#3d8a58')}
    <path d="M-10 60 Q60 20 120 70 Q180 120 240 70 Q300 20 360 60 Q390 80 410 70" fill="none" stroke="#3a9a5a" stroke-width="34" stroke-linecap="round"/>
    <path d="M-10 60 Q60 20 120 70 Q180 120 240 70 Q300 20 360 60" fill="none" stroke="#ffc93c" stroke-width="8" stroke-dasharray="6 16"/>
    <g transform="translate(360 60)"><ellipse cx="10" cy="0" rx="34" ry="24" fill="#3a9a5a" ${s3}/><path d="M30 -6 Q60 -30 80 -20 M30 6 Q62 20 82 14" fill="none" stroke="#ffc93c" stroke-width="3"/><path d="M-4 -20 l-10 -20 18 12 Z M18 -22 l4 -22 8 18 Z" fill="#ffc93c" ${s3}/><circle cx="18" cy="-6" r="5" fill="${INK}"/><circle cx="20" cy="-8" r="1.8" fill="#fff"/></g>
    ${[[330, 110], [300, 150], [350, 160], [320, 190]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="7" fill="${['#4cdf8a', '#6ec3f2', '#fff', '#ffd84d'][i]}" ${s3}/>`).join('')}${place(pip(), 30, 200, 0.4)}`,
};

// ---------- small pictures ----------
const pics = {
  'foot-dog': `<g fill="#8a5a2b"><ellipse cx="100" cy="125" rx="34" ry="30"/><ellipse cx="62" cy="80" rx="13" ry="17"/><ellipse cx="88" cy="62" rx="13" ry="17"/><ellipse cx="114" cy="62" rx="13" ry="17"/><ellipse cx="140" cy="80" rx="13" ry="17"/></g>`,
  'foot-cat': `<g fill="#7a7a8c"><ellipse cx="100" cy="128" rx="26" ry="22"/><circle cx="72" cy="92" r="10"/><circle cx="90" cy="78" r="10"/><circle cx="110" cy="78" r="10"/><circle cx="128" cy="92" r="10"/></g>`,
  'foot-bird': `<g stroke="#c9772e" stroke-width="9" stroke-linecap="round" fill="none"><path d="M100 160 L100 90 M100 100 L66 56 M100 100 L100 46 M100 100 L134 56 M100 140 L100 176"/></g>`,
  'foot-goblin': `<g fill="#3f7d31"><path d="M68 176 Q56 130 78 116 Q100 106 122 116 Q144 130 132 176 Q100 194 68 176 Z"/><path d="M70 104 Q56 64 60 22 Q78 60 86 100 Q80 110 70 104 Z"/><path d="M92 98 Q92 52 100 10 Q108 52 108 98 Q100 104 92 98 Z"/><path d="M114 100 Q122 60 140 22 Q144 64 130 104 Q120 110 114 100 Z"/></g>`,
  'word-open': `<rect x="40" y="30" width="120" height="150" fill="#ffe9a8" ${S}/><path d="M40 30 L90 46 L90 196 L40 180 Z" fill="#c9773a" ${S}/><circle cx="80" cy="116" r="5" fill="#ffc93c" ${s3}/><path d="M60 196 h110" ${S}/>`,
  'word-up': `<path d="M100 16 L170 96 L128 96 L128 186 L72 186 L72 96 L30 96 Z" fill="#4cb860" ${S}/>`,
  'shell-round': `<circle cx="100" cy="100" r="70" fill="#ffd8c2" ${S}/>${[40, 25, 10, -5].map((a, i) => `<path d="M100 100 L${100 + 70 * Math.cos((a * 4 - 90) * Math.PI / 180)} ${100 + 70 * Math.sin((a * 4 - 90) * Math.PI / 180)}" stroke="#e89c7a" stroke-width="4"/>`).join('')}<circle cx="100" cy="100" r="18" fill="#ffb59a" ${s3}/>`,
  'shell-triangle': `<path d="M100 26 L176 166 L24 166 Z" fill="#ffe6a8" ${S}/><path d="M100 30 L70 164 M100 30 L100 164 M100 30 L130 164" stroke="#e0b25e" stroke-width="4"/>`,
  'starfish': `<path d="M100 14 L122 74 L186 74 L134 112 L154 176 L100 138 L46 176 L66 112 L14 74 L78 74 Z" fill="#ff8a3d" ${S}/>${[[100, 50], [100, 100], [70, 90], [130, 90], [84, 130], [116, 130]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#ffc28f"/>`).join('')}`,
};

// ---------- write everything ----------
for (const cls of Object.keys(LOOKS)) for (const look of [1, 2]) write(`hero-${cls}-${look}.svg`, svg('0 0 200 200', `<clipPath id="c"><circle cx="100" cy="100" r="100"/></clipPath><g clip-path="url(#c)">${hero(cls, look)}</g>`));
write('tutu.svg', svg('0 0 200 200', T));
write('tutu-glow.svg', svg('0 0 200 200', TG));
write('pip.svg', svg('0 0 200 200', pip()));
write('mon-bat.svg', svg('0 0 200 200', bat()));
write('mon-grabber.svg', svg('0 0 200 200', grabber()));
write('mon-king.svg', svg('0 0 200 200', king()));
write('mon-crab.svg', svg('0 0 200 200', crab()));
write('mon-deckhand.svg', svg('0 0 200 200', deckhand()));
write('mon-grubble.svg', svg('0 0 200 200', grubble()));
for (const [k, v] of Object.entries(scenes)) write(`${k}.svg`, svg('0 0 400 300', v));
for (const [k, v] of Object.entries(pics)) write(`${k}.svg`, svg('0 0 200 200', v));
// door face speaker for npc lines
write('door-face.svg', svg('0 0 200 200', `<circle cx="100" cy="100" r="96" fill="#a8a296" ${S}/><path d="M56 80 q20 -10 30 0" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><ellipse cx="136" cy="80" rx="16" ry="14" fill="#fff" ${s3}/><circle cx="138" cy="82" r="8" fill="${INK}"/><path d="M60 140 Q100 162 140 140" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>`));
write('mother-dragon.svg', svg('0 0 200 200', `<circle cx="100" cy="100" r="100" fill="#fff1c7"/><path d="M20 160 Q60 100 100 130 Q140 160 180 110" fill="none" stroke="#3a9a5a" stroke-width="30" stroke-linecap="round"/><g transform="translate(120 80)"><ellipse cx="0" cy="0" rx="44" ry="32" fill="#3a9a5a" ${S}/><path d="M30 -8 Q70 -40 90 -26 M30 8 Q74 28 92 18" fill="none" stroke="#ffc93c" stroke-width="4"/><path d="M-20 -26 l-12 -26 22 16 Z M8 -30 l6 -28 10 24 Z" fill="#ffc93c" ${s3}/><circle cx="12" cy="-6" r="7" fill="${INK}"/><circle cx="14" cy="-9" r="2.5" fill="#fff"/><path d="M20 14 Q34 20 40 12" fill="none" ${s3}/></g>`));

// app icon: shield with a d6
const icon = `<rect width="200" height="200" rx="44" fill="#3a9be0"/><path d="M100 22 L168 46 L164 112 Q158 160 100 182 Q42 160 36 112 L32 46 Z" fill="#ffc93c" ${S}/>
  <rect x="62" y="64" width="76" height="76" rx="16" fill="#fff" ${S}/>${[[80, 82], [120, 82], [100, 102], [80, 122], [120, 122]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="${INK}"/>`).join('')}`;
writeFileSync(join(root, 'icons', 'icon.svg'), svg('0 0 200 200', icon));

// ---------- shopkeepers (added for the shop update) ----------
function hedgehog() {
  const spikes = Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI * (0.95 + i * 0.085);
    const x1 = 100 + Math.cos(a) * 62, y1 = 112 + Math.sin(a) * 62;
    const x2 = 100 + Math.cos(a) * 92, y2 = 112 + Math.sin(a) * 92;
    const a2 = a + 0.12;
    return `<path d="M${x1} ${y1} L${x2} ${y2} L${100 + Math.cos(a2) * 62} ${112 + Math.sin(a2) * 62} Z" fill="#7a5233" ${s3}/>`;
  }).join('');
  return `${spikes}<ellipse cx="100" cy="122" rx="66" ry="60" fill="#8f6440" ${S}/>
  <ellipse cx="100" cy="132" rx="46" ry="44" fill="#f3d9b1" ${S}/>
  <path d="M60 150 L140 150 L134 198 L66 198 Z" fill="#5fb3e8" ${S}/><path d="M72 150 Q100 166 128 150" fill="none" stroke="#fff" stroke-width="4"/>
  <circle cx="84" cy="118" r="6" fill="${INK}"/><circle cx="116" cy="118" r="6" fill="${INK}"/><circle cx="86" cy="116" r="2" fill="#fff"/><circle cx="118" cy="116" r="2" fill="#fff"/>
  <ellipse cx="100" cy="134" rx="8" ry="6" fill="${INK}"/><path d="M90 142 Q100 150 110 142" fill="none" ${s3}/>${cheeks(132, 26)}
  <circle cx="70" cy="96" r="9" fill="#f3d9b1" ${s3}/><circle cx="130" cy="96" r="9" fill="#f3d9b1" ${s3}/>`;
}
function gull() {
  return `<path d="M40 120 Q20 150 50 170 Q70 150 70 130 Z" fill="#b9c4cc" ${S}/><path d="M160 120 Q180 150 150 170 Q130 150 130 130 Z" fill="#b9c4cc" ${S}/>
  <ellipse cx="100" cy="140" rx="54" ry="56" fill="#fff" ${S}/>
  <ellipse cx="100" cy="76" rx="40" ry="38" fill="#fff" ${S}/>
  <path d="M124 82 L172 92 L124 100 Z" fill="#ffc93c" ${S}/><circle cx="160" cy="92" r="4" fill="#e8505b"/>
  <circle cx="92" cy="72" r="7" fill="${INK}"/><circle cx="114" cy="72" r="7" fill="${INK}"/><circle cx="94" cy="70" r="2.3" fill="#fff"/><circle cx="116" cy="70" r="2.3" fill="#fff"/>
  <path d="M84 60 Q92 54 100 60 M106 60 Q114 54 122 60" fill="none" ${s3}/><path d="M94 88 Q104 94 116 88" fill="none" ${s3}/>
  <path d="M60 46 Q100 20 140 46 L132 54 Q100 40 68 54 Z" fill="#3a8ee6" ${S}/>
  <path d="M80 190 l-6 8 M120 190 l6 8" stroke="#ffc93c" stroke-width="6" stroke-linecap="round"/>`;
}
function turtle() {
  return `<ellipse cx="100" cy="150" rx="80" ry="22" fill="#7fbf6a" ${S}/>
  <path d="M30 150 Q36 80 100 76 Q164 80 170 150 Z" fill="#5f9b4a" ${S}/>
  ${[[70, 112], [100, 100], [130, 112], [86, 136], [116, 136]].map(([x, y]) => `<path d="M${x - 14} ${y} L${x - 7} ${y - 12} L${x + 7} ${y - 12} L${x + 14} ${y} L${x + 7} ${y + 12} L${x - 7} ${y + 12} Z" fill="#8cc46f" ${s3}/>`).join('')}
  <path d="M164 136 Q196 120 190 96 Q182 84 166 92" fill="#9bd47e" ${S}/>
  <circle cx="180" cy="100" r="3.5" fill="${INK}"/><path d="M176 112 Q182 116 188 112" fill="none" stroke="${INK}" stroke-width="2.5"/>
  <path d="M172 92 Q178 86 186 90" fill="none" stroke="#e8e2d6" stroke-width="4" stroke-linecap="round"/>
  ${[[60, 80, '#ff8aa0'], [96, 70, '#9be7a5'], [132, 78, '#ff8aa0']].map(([x, y, c]) => `<path d="M${x} ${y} L${x} ${y - 14}" ${s3}/><rect x="${x - 7}" y="${y - 30}" width="14" height="18" rx="5" fill="${c}" ${s3}/>`).join('')}`;
}
const stall = (x, y) => `<g transform="translate(${x} ${y})"><rect x="0" y="40" width="150" height="70" fill="#c98a4a" ${s3}/>
  <path d="M-10 40 L160 40 L150 0 L0 0 Z" fill="#fff" ${s3}/>${[0, 1, 2, 3, 4].map((i) => `<path d="M${i * 32} 0 L${i * 32 + 16} 0 L${i * 34 + 18} 40 L${i * 34} 40 Z" fill="#e8505b"/>`).join('')}
  <path d="M-10 40 L160 40" ${s3}/></g>`;
const shopScenes = {
  'a1-shop': `${nightSky('n6')}<rect x="0" y="230" width="400" height="70" fill="#8a7a68"/>
    <rect x="40" y="80" width="230" height="150" fill="#f3d9b1" ${s3}/><path d="M30 80 L280 80 L268 50 L42 50 Z" fill="#3a8ee6" ${s3}/>
    <text x="155" y="72" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="16" fill="#fff">OPEN LATE</text>
    <rect x="60" y="110" width="190" height="80" fill="#fff6c2" ${s3}/>
    <text x="90" y="160" font-size="34">🗡️</text><text x="140" y="160" font-size="34">🛡️</text><text x="190" y="160" font-size="34">🦺</text>
    ${lantern(300, 120, 0.9)}${place(hedgehog(), 250, 140, 0.55)}${place(T, 20, 170, 0.5)}`,
  'a1-cart': `<rect width="400" height="300" fill="#24364a"/>${tree(50, 120, 1.1, '#2f6b4a')}${tree(360, 110, 1.2, '#357a52')}
    <path d="M0 240 Q200 215 400 240 L400 300 L0 300 Z" fill="#2c4f3a"/>
    <g transform="translate(150 170)"><rect x="0" y="0" width="120" height="50" fill="#c98a4a" ${s3}/><circle cx="25" cy="58" r="16" fill="#8a5a2b" ${s3}/><circle cx="95" cy="58" r="16" fill="#8a5a2b" ${s3}/>
      ${[12, 36, 60, 84].map((x, i) => `<rect x="${x}" y="-22" width="18" height="24" rx="5" fill="${['#ff8aa0', '#9be7a5', '#ff8aa0', '#9be7a5'][i]}" ${s3}/><circle cx="${x + 9}" cy="-10" r="16" fill="#fff6b0" opacity=".35"/>`).join('')}</g>
    ${place(hedgehog(), 60, 150, 0.55)}${[[30, 260], [340, 262], [260, 250]].map(([x, y]) => glowDot(x, y - 6, 14) + mushroom(x, y, 1)).join('')}`,
  'a2-market': `${daySky('#9fd6ff', '#e6f7ff', 'd5')}<rect x="0" y="150" width="400" height="60" fill="#5fb3a8"/>${islands(170, 6, '#4f9b6a')}
    <rect x="0" y="200" width="400" height="100" fill="#c9a46b"/>${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${i * 50} 200 L${i * 50} 300" stroke="#a8844f" stroke-width="3"/>`).join('')}
    ${stall(130, 110)}<text x="150" y="208" font-size="30">🗡️</text><text x="190" y="208" font-size="30">🛡️</text><text x="230" y="208" font-size="30">🦺</text>
    ${place(gull(), 175, 70, 0.42)}${place(pip(), 20, 170, 0.5)}`,
  'a2-turtle': `${caveBg('c7')}<rect x="0" y="200" width="400" height="100" fill="#2c6f8f"/><path d="M0 220 q25 -10 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0" fill="none" stroke="#7fd0f0" stroke-width="4"/>
    ${place(turtle(), 110, 90, 0.95)}<path d="M40 200 L70 140 L100 200 Z" fill="#4a5470" ${s3}/>`,
};
write('hedgehog.svg', svg('0 0 200 200', `<circle cx="100" cy="100" r="100" fill="#fff1c7"/>${hedgehog()}`));
write('gull.svg', svg('0 0 200 200', `<circle cx="100" cy="100" r="100" fill="#dcefff"/>${gull()}`));
write('turtle.svg', svg('0 0 200 200', `<circle cx="100" cy="100" r="100" fill="#d9f4f2"/>${turtle()}`));
for (const [k, v] of Object.entries(shopScenes)) write(`${k}.svg`, svg('0 0 400 300', v));
console.log('art written');
