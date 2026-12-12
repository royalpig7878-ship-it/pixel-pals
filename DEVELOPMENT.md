# Pixel Pals – Development Guide

A pixel-art virtual pet simulator built with **Phaser 3.90**, **Vite 8** and plain JavaScript (ES modules).
Internal resolution **480×270**, scaled by whole numbers where possible.

Current status: **Phase 6 (Progression) complete.** See `TODO.md` for what comes next.

---

## Running the game

Requires Node.js 20+ (developed on Node 24).

```bash
npm install          # once
npm run dev          # dev server -> http://localhost:5173
npm run build        # production build -> dist/
npm run preview      # serve the production build
npm test             # unit tests (node:test, no extra dependencies)
npm run assets       # regenerate all placeholder art into public/assets/
npm run sounds       # regenerate all placeholder sounds into public/assets/audio/
npm run assets:preview   # writes asset-preview.png: an enlarged contact sheet of the art
```

Add `?debug` to the URL for the debug overlay and keys (see below).

**Playable build on GitHub Pages:** `docs/` is a generated copy of the built game, served by
GitHub Pages from the `main` branch, `/docs` folder. To update the online version, rebuild it with
`npx vite build --outDir docs`, then commit and push. Never edit files in `docs/` by hand.

### Controls

| Action | Mouse / touch | Keyboard |
| --- | --- | --- |
| Choose an egg | Tap an egg (tap again or Choose to confirm) | Left/Right + Enter, Esc = back |
| Warm the egg / hatch it when ready | Tap the egg | Space or E |
| Name your pet | On-screen keyboard | Type; Backspace; Esc clears; arrows + Enter drive the on-screen keys |
| Walk somewhere | Tap the floor | Arrows / WASD (direct control) |
| Pet your creature | Tap the creature | Space |
| Use furniture | Tap it (a pointer appears on hover) | E (nearest object) |
| Go to another room | Tap a door, or the house button (bottom left) | 1–5, or M for the room menu |
| Activities menu | Paw button (bottom left); `<` `>` browse other rooms | Q; Left/Right browse rooms; Esc closes |
| Pick a food (feeding) | Tap a food in the pantry grid; "Not now" cancels | Arrows + Enter/Space/E; Esc cancels |
| Play together (feather wand) | Move / drag the pointer | Arrows / WASD move the feather; Space or E stops |
| Pet journal (profile, memories, likes, awards) | Book button (bottom left); tabs; `<` `>` turn pages | J; Left/Right tabs; Up/Down pages; Esc closes |
| Bag (use food, care items, toys) | Bag button (bottom left); tabs; tap an item, then Feed / Use / Play | B; Tab / Q / E switch tabs; arrows + Enter; Esc closes |
| Shop | Shop button (bottom left) or the coin counter | C; same keys as the bag |
| Mini-games | Tap the arcade in the Playroom, pick a game | Choose with arrows + Enter; Esc quits a game |
| Berry Catch | Tap / drag where the pet should go | Left/Right or A/D |
| Memory Match | Tap cards | Arrows move the cursor, Enter/Space turns a card |
| Hop Hop | Tap anywhere to jump | Space / Up / W |
| Tidy up a knocked-over plant | Tap it | E when nearby |
| Pause menu (sound and music volume, fullscreen, save & quit) | Menu button (bottom right) | Esc or P |
| Menus | Tap buttons | Arrows + Enter/Space |

Furniture actions: **bed** = nap (menu: "Go to bed" for a full night's sleep), **bathtub** = bath
(+hygiene, washes off dirt), **sink** = brush teeth, **food bowl** = feed (opens the food picker),
**medicine shelf** = give medicine, **toy basket** = play together with the feather wand,
**fridge** = peek (+ sometimes finds a snack for the pantry), **sofa** = rest (+energy), **TV** = watch
(+happiness), **scratching post** = scratch (cats, foxes and monsters only), **ball / duck / yarn** = play,
**lamps / sconce / pendant** = light switch, **window** = gaze outside, **doors** = go to the next room,
everything else = investigate. Tapping a sleeping pet wakes it (it is grumpy about it).

**Arcade cabinet** = mini-games, **toy chest** = play with an owned toy, **beanbag** = rest
(Playroom, Phase 6).

Rooms: Bedroom ↔ Bathroom, Bedroom ↔ Living Room ↔ Kitchen ↔ Playroom. Choosing a room or an activity in
another room makes the pet walk there door by door.

### Debug mode (`?debug`)

Overlay with FPS, time-of-day phase, current AI behaviour, recent animation-state transitions,
species, hidden personality and raw need values (egg phase: incubation %, crack stage, warmth).
`T` cycles time of day · `L` lowers needs · `R` refills needs · `F` speeds up need simulation (×1 / ×60 / ×600)
· `H` makes the egg ready to hatch now · `G` ages the pet to its next growth stage (plays the
growth/evolution scene).
`window.game` and `window.gameState` are exposed in the console.

---

## Project structure

```
index.html                  Page shell (#game-root > #game-container)
vite.config.js              base './' so dist/ works from any path; Phaser in its own chunk
public/assets/              Served as-is. GENERATED placeholder art (see "Assets")
  ASSETS.md                 Frame layouts artists must keep when replacing art
tools/
  generate-assets.mjs       Generates every placeholder PNG + bitmap font
  generate-sounds.mjs       Generates every placeholder sound (WAV) into public/assets/audio/
  audio/synth.mjs           Tiny offline chiptune synth (tones, noise, filters, echo, WAV writer)
  audio/sounds.mjs          The sound effects and the two music loops, as code
  preview-assets.mjs        Contact sheet of the art for visual review
  lib/png.mjs, canvas.mjs   Dependency-free PNG encoder and pixel canvas
  art/*.mjs                 Procedural pixel art: palette, font, creatures, eggs, furniture, home (Phase 3 furniture), rooms, UI
tests/                      node:test unit tests for the Phaser-free systems
src/
  main.js                   Boots GameState + Phaser, installs scaling, save-on-hide
  style.css
  config/
    constants.js            Resolution, depth layers, scene keys, event names, colours
    gameConfig.js           Phaser config (pixelArt, roundPixels, FIT into integer container)
    scaling.js              Integer / device-pixel-aware scaling
    debug.js                ?debug flag
  core/
    GameState.js            THE single source of truth (pet, needs, rooms, memories, settings)
    EventBus.js             Tiny emitter used by GameState (Phaser-free)
    Cancel.js               CancelToken + wait() + random helpers for async behaviours
  data/                     ALL content is data
    creatures.json          8 species: category, rarity, stats, personality pool, names, stages, sprites
    animation-sets.json     Shared animation row layouts (creatures reference one by name)
    eggs.json               Rarity tiers, egg offer rules, egg types (hatch time, warmth, creature pools)
    resolve.js              Pure content resolution (attaches animation sets), shared with tests
    personalities.json      8 personalities: behaviour weights, signatures (discovery), likes, need rates, reactions
    evolution.json          Life stages (size, speed, need rates), 5 evolution forms + weights, birthdays, streak & discovery rules
    preferences.json        Pastime kinds (which furniture actions count as what), favourite discovery rules
    needs.json              Need rates, colours, icons, health/sleep/offline rules, care/sickness/dirt/request rules
    food.json               Foods (category, icon, effects, tags), categories, starter pantry, fridge finds
    items.json              Care items (medicine, vitamins) and toys (squeaky mouse, bubble wand)
    shop.json               Shop tabs, prices, daily limits for rare foods, daily special discount
    progression.json        Coin rewards (daily bonus, special events), daily task pool, achievements
    sounds.json             Sound effects + music: file, volume, pitch variation, repeat gap; emote sounds
    minigames.json          Mini-game rules: length, star thresholds, coin rates, need effects, item drops
    furniture.json          Furniture: texture, frames/animations, layer, footprint, approach, actions + activity configs
    rooms.json              5 rooms: surfaces, walkable area, lighting, ambience, furniture + doors, activities
    assets.json             Shared asset manifest + named frame indices
    index.js                Data export + frameIndex(sheet, name)
  systems/
    NeedsSystem.js          Pure needs simulation incl. offline progression (tested)
    SaveSystem.js           Versioned saves, backup slot, migrations, export/import (tested)
    TimeSystem.js           Day phases, duration/age formatting
    AnimationSystem.js      Builds Phaser animations from creature/egg data
    AnimationStateMachine.js  Base/one-shot animation states with priorities (tested)
    EggSystem.js            Egg offer, creature odds/rolls, incubation, warming, name rules (tested)
    RoomSystem.js           Builds rooms from data; lighting, glows, steam; walkable area; paths; active furniture
    HomeNavigation.js       Door graph, routes (BFS), activity menu, creature restrictions (tested)
    InventorySystem.js      Pure inventory over player.inventory: counts, staples, add/consume, food list (tested)
    CareSystem.js           Pure care rules: feeding, boredom, dirt, sickness, medicine, requests (tested)
    EvolutionSystem.js      Pure aging, stages, care log, evolution metrics/scores/form choice, birthdays (tested)
    PersonalitySystem.js    Pure personality record + discovery, blended weights, pastimes/favourites, care streak (tested)
    CurrencySystem.js       Pure wallet: earn/spend with a short ledger and lifetime totals (tested)
    ShopSystem.js           Pure shop rules: daily special, prices, limits, buying (tested)
    ProgressionSystem.js    Pure stats, daily tasks (seeded per local day), achievements, event rewards (tested)
    MiniGameSystem.js       Pure mini-game rules: who can play, stars, rewards, bests, memory board/score (tested)
    AudioSystem.js          Plays effects/music from events; volumes from settings; music cross-fades
    sfx.js                  sfx('key') / music('key') helpers: emit events, so nothing depends on audio
    BehaviorSystem.js       Autonomous pet AI, player commands, activities, feeding/bath/bedtime/medicine/wand flows, travel
  entities/
    Pet.js                  On-screen view of the pet (sprite, shadow, emotes, thought bubbles, care look, movement)
    EggView.js              On-screen egg in its nest (cracks, wobbles, warming, ready state)
    Furniture.js            Placed furniture (hit areas, approach points, states/animations, doors, toy rolling)
  scenes/
    BootScene.js            Loads the font
    PreloadScene.js         Loads everything the data files reference; registers animations
    MainMenuScene.js        Title screen, Continue / Get an Egg / Fullscreen
    EggSelectScene.js       Pick one of the offered eggs (rarity, description, hatch time)
    HomeScene.js            The home: egg phase OR one pet, room + door transitions, AI, input, lighting, autosave
    UIScene.js              HUD overlay: name/age, needs or incubation, room/activity buttons, banners, toasts, pause
    HatchScene.js           Hatching cutscene + creature reveal over the paused home
    NamingScene.js          Name entry (on-screen + physical keyboard); performs the hatch
    MiniGameScene.js        Mini-game shell over the paused home: intro, countdown, HUD, results
  minigames/
    BerryCatch.js           Catch falling fruit, dodge pebbles
    MemoryMatch.js          Turn over cards, find the 6 pairs
    HopHop.js               Auto-runner: jump over blocks, grab stars, 3 hearts
  ui/
    PixelText.js            Crisp bitmap text with drop shadow, whole-pixel alignment
    NineSlice.js            Renderer-agnostic 9-slice panels
    PixelButton.js          Buttons + MenuList keyboard navigation
    NeedsHud.js             Need meters
    IncubationHud.js        Incubation progress bar + countdown
    RarityStars.js          1-4 star rarity display
    HomeMenus.js            Room picker + contextual activity menu popups
    FoodMenu.js             Food picker grid (feeding); favourites ♥, known dislikes x
    Journal.js              Pet journal: profile, memories, likes, awards (daily tasks + achievements)
    ItemBrowser.js          Shared item-grid modal (tabs, info box, action button) for the bag and shop
    BagMenu.js              Inventory: feed, use or play with what you own
    ShopMenu.js             Shop: prices, daily special, sold out / owned / too expensive
    GameMenu.js             Arcade game picker (bests, fewer-coins notice)
```

---

## Architecture decisions

### ADR-1: One HomeScene with a RoomSystem instead of one Scene per room
The brief suggested `BedroomScene`, `BathroomScene`, ... Each Phaser scene owns its own display list,
so per-room scenes would push us to create a pet per room or to move a sprite between scenes.
Instead, **HomeScene owns exactly one `Pet`** and `RoomSystem.build(roomId)` tears down and rebuilds
only the room (surfaces, furniture, lighting) around it. Room transitions in Phase 3 become:
walk to the door → fade → `rooms.build(next)` → place the same pet at the entrance.
Room-specific behaviour will live in small per-room modules/data, not in separate scenes.
`MiniGameScene` will still be a separate scene (it really is a different mode).

### ADR-2: GameState is the single source of truth; entities are views
`core/GameState.js` holds all persistent data (pet identity, needs, personality, position, room state,
memories, settings, timestamps). `Pet.js` only renders and moves. Systems write through GameState
methods (`adjustNeeds`, `setSleeping`, `roomState`, `addMemory`), which emit events the HUD listens to.
This is what guarantees the pet is never duplicated between rooms or scene restarts.

### ADR-3: Core simulation is Phaser-free and unit-tested
`NeedsSystem`, `SaveSystem`, `TimeSystem`, `GameState`, `EventBus` and `scaling.computeScale` do not
import Phaser, so `npm test` runs them in plain Node with no test framework dependency.

### ADR-4: Content is data
Creatures, personalities, needs, furniture, rooms and the asset manifest are JSON in `src/data/`.
Adding a creature or a piece of furniture needs no code changes (see recipes below).
Animations are generated from creature data: key format `"<spriteKey>:<anim>"`.

### ADR-5: Needs model
- Every need is **0–100 satisfaction, higher is better** (a full Hunger bar = well fed).
- Decay is per real-time hour (`needs.json`), scaled per creature (`baseStats.needRates`).
- Energy regenerates while asleep; happiness/hygiene/affection decay slower while asleep.
- Health only changes when other needs are neglected (< 20) or all comfortably met (≥ 50).
- Needs tick from **wall-clock time** (`Date.now()`), not frame deltas, so background tabs catch up.
- **Offline progression**: on load, time away is simulated in 5-minute steps at **half rate**, capped
  at 72 h, and needs never drop below a floor (10, health 35) while away. The pet naps by itself
  when exhausted and wakes when rested. Gaps > 5 minutes during play use the same path.
- Rates are deliberately gentle: from full, Hunger empties in ~16 h of play (~33 h away).

### ADR-6: Autonomous behaviour as cancellable async functions
`BehaviorSystem` runs a loop: pick a behaviour by weighted random (personality weights × need and
time-of-day modifiers, with a repetition penalty), then `await` it. Every behaviour receives a
`CancelToken`; `command(fn)` cancels the current one and runs a player-requested action next.
This keeps behaviours readable (walk → wait → emote) while staying instantly interruptible.

### ADR-7: Pixel-perfect rendering
`pixelArt: true` + `roundPixels: true`, internal 480×270. `scaling.js` sizes the container to the
largest whole multiple **in device pixels** (correct on 125%/150% Windows scaling), falling back to
fill-the-screen when a whole multiple would waste > 25% of the space (phones in portrait).
Text is a generated bitmap font (5×7 glyphs); UI panels use a custom 9-slice built from plain
Images so it also works with the Canvas renderer.

### ADR-8: Saves
`SaveSystem` stores `{version, savedAt, data}` in localStorage under `pixelpals.save`, keeps the
previous save in `pixelpals.save.backup` (used automatically if the primary is corrupted),
supports per-version migrations, and has `exportString()/importString()` ready for an
export/import screen. Autosave every 20 s, on tab hide/close, and on leaving the home.
Falls back to in-memory storage if localStorage is unavailable (private mode).

### ADR-9: Assets live in `public/assets` and are generated
Phaser loads by URL, so assets sit in Vite's `public/` (copied verbatim to `dist/`) rather than
`src/assets`. All current art is produced by `tools/generate-assets.mjs` (no image tools or
dependencies needed). Real art replaces these files one-for-one; layouts are documented in
`public/assets/ASSETS.md`.

### ADR-10: Eggs, rarity and odds
- `eggs.json` defines **rarity tiers** (label, stars, weight), the **offer** (how many eggs the
  selection screen shows; `always` eggs first, the rest drawn by `offerWeight` without repeats) and
  **egg types** (hatch minutes, warming rules, sprite, creature pool).
- Creature chance inside an egg = `poolEntry.weight (default 1) × rarities[creature.rarity].weight`,
  normalised. A creature's global rarity therefore always matters, and each egg can still bias its
  pool. `creatureOdds()` returns exact chances (tested against 20 000 rolls per egg).
- **The creature is rolled when the egg is chosen** and stored hidden in the save
  (`egg.creatureId`). Rolling at hatch time would let a player reload to re-roll.
- Incubation is timestamp-based (`laidAt`, `hatchAt`, `warmth`), so it advances while the game is
  closed with no catch-up code. Warming (tapping the egg) shaves `warmSecondsPerPat` off, capped at
  `maxWarmSeconds`. Crack stages appear at 66 % / 85 % / 95 %.
- Hatch times are short (3–8 min) for the prototype; they are pure data.

### ADR-11: Animation state machine
`AnimationStateMachine` (engine-agnostic, unit-tested) owns every animation change on a pet.
**Base states** loop (`idle, walk, sad, sleep`); **one-shots** (`happy, look, blink`) play over
the base and return to it. `set(base)` always wins and interrupts one-shots, so movement never
waits for a reaction. One-shots interrupt equal or lower priority ones and are refused otherwise;
`blink` only plays during idle; nothing plays over `sleep`. Missing clips fall back
(`sad → idle`) or are skipped, so a future creature can ship with fewer animations. `Pet.play()` /
`Pet.playOnce()` keep their old signatures and route through it, so BehaviorSystem didn't change.

### ADR-12: The egg phase has no pet record
While incubating, the save holds `data.egg` and `data.pet === null`. Nothing pretends an egg has
needs. HomeScene shows an `EggView` instead of a `Pet`, and UIScene shows the incubation HUD
instead of needs. `gameState.hatch({name})` is the single moment the egg becomes a pet: it
creates the pet record (born **now**, when the player watches it hatch, not when the timer ran
out), clears the egg, logs a `hatched` memory and saves. HatchScene and NamingScene change no game
state before that, so closing the tab mid-hatch simply replays the hatch with the same creature.

### ADR-13: Shared creature body plan
All 8 placeholder species are drawn by one parametric renderer (`tools/art/creatures.mjs`) from
a small spec (palette, ears, tail, eye style, markings, wings…). That keeps proportions, outline
weight and animation timing identical across species, which makes them easy to swap for hand-drawn
sheets later: a replacement only has to keep the `standard_32` row layout.

### ADR-14: Doors and travel between rooms (Phase 3)
Rooms are joined by **doors**: ordinary wall furniture (`door_wood`, `door_white`) whose
*placement* in `rooms.json` carries `"door": {"to": roomId, "arrive": uid of the matching door}`.
`systems/HomeNavigation.js` is Phaser-free: `findRoute` (BFS over doors), `validateDoors` (every door
leads back through its partner; every room reachable), `activityMenu`, `canPerform`.
Travel is a behaviour (`BehaviorSystem.travelTo`): walk to the door → `HomeScene.passThroughDoor`
(door opens, pet steps in and fades, camera fades, `rooms.build(next)` around the **same Pet
instance**, pet fades in at the partner door and steps out, door closes) → next hop.
- The view always shows the pet's room: `GameState.setCurrentRoom` updates `home.currentRoom` and
  `pet.position.room` together and emits `ROOM_CHANGED` (HUD banner).
- A doorway is never interrupted half-way (`BehaviorSystem.uninterruptible`): a new command waits for
  the hop to finish, then the journey yields to it. World input is ignored while a transition runs.
- On load the pet's room is used; a pet that is asleep is put in a room with a bed (`roomWithAction`).
- No autonomous room changes yet: the pet only travels when the player asks (Phase 4/5: needs-driven).

### ADR-15: Data-driven activities and contextual menus (Phase 3)
Furniture actions with a `duration` are run by one generic routine, `BehaviorSystem.performActivity`:
walk to the approach point, optionally hop onto/into a `spot` (`inside` draws the pet behind the
furniture, e.g. sitting in the tub), set the furniture `state` (frame or animation), loop a creature
`anim` (optionally `settle` into another), emit `fx` / hops / wobbles, then apply `needs` and restore
`after`. Interrupted activities apply needs proportionally. `requires.categories` limits who can use
it (the pet sniffs and refuses otherwise). Bathing, brushing, eating, fridge, sofa, TV and scratching
are all just JSON in `furniture.json` - new ones need no code.
Each room lists `activities` (label → furniture uid + action). The paw button shows the **current
room's** activities first and lets the player browse other rooms (`<` `>`), labelled "walks to the
...". Choosing one sends `DO_ACTIVITY`; the home turns it into travel + `useFurniture`. Menus
(`ui/HomeMenus.js`) only emit requests and set `UI_MODAL` so the home ignores taps meanwhile.
Room ambience is data too: `lighting.overlay` per phase, `lightBeam`, `ambient.dustMotes`,
`ambient.steam` (fixed point, or tied to a furniture uid while it is active); `light.whenActive`
glows (the TV) only show while in use. `eat` was added to the shared animation set (row 7).

### ADR-16: One inventory for food and care items (Phase 4)
`player.inventory` is a plain `{ itemId: count }` map; `InventorySystem.js` is pure functions over
it, reading definitions from `food.json` (foods, categories, starter pantry, fridge finds) and
`items.json` (care items such as medicine). Food and items share one 16×16 icon sheet
(`ui/food.png`, the `icon` index). **Staple** foods (kibble, apple) never run out, so a pet can
always be fed and the game is never stuck before the Phase 6 shop exists. Every new game, and every
migrated save, starts with the starter pantry.

### ADR-17: Care rules are pure and live in CareSystem (Phase 4)
What a food, medicine, activity or neglect does is decided by pure functions in `CareSystem.js`
using `needs.json` (`care`, `sickness`, `dirt`, `requests`, `happinessCoupling`); `GameState`
applies the results (`feed`, `giveMedicine`, `applyActivity`, `takeNeedRequest`,
`findInFridge`) and emits events; `BehaviorSystem` only plays the scenes (walking, animations,
emotes, toasts) and the UI only presents choices. This keeps every rule unit-tested.
Fairness choices (brief: "avoid unfair or excessively punishing decay"):
- Sickness is deterministic, not random: health < `sickBelow` (40) → sick; health ≥
  `recoverAbove` (70) → better on its own. Medicine cures at once. Offline health never goes below
  `healthFloor` (35), so a long absence can make a pet sick but never worse.
- Refusals (too full for a meal, healthy pet refusing medicine, too tired to play) never consume
  the item.
- Boredom only shrinks the *happiness* gain of repeating the same activity within 20 minutes;
  hygiene/hunger/energy effects are never reduced.
- Treats are fine up to 3 a day; after that they give half the joy and cost a little health.

### ADR-18: Pet look reflects care state (Phase 4)
`Pet.setCareState({dirt, sick, tired, speedMultiplier})` is driven by HomeScene from
`NEEDS_CHANGED` / `PET_CONDITION_CHANGED`: a dirt overlay sheet (same 32×32 anchor as creature
sheets, so it fits every species), stink/fly particles, a pale-green tint and sneeze drops when
sick, yawns when tired, slower walking when sick/tired. Need requests use a `thought` emote with
the need's icon drawn inside (`Pet.showThought`).

### ADR-19: Aging by elapsed time, stages in data (Phase 5)
Age is `now - pet.bornAt` (real time, so it continues offline). `creatures.json` `growthStages`
gives each stage's `minAgeHours` (baby 0, child 24, teen 72, adult 168, elder 720 h — prototype
values); `evolution.json` `stages` gives each stage's frame size, art proportions, walk speed and
need-rate multipliers. `GameState.checkGrowth(now)` runs on every update and after offline catch-up;
it steps through every stage in order (a long absence still records each one), writes memories and
emits `PET_STAGE_CHANGED`. HomeScene plays a growth scene (flash, sparkles, sprite swap) as an
uninterruptible behaviour command; a sleeping pet just changes. Each stage (and each adult/elder
form) has its own sprite sheet, named by `spriteName(stage, form)` and registered automatically by
`resolveCreatures`; child is 32×32, teen and older 40×40 (the Pet view sizes its hit area, emotes
and dirt overlay from the frame).

### ADR-20: Evolution is a deterministic score, not a dice roll (Phase 5)
When the pet becomes an adult, `chooseForm` scores the five forms (sunny, swift, cozy, wild,
mystic) and takes the highest; ties go to `formOrder`. Inputs (all 0..1, see `evolutionMetrics`):
wellbeing (time-weighted average of needs from the care log), affection, consistency (days with
player interaction / days alive), neglect and grime (share of time with critical needs / dirt),
activity shares (play / rest / explore / mischief, counted from pastimes) and food shares (sweet,
healthy, hearty, magic, strange tags from meals). Each form's `weights` in `evolution.json` dot
with those metrics plus a `base`. The player can see the current leaning in the journal (bars plus
the leading form's hint), so evolution is influenced, explainable and testable. The form is kept
for the elder stage. Neglect leads to "wild", which is a look, not a punishment.

### ADR-21: Personality discovery, preferences and relationship (Phase 5)
Each pet has a primary personality (from the species pool) and a secondary one (a weaker trait,
35% blend into behaviour weights, half-weight need rates). Both are hidden: whenever the pet
*chooses* a behaviour that is one of its personality's `signatures` and completes it, it counts as a
clue (90 s cooldown). 2 clues → a hint (the personality's `hint` text), 5 → revealed (memory,
journal, name tooltip); then 4 more for the secondary. Player commands never count, so discovery
comes from watching the pet.
Pastimes: `preferences.json` maps furniture actions to pastime kinds (play_ball, nap, investigate,
mischief...). Every pastime is counted (evolution metrics + "does most often"); a species'
`favoriteActivities` become *discovered* after 3 times (memory, journal), and are 1.5× as
enjoyable; personalities' `likes` add their own multipliers. Foods have `dislikedFoods`
(less filling, -happiness, remembered and marked in the picker).
Relationship: interactions mark calendar days; consecutive days build a care streak (memories at
3/7/30/100 days) that boosts affection gains by up to +50%, and the day log feeds "consistency".
Personality-specific behaviours: zoomies, snooping in cupboards/fridge, knocking over plants
(persisted per room until the player tidies up), hiding behind furniture, flopping for a floor nap,
exploring other rooms, startles, cuddle requests (petting then is worth more), boredom.

### ADR-22: Coins, shop and the bag (Phase 6)
One currency, `player.coins`, changed only through `GameState.earn/spend` (CurrencySystem keeps a
30-entry ledger and lifetime totals for achievements). Coins come from mini-games, the daily bonus
(10 + 2 per care-streak day, max +20), daily tasks, achievements and special events/discoveries
(memories listed in `progression.json` `eventRewards`: growing up, evolving, birthdays, discovering
a favourite or the personality, streak milestones), so they reward caring, not grinding.
The shop sells what Phase 6 can use: foods, treats, care items, toys. Staples (kibble, apples) stay
free and unlimited; rare foods are limited per day; toys are bought once and never wear out. One
food/treat a day is the special at half price (picked from a hash of the local date, so it is the
same all day and the same after a reload). Furniture, wallpaper, flooring, decorations and
accessories go in with Phase 7 customization. The bag shows everything owned: foods are served in
the kitchen bowl (the pet walks there), care items are used on the spot, toys are played anywhere.

### ADR-23: Daily tasks and achievements derive from stats (Phase 6)
GameState counts events in `player.stats` (`meals`, `meal:<category>`, `player:<pastime>`,
`games`, `stars3`, `bought`, `coinsEarned`...). Daily tasks (3 a day from a pool, seeded by the
local date, never two on the same stat) store the stat's value at the start of the day and are done
when it has risen by the goal. Achievements are goals over the same stats plus derived values
(`memory:<type>`, `best:<game>`, `streak`), so old saves earn what they already deserve on first
load. Each unlock pays coins, adds an achievement memory and a toast, and fills the trophy shelf.
All checks run in one `#progress()` pass after anything that changes stats.

### ADR-24: Mini-games are separate scenes that only report points (Phase 6)
The arcade launches `MiniGameScene` over the paused HomeScene (UI hidden); the game module gets a
small context (`makePet`, `addPoints`, `setStatus`, `finish`) and knows nothing about rewards.
`GameState.finishMiniGame(game, score)` turns the score into stars, coins, need changes (scaled by
stars and by whether the pet enjoys mini-games), a possible item drop (2+ stars), bests, memories
and stats. Tired (energy < 15), sleeping or sick pets refuse to play. Coins are halved after 5 plays
of the same game per day, so the arcade is fun but not the best way to earn. A new game is a module
in `src/minigames/` plus an entry in `minigames.json`.

### ADR-25: Sound through events, placeholder audio generated (early Phase 8 work)
Code never touches audio directly: it calls `sfx('key')` / `music('key')`, which emit events, and
the game's existing events (coins, achievements, growing up, sickness, sleep, menus) are mapped to
sounds inside `AudioSystem`. Emote sounds and furniture-activity sounds (`sound`, `loopSound`,
`loopSoundEvery` on an action) are data. Volumes are the player's `sfxVolume` / `musicVolume`
settings (pause menu: Off / Low / Mid / High) times each sound's `volume` in `sounds.json`; per-sound
`minGap` stops rapid repeats and `vary` gives small pitch changes so repeated sounds feel alive.
Settings can be read before a save is loaded (title screen) and a new game keeps them.
Browsers block audio until the first tap/click: music asked for earlier starts at that moment.
All 45 effects and both music loops (cozy home tune, upbeat mini-game tune) are generated by
`npm run sounds` as WAV files (~2.4 MB), like the placeholder art; final audio can replace each
file without code changes. A missing sound only logs a warning; the game still starts.

### ADR-8e: Save version 5
`SAVE_VERSION` is 5. `MIGRATIONS[4]` adds `player.stats`, `ledger`, `achievements`, `daily`, `shop`
and `minigames` and keeps coins and inventory. The first load of a day pays the daily bonus and
picks the day's tasks; achievements already earned are unlocked (and paid) on that load.

### ADR-8d: Save version 4
`SAVE_VERSION` is 4. `MIGRATIONS[3]` rebuilds `pet.personality` as the discovery record (keeps the
primary and the old revealed flag; the secondary comes from a hash of the pet uid, so it is stable),
adds the evolution care log (keeps old food points), `relationship`, `birthdays`,
`preferences.dislikedFoods/pastimes`. On load the pet then grows to its real age.

### ADR-8c: Save version 3
`SAVE_VERSION` is 3. `MIGRATIONS[2]` adds `pet.condition` and `pet.care` and marks the save so
`GameStateStore.load()` adds the starter pantry to the existing inventory exactly once (pantry
contents come from `food.json`, which the pure migration function does not see).

### ADR-8b: Save version 2
`SAVE_VERSION` is 2. `MIGRATIONS[1]` (in `GameState.js`) upgrades Phase 1 saves: adds `egg: null`
and `pet.origin: null`. Phase 1 saves load straight into the home with their existing pet.

---

## Recipes

**Add a creature:** add an entry to `creatures.json` (id, category, rarity, `baseStats`,
`personalityPool`, `nameSuggestions`, `growthStages`, `sprites`) with `"animationSet": "standard_32"`
(or its own `animations` block), drop the sheet into `public/assets/pets/`, and add it to at least
one egg pool in `eggs.json`. A data-integrity test fails if a creature cannot hatch from any egg.
For a placeholder, add a spec to `SPECIES` in `tools/art/creatures.mjs` and run `npm run assets`.

**Add an egg type:** add an entry to `eggs.json` `eggs` (name, rarity, `offerWeight`,
`hatchMinutes`, warming rules, sprite, `shellColor`, `pool`). Placeholder art: add a design to
`EGG_DESIGNS` in `tools/art/eggs.mjs`.

**Add furniture:** add an entry to `furniture.json` (texture, `layer`: wall/floor/decal,
`footprint` for floor items, `approach` offset, `actions` with a `primary`), then place it in a
room's `furniture` list in `rooms.json`. Built-in actions: `inspect, nap, play, gaze, nudge,
toggleLight, enter, bedtime, medicine, wand`; an action with `"select": "food"` opens the food
picker (the bowl); any other action is a timed activity configured in JSON (ADR-15, see
`bathtub_claw` for a full example). Multi-frame items declare `frames` (and optional `animations`).

**Add a food:** add an entry to `food.json` `foods` (name, `category`, `icon`, `effects`, `tags`,
optional `staple` / `messy` / `description`), draw its icon in `tools/art/food.mjs` (the key order
there is the icon order) and run `npm run assets`. `tests/care.test.js` checks icon indices, every
creature's `favoriteFoods`, the pantry and the fridge pool.

**Add an evolution form:** add it to `evolution.json` `forms` (name, description, hint, `weights`
over the metrics, `base`, `art`: tint/mark/accessory/size tweaks) and `formOrder`, list it in a
creature's `evolution.forms`, and run `npm run assets` (adult and elder sheets are generated per
form). `tests/development.test.js` checks metric names and that every sprite exists.

**Add a pastime / autonomous behaviour:** write `async name(t)` in BehaviorSystem, give it a weight
in each personality's `behaviorWeights` (add it to `signatures` if it should reveal a personality),
and map it to a pastime kind in `preferences.json` (`"name"` or `"furniture_id:action"`) so it
counts towards evolution and favourites.

**Add a care item or toy:** add it to `items.json` (care items: `usable` + `effects`; toys:
`"category": "toy"`, `maxOwned: 1`, `play` effects) and its icon to the end of
`tools/art/food.mjs`; add toys to the `toys` pastime in `preferences.json`. Sell it by adding it to
`shop.json` `stock` (tab, price, optional `perDay`).

**Add a mini-game:** write a class in `src/minigames/` with `constructor(scene, ctx)`, `start()`,
`update(dt)`, `stop()`, `destroy()` (call `ctx.addPoints(n)` and `ctx.finish()`; set `endText` for a
custom end message), register it in `MiniGameScene`'s `GAMES` map and add its rules to
`minigames.json` (name, description, controls, seconds, `stars`, `coinsPerPoint`, `maxCoins`,
`needs`, `drops`). It appears in the arcade menu automatically.

**Add a sound:** add a generator to `SFX` in `tools/audio/sounds.mjs`, run `npm run sounds`, add the
key to `sounds.json` (`volume`, optional `minGap`, `vary`) and call `sfx('key')` where it happens,
or give a furniture action `"sound"` / `"loopSound"`. To use a real recording instead, drop the file
into `public/assets/audio/sfx/` and point the `url` at it. `tests/audio.test.js` checks that every
`sfx('...')` call, emote and furniture sound exists.

**Add a daily task or achievement:** add an entry to `progression.json` (`stat`, `goal`, `reward`,
text). Stats are counted in GameState (`track()`); `tests/progression.test.js` checks ids and
game names.

**Add a room:** add an entry to `rooms.json` with `name`, `order`, `surfaces` (tile textures),
`walkable`, `spawn`, `lighting`, `furniture` and `activities`. Connect it by placing a door in it
and in a neighbouring room, each pointing at the other (`door.to` / `door.arrive`).
`tests/home.test.js` fails if a door has no partner, a room is unreachable, or an activity points
at missing furniture. Number keys follow the `order` field.

---

## Assets that are placeholders (to be replaced by final art)

Everything in `public/assets/` is generated placeholder pixel art:

| File | What it is |
| --- | --- |
| `pets/<creature>_baby.png` | 8 creature sheets (32×32 frames, 8 animation rows incl. `eat`, shared body plan). |
| `pets/<creature>_child.png`, `_teen.png`, `_adult_<form>.png`, `_elder_<form>.png` (Phase 5) | 12 more sheets per species: child 32×32, teen/adult/elder 40×40; bigger bodies, longer legs; forms add a tint, a mark (star, gem), an accessory (bandana, bow, tufts); elders are greyed with brows. Generated from the same body plan. |
| `pets/overlay_dirt_40.png` | Dirt overlay for the 40×40 sheets |
| `eggs/egg_<type>.png` | 4 egg designs: wobble frames, 3 crack stages, shell halves |
| `eggs/nest.png`, `cushion.png`, `reveal_rays.png` | Egg nest, selection cushion, reveal sunburst |
| `furniture/*.png` | Bed, curtained window (3 time-of-day frames), bookshelf, wardrobe, nightstand lamp (on/off), plant, rug, painting, ball (4-frame roll) |
| `furniture/*.png` (Phase 3, `tools/art/home.mjs`) | Doors (closed/open), clawfoot bathtub (empty/bubbles), sink & mirror, towel rack, bath shelf, bath mat, rubber duck, wall sconce, fridge (closed/open), counter & stove, wall cabinet, food bowl (empty/full), dining table, pendant lamp, gingham mat, sofa, retro TV (off + 2 picture frames), floor lamp, yarn ball, scratching post, sage rug, pet portrait |
| `rooms/*.png` | Wallpapers (rose, mint, lemon, sage), wainscots (cream, tiles, walnut), trims, floors (oak, mint checker, terracotta, walnut); shading overlay; sunbeam; warm and cool glows; drop shadow |
| `backgrounds/*.png` | Main-menu dusk scene, cloud, firefly mote |
| `ui/*.png` | Need icons (+ journal book icon), emote bubbles (incl. thought, sick, yuck), particles (incl. stink, fly), 9-slice panels and buttons, pointer, logo, favicon |
| `ui/food.png` (Phase 4, `tools/art/food.mjs`) | 20 food icons + medicine (16×16) |
| `pets/overlay_dirt.png`, `ui/feather_wand.png`, `furniture/toy_basket.png` | Dirt overlay (grubby/filthy), feather wand, toy basket |
| `ui/food.png` (Phase 6) | + vitamins, squeaky mouse, bubble wand icons; `ui/icons.png` + bag, shop, trophy, scroll |
| `furniture/*.png` (Phase 6, `tools/art/playroom.mjs`) | Arcade cabinet (attract animation + playing frame), toy chest (closed/open), beanbag, toy blocks, trophy shelf (5 fill levels), rainbow rug |
| `rooms/wallpaper_stars.png`, `floor_foam.png` | Playroom surfaces |
| `backgrounds/minigame_meadow.png`, `minigame_ground.png`, `minigame_cloth.png` | Mini-game backdrops (meadow, scrolling ground tile, tablecloth tile) |
| `ui/cards.png`, `ui/game_props.png` | Memory cards (back/face/matched); berry, golden berry, pebble, star, toy block |
| `fonts/pixel*.png/.xml` | 5×7 bitmap font (generated) |
| `audio/sfx/*.wav`, `audio/music/*.wav` | 45 chiptune sound effects and 2 music loops (generated by `tools/audio/`) |

No emojis or vector art are used in game; all visuals are PNG pixel art on one shared palette
(`tools/art/palette.mjs`).

---

## Phase 1 – completed features

- Vite + Phaser 3.90 project, modular architecture, data-driven content.
- Pixel-perfect rendering at 480×270 with device-pixel-aware integer scaling; fullscreen toggle.
- Main menu: animated dusk scene, drifting clouds, fireflies, bobbing logo, wandering mascot,
  Continue / New Pet (with overwrite confirmation) / Fullscreen, keyboard + touch navigation.
- Full-screen bedroom: tiled wallpaper, wainscot, trims, wooden floor, shading, 9 furniture pieces.
- Real-clock lighting: morning / day / evening / night (window art changes, sunbeam with dust motes
  by day, dark overlay at night), switchable lamp with warm glow.
- One animated creature (Mochi Kit) with idle, blink, walk, happy hop, sleep, look-around and sad
  animations from a real sprite sheet; drop shadow; y-sorted depth against furniture.
- Autonomous, personality-driven behaviour: idling, wandering, looking around, investigating
  furniture, playing with the ball (which rolls and stays where it lands), napping on the bed,
  gazing out of the window, mischief (nudging the plant), seeking attention, sulking when unhappy.
- Player interaction: tap-to-walk (with simple obstacle detour), keyboard driving, petting,
  furniture use, waking a sleeping pet.
- Needs system for all six needs with gentle decay, sleep regeneration, health-from-neglect and
  offline progression; HUD meters with low-need warnings and tooltips.
- HUD: name, life stage and age, needs, menu button, room banner, toasts, pause menu.
- Saving: autosave, save on hide/close/quit, backup slot, versioning; restores pet, needs,
  sleep state, position, toy position, lamp state and memories. First pet / first play /
  first mischief recorded as memories (journal UI is Phase 8).
- 18 unit tests (needs, offline progression, saves, migrations, game state, data integrity, scaling).

### Phase 1 test log (2026-12-10)

Verified in the browser (desktop pane, 1280×720 at 125% DPI, phone landscape 812×375, phone portrait 375×812):
- Game boots to the menu with no console errors; menu buttons work by mouse and keyboard.
- New Pet → bedroom with welcome toast; pet wanders and investigates autonomously.
- Petting (+2 affection), ball play (ball rolls, position saved, memory added), bed nap
  (pet lies on the bed, `sleeping` true, zZ in HUD), waking, lamp toggle, keyboard movement.
- Night / day / evening lighting.
- Save → reload with 5 h rewound → same pet, hunger −15 (6/h × 0.5 × 5 h), toy position restored,
  "You were away 5h 0m" toast.
- Repeated Save & Quit / Continue (including double-clicks, quitting mid-walk and mid-sleep):
  clean transitions, no listener leaks, sleep state preserved.
- Integer scaling: exactly 3× device pixels at 1280×720 @125%.

Bug found and fixed during testing: on scene shutdown, cancelling the pet's current walk tried to
play an animation on an already-destroyed sprite, aborting the transition (Save & Quit broke if the
pet was walking). `Pet` now tracks its sprite's DESTROY event and ignores late calls; the menu and
pause menu also ignore repeated activation during transitions.

---

## Phase 2 – completed features

- **8 placeholder creatures**, one per category: Mochi Kit (cats), Puddle Pup (dogs), Clover Bun
  (rabbits), Maple Fox (foxes), Sprout Drake (dragons), Jelly Slime (slimes), Zibbit (aliens),
  Gloomling (monsters). Each has its own sheet, rarity, need-rate profile, walk speed, personality
  pool, favourite foods/activities and name suggestions.
- **4 egg types** (Meadow / Forest / Ember / Cosmic) across 4 rarity tiers, each with its own
  design, hatch time, warming rules and weighted creature pool.
- **Egg selection screen**: three offered eggs on cushions (Meadow always, two drawn by weight),
  rarity stars, description, hatch time, number of possible creatures; mouse, touch, keyboard.
- **Incubation in the home**: egg in a nest, real-time countdown HUD that keeps running while the
  game is closed, more frequent wobbles as hatching nears, 3 crack stages with shell bits,
  tap/Space to warm it (hearts, capped bonus), glow and "!" when ready.
- **Hatching animation**: room dims, egg lifts to centre stage at 3×, wobbles and cracks harder,
  camera shake, light leaks, flash, shell halves fly off, fragments, sunburst.
- **Creature reveal**: the creature pops in with a happy hop and hearts; card with name, rarity
  stars and description.
- **Naming screen**: pixel on-screen keyboard (letters, `- ' .`, case toggle, space, delete,
  random name from the species' suggestions), physical keyboard typing, arrow-key navigation,
  10-character limit, input restricted to characters the pixel font can draw.
- **Basic pet movement and animation states**: animation state machine (ADR-11) now drives every
  creature; all 8 species walk, idle, blink, hop, look, sulk and sleep in the home.
- Main menu mascot shows a random species each visit; "New Pet" is now "Get an Egg" / "New Egg".
- Save v2 with migration from Phase 1 saves; memories `egg_chosen` and `hatched`; pet `origin`.
- 32 unit tests (+14): egg offer, odds vs. observed rolls, incubation/cracks/warming, names,
  egg lifecycle incl. reload and offline, save migration, animation state machine rules,
  data integrity (every creature hatchable, every sheet exists).

### Phase 2 test log (2026-12-10)

Verified in the browser pane:
- A Phase 1 (v1) save migrated to v2 and loaded straight into the home with its pet.
- Menu → New Egg (confirmation) → egg selection; Back leaves the old save untouched.
- Choosing an egg saves it; home shows the egg in the nest, incubation HUD and welcome toast.
- Warming by click and Space (+4 s each), capped at the egg's maximum, with a one-time hint.
- Crack stages and the natural timer reaching "Ready!" (glow, "!", toast).
- Hatch cutscene → reveal → naming. Reloading mid-naming replays the same hatch, same creature.
- Physical typing (`<` and `!` rejected, first letter capitalised), on-screen key clicks,
  arrow navigation, Random, Done → pet appears at the nest with a happy hop and welcome toast;
  origin, memories and save all correct.
- All 8 species loaded into the home in turn: they walk, play and switch states with no errors.

Bugs found and fixed during testing:
- `scene.make.rectangle` does not exist in Phaser 3 (rectangles are factory-only), which crashed
  the incubation HUD. It now builds the Rectangles with their constructors.
- During the egg phase, `HomeScene.saveNow()` returned early because there was no pet, so autosave
  and Save & Quit did not save egg warming (closing the tab still saved). It now always saves.
- Rapid tapping stacked dozens of warming particles into a dark blob; particles are now rate-limited.
- The caret overlapped the name placeholder; lower-case physical typing did not capitalise the first letter.

## Phase 3 – completed features

- **Four rooms** sharing one wall/floor structure (one shading overlay fits all), each with its
  own wallpaper, wainscot, floor, lighting presets, furniture and atmosphere:
  - **Bedroom** (sleep, look outside, wardrobe, ball) - re-laid out to fit two doors.
  - **Bathroom** (mint tiles): clawfoot tub with bubbles and steam, sink & mirror (brushing),
    towel rack, bath shelf, sconce, rubber duck, window.
  - **Kitchen** (lemon gingham, terracotta): fridge that opens, counter & stove with a steaming pot,
    wall cabinet, food bowl (fills, empties), dining table, pendant lamp, sunbeam.
  - **Living room** (sage, walnut): sofa, retro TV that switches on with a flickering picture and
    a cool glow, floor lamp, scratching post, yarn ball, bookshelf, plant, window and portrait.
- **Room transitions**: the pet walks to the door, the door opens, it steps through, the camera
  fades, and it comes out of the matching door in the next room - over several rooms if needed.
  One Pet instance throughout; position, room and lamp switches persist per room.
- **Navigation UI**: tap a door; house button / M / 1-4 for a room picker.
- **Contextual activity menu** (paw button / Q): this room's activities first, browse the others.
- **Interactive furniture with gameplay**: bath (+45 hygiene), brushing (+12 hygiene), eating
  (+30 hunger, new `eat` animation), fridge peek, sofa rest (+10 energy, dozes off), TV (+12
  happiness), scratching post (cats/foxes/monsters only; others sniff and decline), toys.
  New memories: first bath, brush, meal, fridge, sofa, TV, scratch.
- Nav buttons are hidden and doors stay shut during the egg phase.
- 47 unit tests (+15): door graph, routes, data integrity of rooms/furniture/actions/activities,
  contextual menu, creature restrictions, sleeping-room choice, room persistence, frame names.

### Phase 3 test log (2026-12-10)

Verified in the browser pane (the pane was throttled to ~2 fps while not in view, so the game loop
was stepped from a script with a matching fake clock; Phaser 3.60+ tweens run on `Date.now()`):
- Bedroom → kitchen (2 hops), kitchen → bathroom (3 hops), door taps, number keys, room picker,
  activity menu incl. browsing to another room and choosing an activity there.
- Each activity: eat, fridge, bath, brush, TV, sofa, scratch, yarn - needs change, furniture states
  switch and reset, memories recorded, toy position saved per room.
- A floor tap during a doorway: the hop finishes, then the pet obeys the tap in the new room.
- A sleeping pet asked to go elsewhere gets off the bed first; a pet saved asleep in the bathroom
  reloads asleep on the bedroom bed.
- Scratching post refused by a dog (disabled in the menu; tapping the post: sniff + toast).
- Egg phase: no nav buttons, doors show a hint; egg → hatch → naming → home with navigation.
- Day and night look of all four rooms; reload restores the pet in the room it was in.

Bugs found and fixed during testing:
- UIScene is reused by Phaser between runs, so a pet-phase menu reference survived into a later egg
  phase (Q would have opened an activity menu without a pet). Scene references are now reset in
  `create()` and cleared on shutdown (also HomeScene's `behavior` and `rooms`).
- Stove steam used the beige dust particle and was invisible on the lemon wall: new white `steam` fx.
- The pet sat too deep in the tub, the TV was approached head-on, and pendant/sconce glows were too
  large - tuned in data.

## Phase 4 – completed features

- **Needs**: happiness now drops 1.6× faster while hunger, energy or hygiene is low; sleeping with
  the lights off restores energy 25% faster; sick pets get hungrier, sadder and tired faster.
- **Food system**: 20 foods in 6 categories (meals, vegetables, fruits, snacks, treats, rare),
  including every creature's two favourite foods; effects on hunger, happiness, health, energy and
  (messy foods) hygiene; growth tags recorded in `pet.evolution.points` for Phase 5 evolution.
  Starter pantry, two always-stocked staples, fridge finds (a snack at most every 90 minutes).
- **Feeding** (brief's 7 steps): Activities → Feed → the pet walks to the kitchen → food picker
  opens (icons, counts, effects preview) → the chosen food appears in the bowl → the pet walks up,
  eats with crumbs → needs change. Favourite foods: hearts, bonus happiness, a "favourite food"
  memory the first time (marked with a heart in the picker afterwards). Too full for a meal (but
  snacks still fit); too many treats in a day → tummy grumbles.
- **Bathing**: dirt shows on the pet (two levels, stink lines and flies when filthy); a bath washes
  it off and the pet shakes the water off afterwards.
- **Sleeping**: "Go to bed" (refused when not sleepy), lights out after dark, deep sleep until
  rested, lights back on, stretch and "woke up full of energy". An exhausted pet goes to bed by
  itself, from any room. "Quick nap" stays available.
- **Playing**: "Play together" in the living room — the player waves a feather wand (pointer or
  keys), the pet runs after it and pounces; each catch gives happiness and affection, costs energy
  and a little hygiene. Toys and play are refused when tired or sick. Repeating the same activity
  soon after gives less happiness (boredom).
- **Health**: deterministic sickness (sniffles / tummy ache / under the weather, chosen by what was
  neglected), sick look and behaviour, "(sick)" in the name panel, medicine from the bathroom shelf
  (cures; healthy pets refuse it), natural recovery, illness/recovery memories.
- **Requests**: when a need is low the pet walks to the room that fixes it and shows a thought
  bubble with the need's icon, plus a hint toast (per-need cooldown of 4 minutes).
- Name-panel tooltip shows how the pet feels (mood or sickness).
- Save version 3 with migration; 70 unit tests (+23 in `tests/care.test.js`).

### Phase 4 test log (2026-12-11)

Verified in the browser pane (stepped game loop with a fake clock, as in Phase 3):
- Feeding: menu from the activity list; picker by keyboard and by mouse; favourite food → memory,
  hearts, +happiness; stock decreases, staples do not; full pet refuses a meal (nothing used);
  interrupting the pet closes the picker and releases the modal lock.
- Dirt overlay + stink at hygiene 10; bath clears it (+45) with a shake-off.
- Health 30 → sniffles: tint, slower walk, "(sick)", advice toast; medicine at the shelf cures it.
- Bedtime: refused at 90 energy; at night the lights go off, sleep, wake at 95+ with lights on.
- Feather wand: wand follows the pointer, the pet chases and pounces, needs rise per catch.
- Hunger request: the pet walked to the kitchen bowl with a hunger thought bubble and toast.
- Exhausted pet refused yarn, then walked from the kitchen to the bedroom bed and slept.
- Reload while asleep resumes sleep on the bed; fridge peek found a banana; no console errors.

Bugs found and fixed during testing:
- Illness memories showed with the ♥ memory toast; they now use the sick toast only.
- "Lights out" happened in daytime with no visible effect; lights are only switched off after dark.
- Taking medicine wrote two near-identical memories; one was removed.
- The baby pet was too slow to ever catch the wand: it now runs 1.7× faster while playing, and
  rewards are paid per catch so the meters move during play.

## Phase 5 – completed features

- **Aging**: baby → child (1 day) → teenager (3 days) → adult (7 days) → elder (30 days), by real
  elapsed time including time away. Each stage has its own sprite, size, walking pace and need rates
  (babies get hungry and tired faster, elders slow down). Growth scene with sparkles and a memory;
  birthday memories at 1, 7, 30, 100 and 365 days.
- **Evolution**: at adulthood the pet becomes one of 5 forms per species (40 sprite sheets in total):
  Sunny (steady loving care), Swift (lots of play, healthy food), Cozy (naps, TV, sweet treats),
  Wild (neglect, mischief, grime) or Mystic (exploring, rare/strange foods). Deterministic from care
  history; the journal shows the current leaning and a hint how to steer it.
- **Personality**: primary + hidden secondary trait; blended behaviour weights; discovered through
  signature behaviours (hint → reveal → secondary), with toasts, memories and the name tooltip.
- **Autonomous behaviour**: 9 new behaviours — zoomies, snoop (opens the fridge), knock over the
  plant (stays down until you tidy up, also after reload), hide behind furniture and peek out, flop
  for a floor nap, explore another room, startle at a sound (reaction depends on personality),
  ask for a cuddle, look bored when ignored. Impossible ones are filtered per room/condition.
- **Preferences**: pastimes are counted; favourite pastimes are discovered and more enjoyable;
  personality likes; disliked foods (reluctant eating, remembered, marked in the food picker).
- **Relationship**: daily care streak with milestone memories, boosting affection gains.
- **Pet journal** (J / book button): profile, memory book, likes/dislikes with ??? slots.
- Save version 4 with migration; 89 unit tests (+19 in `tests/development.test.js`).

### Phase 5 test log (2026-12-11)

Verified in the browser pane (stepped game loop with a fake clock):
- The Phase 4 save migrated to v4 (mischievous pet, hidden shy streak) with no errors.
- `agePet` to 1 day: growth scene, child sprite, "grew" + birthday memories, name panel updated.
- Aged to 7 days: teen then adult in one step, evolved into Sunny (scores logged), 40×40 sprite with
  correct emote height and the 40×40 dirt overlay; one-week birthday memory.
- Journal: profile (stage, next stage bar, personality clues, streak, form bars + description),
  memories (13 per page by height), likes (favourite food found, ??? slots, most common pastime).
- Each new behaviour run directly: knock over (persisted, restored after reload, tidied by tapping),
  snoop, zoomies, flop, hide, cuddle (petting during it gave +5 affection and a memory), bored,
  startle, explore (walked to the living room).
- Six game-minutes of autonomous play: varied behaviour mix, 2 personality clues → hint, a favourite
  pastime discovered (watching outside); no console errors.
- Food picker marks a known disliked food with a red x and a note.

Bugs found and fixed during testing:
- Journal profile: form hints overlapped; the form list is now two columns with one hint line.
- Memories paged at a fixed 8 entries leaving half the page empty; now paged by height.
- The plant toppled towards the wall and was cut off at the screen edge; it now falls inwards.
- The hiding pet was almost invisible; it now peeks half out from behind the furniture.

---

## Phase 6 – completed features

- **Coins** with a counter on the HUD (tap it for the shop; rising +N / −N numbers). Earned from
  mini-games, a daily bonus that grows with the care streak, daily tasks, achievements and special
  events/discoveries.
- **Shop** (C / shop button): food, treats, care (medicine, new vitamins) and toys (new squeaky
  mouse, bubble wand); daily half-price special, rare foods limited per day, toys owned once.
- **Bag** (B / bag button): everything owned. Feed from it (the pet walks to the bowl), use care
  items, play with toys anywhere.
- **Playroom** (5th room, door in the kitchen): starry wallpaper, foam floor, arcade cabinet, toy
  chest, beanbag, toy blocks, rainbow rug and a trophy shelf that fills with achievements.
- **Mini-games** at the arcade: Berry Catch, Memory Match, Hop Hop. Intro card, countdown, score,
  1–3 stars, coins, occasional food drops, happiness/affection (and energy cost); bests; first-game
  and new-best memories. Tired, sleeping or sick pets refuse.
- **Daily tasks** (3 a day + all-done bonus) and **19 achievements**, shown on the journal's new
  Awards tab with progress bars; toasts, memories and coins on completion.
- Save version 5 with migration; 105 unit tests (+16 in `tests/progression.test.js`).

### Phase 6 test log (2026-12-11)

Verified in the browser pane (stepped game loop with a fake clock), on the Phase 5 save:
- v4 → v5 migration: daily bonus paid, tasks picked, Growing Up and Metamorphosis unlocked
  retroactively (142 coins).
- Shop: bought the squeaky mouse (142 → 82), shown as Owned; info box and button readable.
- Bag: played with the mouse (+happiness, first-toy memory); a carrot from the bag sent the pet
  to the kitchen bowl to eat it.
- Playroom: walked in through the kitchen door; trophy shelf matched the achievement count; arcade
  attract animation.
- Berry Catch (scripted player): 30 points, 2 stars, +24 coins, new best, Game On + Berry Picker
  achievements, first-mini-game memory; home and HUD resumed afterwards.
- Memory Match: one wrong pair then all pairs, 58 points (60 − 2), 3 stars, Sharp Memory.
- Hop Hop: jumping run scored; without jumping the 3 hearts ran out ("Out of hearts").
- Quitting a game mid-play returns home with no rewards; a tired pet refuses the arcade; the toy
  chest opens and a toy is played. Journal Awards tab; phone-sized viewport; no console errors.

Bugs found and fixed during testing:
- Shop/bag info text was dark on a dark box, and the action button had no label.
- Arcade menu icons overlapped the button labels; the menu is now wider.
- Each game was created before the HUD it writes to, so starting one crashed and left the home
  paused. Fixed the order, and a game that fails to start now returns to the home.
- The mini-game scene is reused, and its "closing" flag was never reset, so after the first game a
  later game could not be closed. Per-run flags are now reset on every start.

---

## Known issues / limitations

- Mini-game balance (star thresholds, coin rates, prices) is first-pass; tune in `minigames.json`,
  `shop.json` and `progression.json` after real play.
- The shop sells no furniture, wallpaper, flooring, decorations or accessories yet (Phase 7).
- The garden from the brief is not built yet; the playroom came first because it hosts the
  mini-games (garden planned with Phase 7 customization).
- Sounds and music are generated chiptune placeholders (see ADR-25); WAV files are large-ish
  (~2.4 MB). Final audio should be OGG/MP3/M4A to cut download size.
- Sound was checked by data (levels, loop points, which sounds fire) and in the browser, but the
  mix should be judged by ear on real devices, especially phone speakers.
- "Lights out" makes no visible difference in daytime, so bedtime only switches lights off after dark.
- When the Browser pane / tab is hidden the game runs at a few fps (browser throttling); timers are
  wall-clock based so the simulation stays correct.
- Stage ages (1 / 3 / 7 / 30 days) and evolution weights are first-pass values; they need a
  balance pass with real play over several days (evolution.json / creatures.json only).
- Child/teen/adult/elder art is generated from the shared body plan: forms differ by tint, marks and
  accessories, not by silhouette (final art can replace the sheets one by one).
- Path-finding is a simple "detour in front of furniture" rule, fine for furniture against the
  back wall; a proper grid/A* planner is needed once furniture can be placed freely (Phase 7).
- Phones in portrait get a small letterboxed view; a rotate-device prompt is planned (Phase 8).
- Synthetic key presses from the browser-automation tool were sometimes dropped or doubled when
  sent in quick bursts. Single presses and real typing behaved correctly, and the logic was verified
  step by step, so this looks like a test-harness timing artifact. Worth a re-check on real devices.
- Hatch times (3–8 min) are prototype values; tune in `eggs.json` before release.
- The egg selection offer is re-drawn every time the screen opens.
- The on-screen keyboard has no digits (the name rules allow them; physical keyboards can type them).
- Phaser is ~1.2 MB minified (318 KB gzipped) in its own cacheable chunk.
