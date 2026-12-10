# Adventure content schema (pq-v4.2)

Each adventure is one JSON file in `data/adventures/`, listed in `data/adventures/index.json`. Adding an adventure needs no code changes:

1. Write `data/adventures/<id>.json` (below).
2. Add an entry to `index.json`.
3. Add any new art to `art/` (WebP; see the art budgets in `tools/budget.mjs`).
4. Bump `"version"` in `package.json` and run `npm run release` (checks everything, rewrites the precache list, sets `CACHE_VERSION`). Commit and push by hand.

`node tools/check-adventure.mjs data/adventures/<id>.json` validates one file (links, monsters, speakers, stickers, allies, item moments).

## index.json entry

```json
{ "id": "my-quest", "file": "data/adventures/my-quest.json", "title": "My Quest",
  "pitch": "One line for the adventure card.", "length": "about 30 min · 2 chapters",
  "cover": "art/cover-my-quest.webp", "gmInfo": ["Paragraphs shown behind the ℹ️ GM info button."],
  "series": "Tutu and the Time Egg", "book": 1 }
```

`series` and `book` are only for a trilogy (pq-v4.3): the setup screen groups the books under one series card.

## Adventure file

| Field | Meaning |
|---|---|
| `id`, `title` | Must match the index entry |
| `start` | First scene id |
| `background` | GM story-screen background, e.g. `art/bg-a3.webp` (shown dimmed; blurred behind fights) |
| `allies` | `["tutu"]` to have Tutu in the party bar (and set `allies` on each fight) |
| `tutuJoins` | `true` if Tutu only appears after an `{ "allyJoin": "tutu" }` effect |
| `allyDefs` | Allies beyond Tutu (below) |
| `buddy` | A non-fighting companion: `{ "id": "pepper", "name": "Pepper", "art": "art/buddy-pepper.webp" }`. Joins with a `{ "buddy": "pepper" }` effect; shows in the party bar, takes no turns |
| `speakers` | `{ "pip": { "name": "Pip", "art": "art/pip.webp" } }`, used by talk scenes, `says`, `hintsBy` and notes |
| `tracker` | Optional party-bar slots: `[{ "id": "bells", "label": "Jingle Bells", "color": "#e8505b", "icon": "🔔" }]`. A slot fills when its flag is set |
| `rescue` | `{ "title", "text" }` for the never-lose rescue beat |
| `tutuLines`, `tutuHit`, `tutuMiss` | Tutu's fight lines (only needed if Tutu is an ally) |
| `stickers` | `{ "id": { "name", "emoji", "color" } }`. Art: `art/sticker-<id>.webp` |
| `startCoinsPerHero` | Coins in the shared purse at the start (e.g. `5` per hero). The purse resets every adventure |
| `monsters` | Monster definitions keyed by id (below) |
| `scenes` | Scenes keyed by id (below) |
| `labels` | (pq-v4.3) `{ "coin": "amber token", "coins": "amber tokens", "potion": "healing berries", "merchantless": true }` |
| `campaign` | (pq-v4.3) `{ "id": "timeEgg", "book": 1 }` for a trilogy book (learned skills carry over, §1.7) |

Text fields support `*italic*` and `**bold**`. `readAloud`, `readAloud2`, `closing` and `successText` are arrays of paragraphs.

### Monster

```json
"crab": { "name": "Snappy Crab", "art": "art/mon-crab.webp", "rank": "weak|normal|champion|boss", "health": 2,
  "stats": { "melee": 2, "ranged": 0, "magic": 0, "armor": 2 },
  "armorFixed": 5,
  "attack": { "name": "Snip Snap", "stat": "melee" },
  "special": { "id": "pinch", "name": "Pinch!", "text": "Ouch, my finger!" },
  "defeated": "The crab scuttles away sideways." }
```

- `armorFixed` (champions and bosses): the monster never rolls armor; a hero hits if biggest die + gear ≥ the number. The card shows a shield badge with the number, and the dice tray says "Need 5".
- `like` (optional): the monster this one is a weaker copy of, e.g. `"grubbleSolo": { "like": "grubble", "health": 3, ... }`. Rules keyed on a monster type (a fight's `giveUp.type`) also match its `like` copies. Use it for one-hero rosters (`roster["1"]`) when a fight is too hard alone; `npm run release` runs the balance test that tells you when.
- Built-in `special.id` values: `pinch` (the hit hero rolls 1 fewer die on their next attack), `smokePuff` (the first time it is hit, the next attack against it rolls 1 fewer die). **`snackSnatch` was removed in v4.2**: a monster never takes the team item.
- Weak monsters can be scared off by Tutu's Big Bark (never champions or bosses).

### Ally (`allyDefs`)

```json
"kim": { "name": "Kim", "art": "art/ally-kim.webp", "health": 3, "stats": { "melee": 2, "armor": 1 },
  "attack": { "name": "Shell Bonk", "stat": "melee" }, "special": { "id": "shellShield", "name": "Shell Shield" },
  "lines": ["Shell power!"], "hit": "Kim spins and bonks it!", "miss": "Oops!" }
```

Allies act after the heroes, are never targeted and never roll gear. `shellShield`: once per fight, when a hero would be hit, ask "Use Shell Shield?"; yes cancels the damage. An ally joins with a `levelUp` grant `{ "kind": "ally", "ally": "kim" }` or an `{ "allyJoin": "kim" }` effect.

### Scenes

Every scene has `type`, `title`, and usually `readAloud`, `gmNote`, `gmRead` (a line the GM reads to the kids) and `next`. Story and talk scenes need no `art` of their own (they use the adventure `background`). Any scene may carry a `fact` card and `effects`.

| type | Extra fields |
|---|---|
| `story` | `says: [{ "who", "text" }]`, `readAloud2` (shown after `says`) |
| `talk` | `speaker`, `lines: [...]` (one tap per line) |
| `choice` | `prompt`, `options: [{ "icon", "label", "next", "cost": { "coins": 2 }, "requires": { "teamItem": "lantern" } }]`. See *Choices* below |
| `test` | `testName`, `stat` (`melee|ranged|magic`) or `statChoice: ["ranged","melee"]` with `statLabels`, `skills: ["kindHeart"]` (bonus ids from `js/classes.js`), `difficulty` (4 Easy, 5 Normal, 6 Hard), `mode` (`group`: succeed if either hero succeeds; `each`: every hero rolls), `success` / `fail`: `{ "text", "next", "effects" }`. In `each` mode use a scene-level `next`. **No `items` block** (removed in v4.2; items only matter at their item moment) |
| `puzzle` | `puzzle` (below), `solveText`, `sticker`, `effects`, `bonus` (id of an optional bonus puzzle scene), `skippable: true` on the bonus scene itself |
| `magicWord` | `word` (capitals), `picture`, `successText`, `sticker` |
| `fight` | `roster: { "1": ["crab"], "2": ["crab","crab"] }` (by party size), `allies: ["tutu","kim"]`, `giveUp: { "type", "atHp", "text" }`, `victory: { "text", "says", "effects", "next" }` |
| `shop` | `speaker`, `says`, `stock` (ids from `GEAR` in `js/classes.js`: `dagger`, `club`, `vest`, `shield`, `potion`), `doneLabel`, `next` |
| `itemMoment` | The team item's one moment (below) |
| `levelUp` | `grants` (below), `readAloud`, `next`. Confetti, glowing portraits, one card per grant, "🎉 Hooray!" |
| `escape` | (pq-v4.3) A giant predator is never fought: see *Escape* below |
| `chapterEnd` | `text`, `sticker`, `next`. Also a **long rest**: everyone heals fully and once-per-fight abilities reset. The player may stop here and continue later |
| `ending` | `closing`, `says`, `sticker`. Ends the adventure |

#### Choices

- A normal choice goes to the picked option's `next`.
- **Pack the Team Bag** (v4.2): `"who": "team", "store": "teamItem"`, options with `"value": "rope|snack|lantern"`, and `hints` (three lines the GM reads; `hintsBy` names the speaker). One pick for the whole party, stored as `run.teamItem`. Every adventure has exactly one.
- `"who": "each"` asks every hero in turn and then goes to the scene-level `next`. With `"store": "flag", "flagPrefix": "toy-"` each pick sets the flag `toy-<value>`.
- `cost.coins`: the coins are taken when chosen; if the purse is short, the option is disabled and shows "Need N more".
- `requires.teamItem`: the option only appears while the team still has that item unused; choosing it uses the item up (A1's "Give him our lantern!").

#### Item moments (v4.2, update-spec §1.9)

Every adventure has **one item moment for each of the three items**, on the main path (the checker enforces it; a `requires.teamItem` option also counts). Rope = shortcuts and rescues, snack = making friends, lantern = finding secrets in the dark.

```json
{ "type": "itemMoment", "item": "rope", "title": "Swing Across!",
  "readAloud": ["…the situation…"], "gmRead": "Who brought the rope?",
  "use":     { "text": ["…what the item does…"], "effects": [{ "weakenNextFight": 1 }], "next": "…" },
  "without": { "text": ["…the fallback, often Tutu being silly…"], "next": "…" } }
```

If the team packed this item and it is unused, a kid screen shows the item glowing and one button "Use the rope! 🪢"; tapping it uses the item up, shows `use.text`, applies `use.effects` and goes to `use.next` (which may skip a later scene, e.g. a balance test). Otherwise the GM screen shows "(Nobody packed the rope)" and `without.text`, then goes to `without.next`. Size rewards so they never look odd: one fewer monster, a shortcut past a test, a coin, a potion or a head start. Never skip a whole fight or a puzzle.

#### Level-up grants

```json
"grants": [
  { "kind": "ally", "ally": "kim" },
  { "kind": "attackBonus", "value": 1, "label": "Twinkle Magic: +1 to every attack" },
  { "kind": "attackDie", "value": 1, "label": "+1 attack die" },
  { "kind": "skill", "byClass": { "knight": "shiningShield", "archer": "rainbowArrow", "healer": "bigHug", "wizard": "giantStar" } },
  { "kind": "teamSkill", "skill": "dinoSmarts" }
]
```

Grants last until the adventure ends (a trilogy carries learned skills into the next book). Class skills are once per fight and show as a fourth tile "✨ New skill". Set `"trilogy": true` on the scene to show the trilogy names (Tail-Shield Stand, Two-Stone Throw, Healing Berries Hug, Thunder Clap).

#### Fact card

```json
"fact": { "title": "Sword Lake", "text": ["…", "…"], "art": "art/fact-a3-lake.webp", "size": "A real lake in the middle of Hanoi 💧" }
```

After the scene's content, a "⭐ Fact!" button opens the card; "Wow! ⭐" closes it, and it is saved to the Fact Book. Real-place art must follow a Wikimedia Commons photo reference, recorded in `art/manifest.json` (`reference: [{ url, title, author, licence, licenceUrl }]`, `creditName`); `npm run release` turns those into `data/credits.json` for Settings → Credits.

#### Escape (pq-v4.3, update-spec §1.6)

```json
{ "type": "escape", "title": "RUN! The Allosaurus!", "predator": { "name": "Allosaurus", "art": "art/esc-allosaurus.webp" },
  "readAloud": ["…"], "safeNeeded": { "1": 3, "2": 4 }, "stompsMax": 4, "difficulty": 5,
  "actions": [ { "id": "run", "icon": "🏃", "label": "Run!", "stat": "ranged" },
               { "id": "hide", "icon": "🌿", "label": "Hide!", "stat": "ranged", "skills": ["sneaky"] } ],
  "safeLines": ["…"], "stompLines": ["…"],
  "escaped": { "text": ["…"], "next": "…" },
  "caught": { "text": ["…"], "effects": [{ "loseItem": "any", "text": "…" }], "next": "…" } }
```

Each hero rolls 1 base die + the action's stat (+1 for a matching skill, +1 for Dino Smarts). A highest die ≥ `difficulty` fills a Safe step; otherwise a Stomp. Tutu fills one Safe step once per escape. Safe full → `escaped`; Stomps full → `caught`, a fail-forward ending with no damage. No item bonuses in escapes.

Puzzle kinds (wrong answers never block; after 2 wrong tries the answer wiggles):

```json
{ "kind": "pickOne", "prompt": "…", "options": [{ "art": "art/x.webp" | "emoji": "🐾", "label": "…", "reaction": "Funny wrong-answer line", "correct": true }] }
{ "kind": "pattern", "prompt": "…", "sequence": [{ "shape": "circle", "color": "red" }], "options": [{ "shape": "square", "color": "blue", "label": "Blue", "correct": true }], "wrongText": "…" }
{ "kind": "match", "prompt": "…", "pieces": [{ "id": "round", "label": "…", "art": "art/…webp", "slot": "circle" }], "slots": [{ "id": "circle", "label": "Circle", "shape": "circle" }] }
{ "kind": "count", "prompt": "…", "emoji": "⚪", "n": 5, "max": 10 }
```

Shapes: `circle`, `square`, `triangle`, `star`, `diamond`. Colours: `red`, `blue`, `green`, `yellow`, `purple`, `orange`, `white`. Always pair colour with a different shape, so colour is never the only clue.

### Effects

| Effect | Meaning |
|---|---|
| `{ "flag": "green" }` | Sets a flag (fills a tracker slot) |
| `{ "coins": 2 }` | Adds coins to the purse. Keep these rare: 2–3 finds per adventure |
| `{ "potion": "roller" }` / `{ "potion": "choose" }` | A potion for the hero who rolled / the GM picks who |
| `{ "sticker": "id" }` | Awards a sticker |
| `{ "weakenNextFight": 1 }` | (v4.2) Next fight: remove the last non-boss monster; if that would leave none or only the boss, the boss (or the lone monster) starts with 1 damage. The fight shows "One less to fight, thanks to your item! ✨" |
| `{ "escapeHeadStart": 1 }` | (v4.2) The next escape starts with 1 Safe step filled |
| `{ "loseItem": "any", "text": "…[item]…" }` | The team dropped its bag item (only if still unused). `[item]` is replaced by its name |
| `{ "allyJoin": "kim" }` | An ally joins mid-adventure (`"tutu"` for a `tutuJoins` adventure) |
| `{ "buddy": "pepper" }` | The buddy joins the party bar |
| `{ "campaignComplete": 1 }` | (pq-v4.3) Marks a trilogy book as done |

## Saves

The saved state carries `schema` (5 = pq-v4.2). `js/migrate.js` upgrades older saves on load, one step at a time; add a step there whenever the saved shape changes.
