# Pocket Quest

A family fantasy role-playing game for iPhone that works offline. A parent runs it as game master for one or two young heroes. Plain HTML, CSS and JavaScript, with no build step and no network calls after install.

## Play

- **Install:** open the site in Safari → Share → **Add to Home Screen**. Open it from the icon while online and wait for **Ready offline ✓** on the home screen.
- **Before a flight:** open the app on the day before (iOS may clear offline files for web apps that are not opened for about a week). Turn on airplane mode, force-quit, reopen: it should load and play.
- **GM tools during play:** ✨ (purple, top right) is GM Magic. 🎲 is a dice roller. The **GM note** under each scene has a hidden **Hold to skip** button.

## Develop

```bash
npm install                 # Playwright, for tests only
npm run serve               # http://localhost:8123/pocket-quest/
npm test                    # WebKit + iPhone 13 profile: full playthroughs, offline, screenshots
```

After adding, removing or renaming any file the app serves, run `npm run precache` (it rewrites the list in `sw.js`), then bump `CACHE_VERSION` in `sw.js`. Art is drawn in code by `npm run art` (`tools/gen-art.mjs`); icons are rendered by `node tools/make-icons.mjs`.

| Path | What it is |
|---|---|
| `index.html`, `app.js`, `styles.css` | Shell, rendering and events, styles |
| `js/fight.js` | Fight engine: dice rules, monster AI, Tutu, never-lose rescue (plain data, saved after every step) |
| `js/play.js` | Scene engine, party bar, tests, puzzles, magic words, fight screen |
| `js/screens.js` | Home, setup, sticker book, settings, GM Magic and dice sheets |
| `js/classes.js` | The four hero classes and items |
| `data/adventures/*.json` | Adventures (see `CONTENT_SCHEMA.md`) |
| `art/*.svg`, `icons/` | Original art drawn in code |
| `sw.js`, `manifest.webmanifest` | Offline pre-cache (cache-first) and install metadata |

## Shipping an update

Bump `CACHE_VERSION` in `sw.js`, commit and push. Open the app online once and tap **Update available — tap to refresh**.

## Decisions (PRD §15 and builder choices)

- **Dice mode:** **App dice** is the default (the child taps the screen to roll), because no real dice are going on the plane. Real-dice mode is in Settings for home play.
- **Monster dice** are always rolled by the app. Only hero rolls go to the child.
- **GM Magic "+1 die"** adds a die to the next hero roll anywhere (attack, armor or test). In real-dice mode the screen asks for one more die.
- **Scene skip:** yes, hidden behind a 0.9-second hold on the button inside the GM note. In a fight, skipping wins the fight.
- **Hero looks:** two colour and hair versions per class, with a mix of skin tones and hair styles. Bright colours, not gender-coded. Easy to change in `tools/gen-art.mjs` (`LOOKS`).
- **Health labels** are kept as in the PRD: Bruised → Hurt → Knocked Out. Tutu: Fluffy → Wobbly → Flop.
- **Big Bark** triggers on Tutu's first turn when 2 or more monsters are standing and at least one is weak (it only affects weak monsters).
- **Tutu's attack target** is the standing monster with the least health.
- **Shield Buddy** asks the Knight ("jump in front?") when a friend is hit, once per fight.
- **Two heroes on a "group" test:** hero 1 rolls first; hero 2 only rolls if hero 1 fails.
- **Potions found "for a hero of the GM's choice"** show a "Who gets the potion?" picker (automatic with one hero).
- **Match puzzle** uses tap-a-piece-then-tap-a-hole. Dragging is not implemented.
- **Shops and coins (v2):** a shared party purse starts with 5 coins per hero and resets every adventure, so coins never pile up. The shop at the start sells one weapon and one armor per hero. Gear never changes the number of dice; it adds to the **biggest number rolled**: 🗡️ Dagger (+1 attacking, 2 coins), 🪵 Big Club (+2 attacking, −1 defending, 3), 🦺 Padded Vest (+1 defending, 2), 🛡️ Big Shield (+2 defending, −1 attacking, 3). The dice tray shows the sum. Gear applies to every hero attack, including both Swipe swings, but not to ability tests. Items can be given back for a full refund before leaving the shop. Coins are found only 2–3 times per adventure (3 coins in Adventure 1, up to 4 in Adventure 2). Each adventure has one merchant partway through who sells only healing potions, at 3 coins each.
- **Hero Kids:** no text, art, names or cards from Hero Kids are used. The dice rules are re-implemented in our own words; all story content is original.
