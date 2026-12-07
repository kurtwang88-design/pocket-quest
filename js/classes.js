// Hero classes, items and labels: the "Pocket Quest" rules (PRD §4–§5). Original content.

export const STATS = {
  melee: { name: 'Melee', icon: '⚔️' },
  ranged: { name: 'Ranged', icon: '🏹' },
  magic: { name: 'Magic', icon: '✨' },
  armor: { name: 'Armor', icon: '🛡️' },
};

export const HEALTH_LABELS = ['Bruised', 'Hurt', 'Knocked Out'];
export const TUTU_LABELS = ['Fluffy', 'Wobbly', 'Flop'];

export const ITEMS = {
  rope: { name: 'Rope', icon: '🪢', desc: '+1 die on climbing or balancing tests.' },
  snack: { name: 'Snack', icon: '🍪', desc: '+1 die on talking or making-friends tests. Eat it to heal 1 damage.' },
  lantern: { name: 'Lantern', icon: '🏮', desc: '+1 die on finding or looking tests in dark places.' },
};

export const CLASSES = {
  knight: {
    name: 'Knight',
    icon: '🛡️',
    blurb: 'Strong and brave. Protects friends.',
    stats: { melee: 2, ranged: 0, magic: 0, armor: 2 },
    attacks: [{ id: 'sword', name: 'Sword Swing', stat: 'melee', icon: '⚔️' }],
    special: { id: 'swipe', name: 'Two-Monster Swipe', icon: '🌀', desc: 'Split your melee dice to attack two different monsters, 1 die each.' },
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
    attacks: [{ id: 'arrow', name: 'Quick Arrow', stat: 'ranged', icon: '🏹' }],
    special: { id: 'aim', name: 'Aim Carefully', icon: '🎯', desc: 'Skip your attack this turn. Your next attack gets +2 dice.' },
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
      { id: 'staff', name: 'Staff Bonk', stat: 'melee', icon: '🪄' },
      { id: 'spark', name: 'Glow Spark', stat: 'magic', icon: '✨' },
    ],
    special: { id: 'heal', name: 'Healing Light', icon: '💖', desc: 'Heal one friend, yourself or Tutu fully. Also wakes a knocked-out friend.' },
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
    attacks: [{ id: 'star', name: 'Star Bolt', stat: 'magic', icon: '⭐' }],
    special: { id: 'freeze', name: 'Sparkle Freeze', icon: '🧊', desc: 'Magic attack with +1 die. If it hits, no damage, but the monster is frozen and skips its next turn.' },
    bonuses: [
      { id: 'bookSmart', name: 'Book Smart', desc: '+1 die on tests about knowing things (magic, monsters, old places).' },
    ],
    potions: 1,
  },
};

export const CLASS_ORDER = ['knight', 'archer', 'healer', 'wizard'];

export function heroArt(h) {
  return `art/hero-${h.cls}-${h.look}.svg`;
}

export function newHero(cls, look, name) {
  return { cls, look, name, dmg: 0, potions: CLASSES[cls].potions, item: null, aim: 0, pinch: false };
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
