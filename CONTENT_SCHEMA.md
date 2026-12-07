# Adventure content schema

Each adventure is one JSON file in `data/adventures/`, listed in `data/adventures/index.json`. Adding an adventure needs no code changes:

1. Write `data/adventures/<id>.json` (below).
2. Add an entry to `index.json`.
3. Add any new art to `art/` (SVG), run `npm run precache`, bump `CACHE_VERSION` in `sw.js`.

## index.json entry

```json
{ "id": "my-quest", "file": "data/adventures/my-quest.json", "title": "My Quest",
  "pitch": "One line for the adventure card.", "length": "about 30 min · 2 chapters",
  "cover": "art/cover.svg", "gmInfo": ["Paragraphs shown behind the ℹ️ GM info button."] }
```

## Adventure file

| Field | Meaning |
|---|---|
| `id`, `title` | Must match the index entry |
| `start` | First scene id |
| `allies` | `["tutu"]` to have Tutu in the party bar (and set `allies` on each fight) |
| `speakers` | `{ "pip": { "name": "Pip", "art": "art/pip.svg" } }`, used by talk scenes, `says` and notes |
| `tracker` | Optional party-bar slots: `[{ "id": "green", "label": "Green Jewel", "color": "#3cb371", "icon": "💎" }]`. A slot fills when its flag is set (see effects) |
| `rescue` | `{ "title", "text" }` for the never-lose rescue beat |
| `tutuLines`, `tutuHit`, `tutuMiss` | Tutu's fight lines (only needed if Tutu is an ally) |
| `stickers` | `{ "id": { "name", "emoji", "color" } }` |
| `startCoinsPerHero` | Coins in the shared purse at the start (e.g. `5` per hero). The purse resets every adventure |
| `monsters` | Monster definitions keyed by id (below) |
| `scenes` | Scenes keyed by id (below) |

Text fields support `*italic*` and `**bold**`. `readAloud`, `readAloud2`, `closing` and `successText` are arrays of paragraphs.

### Monster

```json
"crab": { "name": "Snappy Crab", "art": "art/mon-crab.svg", "rank": "weak|normal|tough|boss", "health": 2,
  "stats": { "melee": 2, "ranged": 0, "magic": 0, "armor": 2 },
  "attack": { "name": "Snip Snap", "stat": "melee" },
  "special": { "id": "pinch", "name": "Pinch!", "text": "Ouch, my finger!" },
  "defeated": "The crab scuttles away sideways." }
```

Built-in `special.id` values: `snackSnatch` (a hit on a hero with a Snack eats the snack instead of doing damage), `pinch` (the hit hero rolls 1 fewer die on their next attack), `smokePuff` (the first time it is hit, the next attack against it rolls 1 fewer die). Weak monsters can be scared off by Tutu's Big Bark.

### Scenes

Every scene has `type`, `title`, and usually `art`, `readAloud`, `gmNote`, `gmRead` (a line the GM reads to the kids) and `next`.

| type | Extra fields |
|---|---|
| `story` | `says: [{ "who", "text" }]`, `readAloud2` (shown after `says`) |
| `talk` | `speaker`, `lines: [...]` (one tap per line) |
| `choice` | `prompt`, `options: [{ "icon", "label", "next" }]`. For each hero to pick in turn: `"who": "each"`, `"store": "item"`, options with `"value": "rope|snack|lantern"`, and a scene-level `next` |
| `test` | `testName`, `stat` (`melee|ranged|magic`) or `statChoice: ["ranged","melee"]` with `statLabels`, `skills: ["kindHeart"]` (bonus ids from `js/classes.js`), `items: { "snack": { "label", "consume": true, "consumeText" } }`, `difficulty` (4 Easy, 5 Normal, 6 Hard), `mode` (`group`: succeed if either hero succeeds; `each`: every hero rolls), `success` / `fail`: `{ "text", "next", "effects" }`. In `each` mode use a scene-level `next` |
| `puzzle` | `puzzle` (below), `solveText`, `sticker`, `effects`, `bonus` (id of an optional bonus puzzle scene), `skippable: true` on the bonus scene itself |
| `magicWord` | `word` (capitals), `picture`, `successText`, `sticker` |
| `fight` | `roster: { "1": ["crab"], "2": ["crab","crab"] }` (by party size), `allies: ["tutu"]`, `giveUp: { "type", "atHp", "text" }` (boss gives up at that health and the rest run away), `victory: { "text", "says", "effects", "next" }` |
| `shop` | `speaker`, `says`, `stock`: shop item ids from `GEAR` in `js/classes.js` (`dagger`, `club`, `vest`, `shield`, `potion`), `doneLabel`, `next`. Gear goes on the hero picked in the tabs; potions ask which hero gets them |
| `chapterEnd` | `text`, `sticker`, `next`. The player may stop here and continue later |
| `ending` | `closing`, `says`, `sticker`. Ends the adventure |

Puzzle kinds (wrong answers never block; after 2 wrong tries the answer wiggles):

```json
{ "kind": "pickOne", "prompt": "…", "options": [{ "art": "art/x.svg" | "emoji": "🐾", "label": "…", "reaction": "Funny wrong-answer line", "correct": true }] }
{ "kind": "pattern", "prompt": "…", "sequence": [{ "shape": "circle", "color": "red" }], "options": [{ "shape": "square", "color": "blue", "label": "Blue", "correct": true }], "wrongText": "…" }
{ "kind": "match", "prompt": "…", "pieces": [{ "id": "round", "label": "…", "art": "art/…svg", "slot": "circle" }], "slots": [{ "id": "circle", "label": "Circle", "shape": "circle" }] }
{ "kind": "count", "prompt": "…", "emoji": "⚪", "n": 5, "max": 10 }
```

Shapes: `circle`, `square`, `triangle`, `star`, `diamond`. Colours: `red`, `blue`, `green`, `yellow`, `purple`, `orange`, `white`. Always pair colour with a different shape, so colour is never the only clue.

### Effects

`[{ "flag": "green" }]` sets a flag (fills a tracker slot) · `[{ "potion": "roller" }]` gives the hero who rolled a potion · `[{ "potion": "choose" }]` lets the GM pick which hero gets it · `[{ "loseItem": "snack", "text": "…" }]` removes that hero's item if they have it · `[{ "sticker": "id" }]` awards a sticker · `[{ "coins": 2 }]` adds coins to the purse (keep these rare: 2–3 finds per adventure).
