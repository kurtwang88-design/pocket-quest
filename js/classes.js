// Hero classes, items and labels: the "Pocket Quest" rules (PRD §4–§5). Original content.

export const STATS = {
  melee: { name: 'Melee', icon: '⚔️' },
  ranged: { name: 'Ranged', icon: '🏹' },
  magic: { name: 'Magic', icon: '✨' },
  armor: { name: 'Armor', icon: '🛡️' },
};

export const HEALTH_LABELS = ['Bruised', 'Hurt', 'Knocked Out'];
export const TUTU_LABELS = ['Fluffy', 'Wobbly', 'Flop'];

// The team bag (update-spec §1.9): the team packs ONE item per adventure, used up at its item moment.
export const ITEMS = {
  rope: { name: 'Rope', icon: '🪢', desc: 'Shortcuts and rescues.' },
  snack: { name: 'Snack', icon: '🍪', desc: 'Making friends.' },
  lantern: { name: 'Lantern', icon: '🏮', desc: 'Finding secrets in the dark.' },
};

export const CLASSES = {
  knight: {
    name: 'Knight',
    icon: '🛡️',
    blurb: 'Strong and brave. Protects friends.',
    stats: { melee: 2, ranged: 0, magic: 0, armor: 2 },
    attacks: [{ id: 'sword', name: 'Sword Swing', word: 'Sword', stat: 'melee', icon: '⚔️' }],
    special: { id: 'swipe', name: 'Two-Monster Swipe', word: 'Swipe', icon: '🌀', desc: 'Split your melee dice to attack two different monsters, 1 die each.' },
    bonuses: [
      { id: 'strong', name: 'Strong', desc: '+1 die on tests to lift, push, climb or row.' },
      { id: 'shieldBuddy', name: 'Shield Buddy', desc: 'Once per fight, when a friend is hit, the Knight takes that hit instead.' },
    ],
    potions: 1,
  },
  archer: {
    name: 'Archer',
    icon: '🏹',
    blurb: 'Quick, sneaky and sharp-eyed.',
    stats: { melee: 0, ranged: 2, magic: 0, armor: 1 },
    attacks: [{ id: 'arrow', name: 'Quick Arrow', word: 'Arrow', stat: 'ranged', icon: '🏹' }],
    special: { id: 'aim', name: 'Aim Carefully', word: 'Aim', icon: '🎯', desc: 'Skip your attack this turn. Your next attack gets +2 dice.' },
    bonuses: [
      { id: 'sharpEyes', name: 'Sharp Eyes', desc: '+1 die on tests to look, find or spot.' },
      { id: 'sneaky', name: 'Sneaky', desc: '+1 die on sneaking tests.' },
    ],
    potions: 1,
  },
  healer: {
    name: 'Healer',
    icon: '💚',
    blurb: 'Kind and caring. Makes friends better.',
    stats: { melee: 1, ranged: 0, magic: 1, armor: 1 },
    attacks: [
      { id: 'staff', name: 'Staff Bonk', word: 'Bonk', stat: 'melee', icon: '🪄' },
      { id: 'spark', name: 'Glow Spark', word: 'Spark', stat: 'magic', icon: '✨' },
    ],
    special: { id: 'heal', name: 'Healing Light', word: 'Heal', icon: '💖', desc: 'Heal one friend, yourself or Tutu fully. Also wakes a knocked-out friend.' },
    bonuses: [
      { id: 'kindHeart', name: 'Kind Heart', desc: '+1 die on tests to talk to someone or make friends.' },
    ],
    potions: 2,
  },
  wizard: {
    name: 'Wizard',
    icon: '🔮',
    blurb: 'Clever and full of magic.',
    stats: { melee: 0, ranged: 0, magic: 2, armor: 1 },
    attacks: [{ id: 'star', name: 'Star Bolt', word: 'Star', stat: 'magic', icon: '⭐' }],
    special: { id: 'freeze', name: 'Sparkle Freeze', word: 'Freeze', icon: '🧊', desc: 'Magic attack with +1 die. If it hits, no damage, but the monster is frozen and skips its next turn.' },
    bonuses: [
      { id: 'bookSmart', name: 'Book Smart', desc: '+1 die on tests about knowing things (magic, monsters, old places).' },
    ],
    potions: 1,
  },
};

export const CLASS_ORDER = ['knight', 'archer', 'healer', 'wizard'];

// pq-v4 art upgrade: new 3D portraits are art/hero-<class>-<a|b>.webp; looks 1/2 map to a/b.
// If a WebP is missing, app.js swaps in the old SVG (artFallback) so the app never shows a broken picture.
export function heroArt(h) {
  const k = `${h.cls}-${h.look === 2 || h.look === '2' || h.look === 'b' ? 'b' : 'a'}`;
  return `art/hero-${k}.webp`;
}

// Old SVG for a new WebP path, or '' when there is none (update-spec §7.6 step 8).
export function artFallback(src) {
  const m = /art\/([\w-]+)\.webp$/.exec(src || '');
  if (!m) return '';
  const id = m[1];
  let h = /^hero-(\w+)-([ab])$/.exec(id);
  if (h) return `art/hero-${h[1]}-${h[2] === 'a' ? 1 : 2}.svg`;
  if (id.startsWith('tutu-')) return 'art/tutu-glow.svg';
  if (id === 'cover-a1') return 'art/a1-garden.svg';
  if (id === 'cover-a2') return 'art/a2-village.svg';
  return `art/${id}.svg`;
}

export function newHero(cls, look, name) {
  return { cls, look, name, dmg: 0, potions: CLASSES[cls].potions, aim: 0, pinch: false };
}

export function hasBonus(hero, id) {
  return CLASSES[hero.cls].bonuses.some((b) => b.id === id);
}

// Shop items (bought with the party purse). `attack` / `armor` are added to the
// biggest number rolled (never extra dice). Each hero carries one weapon and one armor.
export const GEAR = {
  dagger: { slot: 'weapon', name: 'Dagger', icon: '🗡️', attack: 1, armor: 0, price: 2, desc: '+1 to your attack number' },
  club: { slot: 'weapon', name: 'Big Club', icon: '🪵', attack: 2, armor: -1, price: 3, desc: '+2 to your attack number, −1 when you defend' },
  vest: { slot: 'armor', name: 'Padded Vest', icon: '🦺', attack: 0, armor: 1, price: 2, desc: '+1 when you defend' },
  shield: { slot: 'armor', name: 'Big Shield', icon: '🛡️', attack: -1, armor: 2, price: 3, desc: '+2 when you defend, −1 to your attack number' },
  potion: { slot: 'potion', name: 'Healing Potion', icon: '🧪', price: 3, desc: 'Heals a hero fully. Can wake a knocked-out friend.' },
};

export function gearList(h) {
  return [h.weapon, h.armor].filter(Boolean).map((id) => GEAR[id]);
}

export function gearBonus(h, key) {
  return gearList(h).reduce((n, g) => n + (g[key] || 0), 0);
}

export function heroArmor(h) { // armor dice to roll (gear never changes this)
  return CLASSES[h.cls].stats.armor;
}

// ---------- pq-v4: level-up skills (update-spec §1.3) ----------
// Each is once per fight and shows as a fourth action button "✨ New skill".
export const NEW_SKILLS = {
  shiningShield: { cls: 'knight', name: 'Shining Shield', word: 'Shine', trilogy: 'Tail-Shield Stand', icon: '🌟', desc: "Until your next turn, monster hits do no damage to anyone." },
  rainbowArrow: { cls: 'archer', name: 'Rainbow Arrow', word: 'Rainbow', trilogy: 'Two-Stone Throw', icon: '🌈', desc: 'Attack two different monsters, each with all your ranged dice.' },
  bigHug: { cls: 'healer', name: 'Big Hug', word: 'Hug', trilogy: 'Healing Berries Hug', icon: '🤗', desc: 'Every hero and every friend heals 1.' },
  giantStar: { cls: 'wizard', name: 'Giant Star', word: 'Boom', trilogy: 'Thunder Clap', icon: '🌠', desc: 'A magic attack that does 2 damage if it hits.' },
};
export const TEAM_SKILLS = {
  dinoSmarts: { name: 'Dino Smarts', icon: '🦖', desc: '+1 die on every escape roll.' },
  raptorDefence: { name: 'Raptor Defence', icon: '🪨', desc: '+1 attack die.' },
};

// Level-up state for the current run. Grants last until the adventure ends.
export function grants(run) {
  const g = run.grants && typeof run.grants === 'object' ? run.grants : (run.grants = {});
  if (typeof g.attackBonus !== 'number') g.attackBonus = 0;
  if (typeof g.attackDie !== 'number') g.attackDie = 0;
  if (!Array.isArray(g.team)) g.team = [];
  if (!Array.isArray(g.labels)) g.labels = [];
  return g;
}

// Shown totals are capped at 1–9 (update-spec §1.8).
export const capTotal = (n) => Math.max(1, Math.min(9, n));
