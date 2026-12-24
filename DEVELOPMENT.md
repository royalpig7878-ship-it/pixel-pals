# Pixel Pals – Development Guide

A pixel-art virtual pet simulator built with **Phaser 3.90**, **Vite 8** and plain JavaScript (ES modules).
Internal resolution **480×270** sideways and **270×400-620** upright (ADR-41), scaled by whole numbers on
computers and to fill the screen on phones.

Current status: **all 8 phases complete, plus the pet family and collection book, and expansion phases 1-7, version 1.12.0**. What is left needs real devices or final
assets; see `TODO.md`.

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
GitHub Pages from the `main` branch, `/docs` folder. Saved to a phone's home screen it opens like an app and
works offline (ADR-37). To update the online version, rebuild it with
`npx vite build --outDir docs --emptyOutDir`, then commit and push. Never edit files in `docs/` by hand.

### Controls

| Action | Mouse / touch | Keyboard |
| --- | --- | --- |
| Choose an egg | Tap an egg (tap again or Choose to confirm) | Left/Right + Enter, Esc = back |
| Warm the egg / hatch it when ready | Tap the egg | Space or E |
| Name your pet | On-screen keyboard | Type; Backspace; Esc clears; arrows + Enter drive the on-screen keys |
| Walk somewhere | Tap the floor | Arrows / WASD (direct control) |
| Pet your creature | Tap the creature | Space |
| Say hello to another pet, play with it | Tap it, then the "Play with ..." button | Journal > Family |
| Family, new eggs, collection book | Journal > Family; New Egg on the title screen also adds a pet | J, Right; Up/Down choose, Enter plays with that pet |
| Start all over | Title screen > Settings > Start over | Same, with arrows + Enter |
| Use furniture | Tap it (a pointer appears on hover) | E (nearest object) |
| Go to another room | Tap a door, or the house button (bottom left) | 1–6, or M for the room menu |
| Activities menu | Paw button (bottom left); `<` `>` browse other rooms | Q; Left/Right browse rooms; Esc closes |
| Pick a food (feeding) | Tap a food in the pantry grid; "Not now" cancels | Arrows + Enter/Space/E; Esc cancels |
| Play together (feather wand) | Move / drag the pointer; Put away button stops | Arrows / WASD move the feather; Space or E stops |
| Throw a ball, duck or yarn | Press it and swipe or drag to throw; or pick it up with a tap, then tap where it should land; Put away button stops | Arrows aim, Space or E throws; Esc puts it away |
| Pet journal (profile, family, memories, album, likes, finds, awards) | Book button (bottom left); tabs; `<` `>` turn pages; tap a stamp, a memory or a photo | J; Left/Right tabs; Up/Down pages; Esc closes |
| Take a photo | Journal > Album > Take a photo | F |
| Rename your pet | Journal > Profile > Rename | Same, or type the name |
| Bag (use food, care items, toys) | Bag button (bottom left); tabs; tap an item, then Feed / Use / Play | B; Tab / Q / E switch tabs; arrows + Enter; Esc closes |
| Shop | Shop button (bottom left) or the coin counter; "Home shop" / "Pet shop" switches section | C; same keys as the bag |
| Decorate the room | Brush button (bottom left); drag furniture (by touch: tap it, then drag from anywhere); Put away; Storage / Walls / Floor drawers; Done | V; Tab cycles pieces, arrows move, Enter sets down, Delete puts away; arrows + Enter in a drawer; Esc closes |
| Mini-games | Tap the arcade in the Playroom, pick a game | Choose with arrows + Enter; Esc quits a game |
| Berry Catch | Drag anywhere to move the pet along, or tap a spot | Left/Right or A/D |
| Memory Match | Tap cards | Arrows move the cursor, Enter/Space turns a card |
| Hop Hop | Tap anywhere to jump | Space / Up / W |
| Ball Catch | Drag anywhere to move the pet along, or tap a spot | Left/Right or A/D |
| Fishing | Hold and let go to cast; tap at the bite; hold to reel, let go when the line is tight | Space |
| Whack-a-Bug | Tap the bugs | Arrows + Space, or 1-9 |
| Pet Racing | Tap a lane | Up / Down |
| Agility contest / Tricks contest | Tap to jump / tap when the ring closes | Space |
| Festival games | Tap what the sign or the game asks for | Arrows + Space |
| Treasure Hunt | Tap a patch of sand to dig; the number is the steps to the nearest chest | Arrows move the cursor, Enter/Space digs |
| Garden, cooking, lesson and wardrobe menus | Tap a choice; tap outside to stop | Arrows + Enter; Esc stops |
| Dig where the soil is disturbed (garden) | Tap the spot | Q menu: Go exploring |
| Mop the floor | Tap a paw print, or the mop in the bathroom; then rub over the prints; Put away button stops | Q menu: Clean the house; arrows / WASD move the mop; Space, E or Esc stops |
| Back up / move your pet | Pause menu: Back up save; title screen: Load save file | Same, with arrows + Enter |
| Tidy up a knocked-over plant | Tap it | E when nearby |
| Pause menu (settings, back up, save & quit) | Menu button (bottom right) | Esc or P |
| Settings (sounds, music, room sounds, battery saver, fullscreen) | Title screen or pause menu; tap or drag the bars | Up/Down choose, Left/Right change, Esc closes |
| Menus | Tap buttons | Arrows + Enter/Space |

Furniture actions: **bed** = nap (menu: "Go to bed" for a full night's sleep), **bathtub** = bath
(+hygiene, washes off dirt), **sink** = brush teeth, **food bowl** = feed (opens the food picker),
**medicine shelf** = give medicine, **toy basket** = play together with the feather wand,
**fridge** = peek (+ sometimes finds a snack for the pantry), **sofa** = rest (+energy), **TV** = watch
(+happiness), **scratching post** = scratch (cats, foxes and monsters only), **ball / duck / yarn** = throw
it and the pet brings it back,
**lamps / sconce / pendant** = light switch, **window** = gaze outside, **doors** = go to the next room,
everything else = investigate. Tapping a sleeping pet wakes it (it is grumpy about it).

**Bought furniture** (Phase 7) works too: canopy bed and pet cushion = nap, armchair / mushroom stool /
teepee = rest, rocket = ride, piano = play music, telescope / fish tank / porthole = gaze, moon,
glowshroom and fairy lights = light switch. Menus always list what is really in each room.

**Arcade cabinet** = mini-games, **toy chest** = play with an owned toy, **beanbag** = rest
(Playroom, Phase 6).

**Shower** = quick wash, also gets the mud off the paws, **mop bucket** = mop up the paw prints in the
whole house by hand, **wardrobe** = change outfits, **stove** = cook, **show stage** = lessons and shows, **apple tree** =
shake it for a find, **vegetable bed** = plant, water, harvest, **pond** = paddle, **hammock** = rest,
**flower patch** = sniff.

Rooms: Bedroom ↔ Bathroom, Bedroom ↔ Living Room ↔ Kitchen ↔ Playroom ↔ Garden. Choosing a room or an activity in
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
  art/*.mjs                 Procedural pixel art: palette, font, creatures, eggs, furniture, home (Phase 3 furniture), rooms, UI,
                            weather (snow cover, wreath, pumpkins), collectibles (new treasures, set prizes);
                            creatures.mjs also draws the rare forms (crystal, golden, shadow, rainbow, ancient)
tests/                      node:test unit tests for the Phaser-free systems
src/
  main.js                   Boots GameState + Phaser, installs scaling, save-on-hide
  style.css
  config/
    constants.js            Resolution, depth layers, scene keys, event names, colours
    gameConfig.js           Phaser config (pixelArt, roundPixels, FIT into integer container)
    scaling.js              Integer / device-pixel-aware scaling; phones fill the height (ADR-39)
    backdrop.js             Soft glow in the room's colours beside the game on long screens
    debug.js                ?debug flag
  core/
    GameState.js            THE single source of truth (pet, needs, rooms, memories, settings)
    EventBus.js             Tiny emitter used by GameState (Phaser-free)
    Cancel.js               CancelToken + wait() + random helpers for async behaviours
    ActivityState.js        Room activities' records and rewards: plushies, nightlight, wet fur, puzzle, course,
                            paintings, feeder, birds, bugs, garden views, baking, birthday party (mixed into GameState)
    CollectionState.js      Looks, rare forms, treasure sets and the mystery egg (mixed into GameState, ADR-51)
    EventState.js           Contests, festivals, the fish book and the away report (mixed into GameState, ADR-52)
    words.js                "a" / "an" and capitals for messages
  data/                     ALL content is data
    creatures.json          8 species: category, rarity, stats, personality pool, names, stages, sprites
    animation-sets.json     Shared animation row layouts (creatures reference one by name)
    eggs.json               Rarity tiers, egg offer rules, egg types (hatch time, warmth, creature pools)
    resolve.js              Pure content resolution (attaches animation sets), shared with tests
    personalities.json      8 personalities: behaviour weights, signatures (discovery), likes, need rates, reactions, greeting
    behaviors.json          Living-pet rules: behaviour cooldowns, what each behaviour needs (energy, hunger...)
    bond.json               Bond: points per kind of care, daily limits, the 5 levels and what each unlocks
    weather.json            Seasons by month, weather chances per season, what each weather looks and sounds like, seasonal decorations
    routines.json           The pet's day: periods with behaviour nudges and one "moment" each, personality factors, weather reactions
    quests.json             Personal quests (by personality, tier and what the house has), long-term quests in steps, furniture collections
    activities.json         Room activities: sleep poses, nightlight colours, plushies, wet fur, songs, puzzle, course, paintings,
                            birds, bugs, garden views, hide and seek, birthday party
    contests.json           Contests: cups, rivals, prizes, timing grades, courses and routines (ADR-52)
    festivals.json          Five festivals: dates, tokens, finds, prizes, activities that count extra
    fishing.json            The pond's fish: depth, season, weather, time of day, size, fight
    away.json               What pets do while the game is closed
    evolution.json          Life stages (size, speed, need rates), 5 evolution forms + weights, 5 rare forms (rareOrder), birthdays, streak & discovery rules
    preferences.json        Pastime kinds (which furniture actions count as what), favourite discovery rules
    needs.json              Need rates, colours, icons, health/sleep/offline rules, care/sickness/dirt/request rules
    food.json               Foods (category, icon, effects, tags), categories, starter pantry, fridge finds
    items.json              Care items, toys, seeds, accessories (slot head/face/neck) and special items (`use`)
    garden.json             Crops, dig odds, dig spots, 25 treasures with rarities, 5 treasure sets, noses, mystery egg, tree finds, mud rules
    recipes.json            Home cooking and oven bakes: ingredients, servings, seasons, oven timing
    tricks.json             Tricks as steps, lesson and show rules
    pet-anchors.json        GENERATED: where hats, glasses and scarves sit on every animation frame
    pet-colours.json        GENERATED: every pet sheet's fur colours and the pupil key colour, for the looks (ADR-51)
    looks.json              Coat patterns, eye colours, habits and upbringing traits (ADR-51)
    surfaces.json           Wallpapers, wall panels and floors (texture, theme set, `starter` = free)
    decor-icons.js          Order of the furniture/surface thumbnails in ui/decor_icons.png
    shop.json               Shop tabs (pet / home section), prices, daily limits for rare foods, daily special discount
    progression.json        Coin rewards (daily bonus, special events), daily task pool, achievements
    sounds.json             Sound effects + music: file, volume, pitch variation, repeat gap; emote sounds
    minigames.json          Mini-game rules: length, star thresholds, coin rates, need effects, item drops
    furniture.json          Furniture: texture, frames/animations, layer, footprint, approach, actions + activity configs
    rooms.json              6 rooms: surfaces, walkable area, lighting, ambience, furniture + doors, activities
    lighting.json           How dark rooms are with the lamps on / off, and how far lamps, screens and windows reach
    assets.json             Shared asset manifest + named frame indices
    index.js                Data export + frameIndex(sheet, name)
  systems/
    NeedsSystem.js          Pure needs simulation incl. offline progression (tested)
    SaveSystem.js           Versioned saves, backup slot, migrations, export/import (tested)
    TimeSystem.js           Day phases, duration/age formatting
    AnimationSystem.js      Builds Phaser animations from creature/egg data
    AnimationStateMachine.js  Base/one-shot animation states with priorities (tested)
    FamilySystem.js         Pure rules for several pets: rest, roaming, switching, egg prices, collection book (tested)
    PetLooks.js             Pure look rules: picking a look, the upbringing trait, the overlay pixels (tested)
    RareForms.js            Pure rare-form rules: goals, progress words, offers (tested)
    Collections.js          Pure treasure-set, nose and mystery-egg rules (tested)
    ContestSystem.js        Pure contest rules: timing grades, score, rivals, places, prizes (tested)
    FestivalSystem.js       Pure festival rules: the calendar, today's finds, tokens, prizes (tested)
    FishingSystem.js        Pure fishing rules: which fish bites, the line, sizes (tested)
    AwaySystem.js           Pure: picks what the pet did while away (tested)
    EggSystem.js            Egg offer, creature odds/rolls, incubation, warming, name rules (tested)
    RoomSystem.js           Builds rooms from data; lighting, glows, steam; walkable area; paths; active furniture
    RoomLight.js            Pure: shade of a room and its pools of light (tested)
    MudSheets.js            Mud on a dirty pet, made from its own sheet (pure part tested)
    PetHabits.js            Pure: behaviour cooldowns and gates, favourite resting spot, coming over (tested)
    Bond.js                 Pure: the long-term bond with each pet: gains, daily limits, levels, unlocks (tested)
    WeatherSystem.js        Pure: season, weather (from the date and the save), decorations, routine periods and moments (tested)
    QuestSystem.js          Pure: quest progress, which quests a pet is offered, claiming a step or a quest once (tested)
    RoomActivities.js       Pure room-activity rules: sleep poses, plushies, puzzle/course times, paintings, birds, bugs,
                            baking, birthdays, hiding spots, the mini-games' rules (tested)
    ActivityBehaviors.js    The pet's part in room activities: lullaby, nightlight, plush cuddles, soaps, hair dryer,
                            music, fire, hide and seek, baking, puzzle, easel, course, feeder, swimming, bugs,
                            weather play, garden views, machine games (mixed into BehaviorSystem)
    EventBehaviors.js       The pet's part in contests and festivals: entering, the stall, picking up finds
                            (mixed into BehaviorSystem)
    HandBehaviors.js        The pet's part while the player throws a toy or mops: fetching, tidying, helping
                            (mixed into BehaviorSystem, ADR-53)
    HandTools.js            Pure rules of the hand: flicks, arcs, bouncing toys, rubbing out prints (tested)
    RoomExtras.js           What room activities show on furniture: plushies on the shelf, the painting on the easel,
                            the nightlight colour, the feeder, the fire
    RoutineBehaviors.js     Routine moments (breakfast, an afternoon out, dinner, bedtime) and weather reactions (mixed into BehaviorSystem)
    LivingBehaviors.js      Personality behaviours: bring a toy, favourite spot, come over, peek out, hide a toy,
                            play alone, laps, check what moved; a greeting per personality (mixed into BehaviorSystem)
    LayoutSystem.js         Pure room customization: the player's layout over rooms.json, placement rules (tested)
    Pathfinder.js           Pure grid A* around furniture (tested)
    RoomCamera.js           The window into the room: whole room sideways; upright it follows the pet, swipe to look (tested)
    DecorMode.js            Decorate mode in the HomeScene: select, drag, nudge, place, put away
    GardenSystem.js         Pure garden rules: growth, dig spots, finds, paw prints (tested)
    CookingSystem.js        Pure recipes over the inventory (tested)
    TrainingSystem.js       Pure lessons, learned tricks, show rewards (tested)
    HomeActivities.js       Pet behaviours for garden, cooking, wardrobe, lessons, special items
                            (mixed into BehaviorSystem)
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
    flac.js                 Reads the game's FLAC files without the browser's decoder (tested)
    soundWake.js            Brings the sound back after a phone paused it (tested)
    sfx.js                  sfx('key') / music('key') helpers: emit events, so nothing depends on audio
    BehaviorSystem.js       Autonomous pet AI, player commands, activities, feeding/bath/bedtime/medicine/wand flows, travel
  entities/
    Pet.js                  On-screen view of the pet (sprite, shadow, emotes, thought bubbles, care look, movement)
    Companion.js            Another pet in the room: its own small behaviours around a Pet view (ADR-40)
    Outfit.js               Accessories that follow the head, eyes and neck of each frame
    LookCover.js            A pet's coat pattern and eye colour laid over any creature sprite (ADR-51)
    GardenView.js           Crops, dig spots, butterflies / fireflies and paw prints
    GardenVisitors.js       Birds at the feeder, bugs to catch, the rain puddle and the snowman
    WeatherView.js          Rain and snow in the garden and in windows, snow cover, seasonal leaves / petals, decorations
    EggView.js              On-screen egg in its nest (cracks, wobbles, warming, ready state)
    Furniture.js            Placed furniture (hit areas, approach points, states/animations, doors, toy rolling)
  scenes/
    BootScene.js            Loads the font
    PreloadScene.js         Loads everything the data files reference; registers animations
    MainMenuScene.js        Title screen, Continue / Get an Egg / Fullscreen
    EggSelectScene.js       Pick one of the offered eggs (rarity, description, hatch time)
    HomeScene.js            The home: egg, the player's pet and its company, room + door transitions, AI, input, lighting, autosave
    UIScene.js              HUD overlay: name/age, needs or incubation, room/activity buttons, banners, toasts, pause
    HatchScene.js           Hatching cutscene + creature reveal over the paused home
    NamingScene.js          Name entry (on-screen + physical keyboard); performs the hatch
    MiniGameScene.js        Mini-game shell over the paused home: intro, countdown, HUD, results
    HomeActivityViews.js    HomeScene's part in room activities: songs, the fire, covering eyes, bath toys, room extras
    HomeCollectionViews.js  HomeScene's part in evolution and collectibles: the rare-form offer, set and egg messages
    HomeEventViews.js       HomeScene's part in contests and festivals: cup shelf, stall, finds, the away list
    HomeHandViews.js        HomeScene's part in throwing a toy and mopping: what is in the player's hand (ADR-53)
  minigames/
    BerryCatch.js           Catch falling fruit, dodge pebbles
    MemoryMatch.js          Turn over cards, find the pairs (4, 6 or 8 by level)
    HopHop.js               Auto-runner: jump over blocks, grab stars, 3 hearts
    BallCatch.js            Run and jump to catch balls; catches in a row count more
    TreasureHunt.js         Dig up islands: numbers tell the distance to the nearest chest
    BubblePop.js            Pop the bubbles rising from the bath, not the soapy ones (bathtub)
    DanceAlong.js           Copy the pet's dance moves, one more each round (record player)
    ThreeInARow.js          Paws against bones, best of three, against the pet (board game)
    ClawCatch.js            Steer the claw over a plushie: the day's first catch goes on the shelf (claw machine)
    SnackStack.js           Drop snacks on the stack; the overhang falls off (Snack Stack cabinet)
    Fishing.js              Cast, wait for the bite, reel in without snapping the line (pond)
    WhackBug.js             Bop the bugs, not the bees (vegetable bed)
    PetRacing.js            Four lanes against three rivals (arcade)
    FestivalGame.js         The five festival games, one `field` each (stall)
    AgilityContest.js       Contest: jump the fences in time
    TricksContest.js        Contest: press when the ring closes
    AimRing.js, SideDrag.js Shared input helpers
    backdrops.js            Shared backgrounds for the room mini-games: tiles, stage, cabinet
  ui/
    PixelText.js            Crisp bitmap text with drop shadow, whole-pixel alignment
    NineSlice.js            Renderer-agnostic 9-slice panels
    PixelButton.js          Buttons + MenuList keyboard navigation
    HomeControls.js         The lower panel on an upright phone: eight big buttons and the line about the day
    NeedsHud.js             Need meters
    IncubationHud.js        Incubation progress bar + countdown
    RarityStars.js          1-4 star rarity display
    EventMenus.js           Contest cups, the festival board, the away list
    HomeMenus.js            Room picker + contextual activity menu popups
    FoodMenu.js             Food picker grid (feeding); favourites ♥, known dislikes x
    FamilyPages.js          Journal's Family tab: the pets, the nest, the collection book
    Journal.js              Pet journal: profile, family, memories, album (photos and paintings), likes, finds
                            (treasures, plushies, birds, bugs, fish, tricks, cups), quests, awards
    ItemBrowser.js          Shared item-grid modal (tabs, info box, action button) for the bag and shop
    BagMenu.js              Inventory: feed, use or play with what you own
    ShopMenu.js             Shop: prices, daily special, sold out / owned / too expensive
    DecorPanel.js           Decorate-mode controls: top bar, storage / walls / floor drawer, selected piece
    ActivityMenus.js        Garden, cooking, baking (with the oven timing bar), lesson and pick-one menus
                            ("ask" menus the pet waits for)
    WardrobeMenu.js         Outfits with a live portrait
    saveFile.js             Back up the save to a file, pick a save file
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
fill-the-screen when a whole multiple would waste > 25% of the space. Phones always fill the screen, see
ADR-39.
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
  `healthFloor` (35), so a long absence can make a pet sick. Since 1.3.0 a pet that stays sick for three days
  dies (ADR-43).
- Refusals (too full for a meal, healthy pet refusing medicine, too tired to play) never consume
  the item.
- Boredom only shrinks the *happiness* gain of repeating the same activity within 20 minutes;
  hygiene/hunger/energy effects are never reduced.
- Treats are fine up to 3 a day; after that they give half the joy and cost a little health.

### ADR-18: Pet look reflects care state (Phase 4)
`Pet.setCareState({dirt, sick, tired, speedMultiplier})` is driven by HomeScene from
`NEEDS_CHANGED` / `PET_CONDITION_CHANGED`: mud made from the pet's own sheet (ADR-44), stink/fly particles, a pale-green tint and sneeze drops when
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
and mud from the frame).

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
same all day and the same after a reload). Furniture, decorations, wallpapers and floors are sold in
the home section since Phase 7 (ADR-26). The bag shows everything owned: foods are served in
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
All 53 effects and both music loops (cozy home tune, upbeat mini-game tune) are generated by
`npm run sounds`, like the placeholder art; final audio can replace each file without code
changes. A missing sound only logs a warning; the game still starts. (Extended in ADR-34.)

### ADR-26: Room layouts and decorate mode (Phase 7)
`rooms.json` stays the default home and is never changed. A save stores only what the player changed,
per room: `home.layouts[roomId] = { items?, wallpaper?, panel?, floor? }`. `LayoutSystem.effectiveRoom`
merges the two, and everything (RoomSystem, AI, activity menu, navigation) reads
`gameState.rooms`, so moved or bought furniture works everywhere without special cases. An unchanged
room still follows later edits to `rooms.json`; ids that no longer exist are skipped.
- **Ownership:** a piece is either in a layout or in `player.inventory` ("storage"), never both, so it
  cannot be lost or duplicated. Surfaces are bought once and usable in every room; the original ones
  are free. Doors always come from `rooms.json` and cannot be moved.
- **Activities follow furniture:** each definition lists its `activities`; a room offers what its
  furniture can do. Needs requests look for an action (`eat`, `bathe`, `medicine`...) anywhere in the
  house. Putting the only bed, bowl, bath or medicine shelf away is allowed, with a warning; the
  pet copes (naps on the floor, asks for it).
- **Placement rules** (`placementProblem`): `zone` (wall things on the wall, floor things on the
  floor), `door` (doorways stay clear), `overlap` (footprints; rugs go under anything) and `blocks`
  (every door and every piece must stay reachable). Dragging clamps to the zone, tints red while
  not allowed, and snaps back with the reason. A test checks the default rooms against the same rules.
- **Decorate mode:** `DecorMode` (HomeScene) owns the interaction, `DecorPanel` (UIScene) the
  controls, GameState the rules and saving. The pet is paused with `behavior.hold()`; a sleeping pet
  stays asleep and moves with its bed. Afterwards it walks over and inspects a new piece.
- **Themed sets:** ocean, forest, candy and space: a wallpaper, panel, floor and furniture each,
  tagged with `theme` (shown in the shop).

### ADR-27: Path-finding on a grid (Phase 7)
`Pathfinder` runs A* on 6 px cells over the walkable area minus furniture footprints, then removes
needless corners. An unreachable goal leads to the closest reachable point, so the pet never gets
stuck. It replaces the old "detour in front of furniture" rule, and the `blocks` placement rule uses
the same grid. Loose toys are not obstacles; if furniture lands on one it rolls out of the way.

### ADR-29: The garden runs on timestamps and is one more room
The garden is a normal `rooms.json` room (door in the playroom) with an outdoor flag, so the AI,
menus, decorate mode and navigation work there unchanged; only the sky, ambience and `GardenView`
are new. `GardenSystem` is pure: a plot stores how much it has grown and since when, so crops grow
while the game is closed. Watered soil grows at full speed, dry soil at 40 %, and **nothing ever
dies**: the garden should be a reason to come back, not a punishment for staying away.
Dig spots appear every 15 minutes (3 at most). Digging finds treasures (16, four rarities, journal tab
"Finds"), seeds, food, coins or rarely the flower crown, which cannot be bought. The first dig
always finds a treasure. Playing outside makes the paws muddy; prints are left indoors and make the
pet grubby faster until they are mopped up (ADR-53). A shower or bath cleans the paws.

### ADR-30: Outfits are drawn on top of the pet, per frame
Three slots (head, face, neck). Accessories are 32x32 images; the creature generator writes
`pet-anchors.json` with the head, eye and neck position of every animation frame, and `Outfit.sync()`
places the pieces on it. So one hat fits every species, stage and form, and bounces with the
animation. One-eyed creatures get a monocle-style version of glasses. Final creature art must come
with its own anchors. The outfit also shows in mini-games, growth scenes and the journal.

### ADR-31: Cooking turns ingredients into better food
`recipes.json` uses up ingredients from the pantry at the stove and gives servings of home-cooked
dishes, which then go through the normal feeding rules. Ingredients are taken only when the dish is
finished, so an interrupted cook loses nothing. Garden -> kitchen -> bowl is the intended loop.

### ADR-32: Tricks are data, lessons need repetition
A trick is a list of small steps (jump, spin, roll, squash, pose, emote), so new tricks need no new art.
A lesson adds progress depending on personality and mood; 4-6 lessons teach a trick, 8 lessons a day
at most. A learned trick is also done by the pet on its own. The first full show of the day earns coins.

### ADR-33: Special items, food and growth, favourite toy, save files
- **Special items** (`items.json` `use`): treasure map (marks dig spots), plant food (crops ripen now),
  crystal ball (the next step in discovering the personality). Nothing is used up when it would do nothing.
- **Growth:** good food adds minutes to the growing age (`food.json` `growth`, at most 90 a day).
  `growthHours()` = real age + that bonus and decides life stages; birthdays and the displayed age
  stay on real time.
- **Favourite toy:** the first toy played with 4 times (and more than any other) becomes the favourite,
  with a memory and a small happiness bonus.
- **Save files:** the pause menu writes the save to a text file (share sheet on phones, download
  elsewhere) and the title screen loads one. The file is checked before the old save is replaced.

### ADR-34: Three sound channels, FLAC files, a soundscape per room (Phase 8)
Effects, music and room sounds ("ambience") are separate channels with their own volume. Which tune and
which background a room has at which time of day is data (`soundscape` in `rooms.json`) and is looked up
by the pure `soundscape.js`; footsteps come from the floor (`step` in `surfaces.json`, rugs are soft) and
are timed by the walk animation (`steps` frames); every creature has a `voice` whose pitch follows its age.
Loops are loaded when first needed, cross-fade, and at most three stay decoded. Files are FLAC, written by
our own small encoder (`tools/audio/flac.mjs`): all browsers play it, loops have no gap as MP3 would, and
the files are a fraction of the WAV size without adding a dependency.

### ADR-35: More poses, and habits as data (Phase 8)
The creature sheets have 16 rows: sit, groom, stretch, pounce, wave, dance, shake and sneeze were added
at the end, so older frame numbers did not change. What a pet does when idle comes from `idleHabits` in
`personalities.json`; what it does in a certain room from `quirks` in `rooms.json`; steam, drips, falling
leaves, bubbles and the like from `ambientFx` in `furniture.json`. Adding one is a data change.

### ADR-36: Photos are recipes, not images (Phase 8)
A journal photo stores what was in view (room, surfaces, nearby furniture, the pet's sheet, frame and
outfit: about 350 bytes), and `PhotoView` draws it again from the game's own art. A picture of the canvas
would be 10-50 times larger and fill the 5 MB of localStorage. Consequence: if art is replaced, old
photos show the new art. Which memories get a photo, their icons and the milestone stamps are in
`memories.json`. The album holds 48; the oldest ordinary photos go first, then milestones, the player's
own last. Memories keep their text when a photo goes.

### ADR-37: Installable and offline, without a library (Phase 8)
`tools/pwa.mjs` (a Vite plugin) writes `sw.js` with the list of built files and a version made from their
contents. The service worker keeps one complete version and serves only that, so files of two versions
never mix and the game runs offline after the first visit. A new version downloads in the background and
takes over when the player taps "Update the game" on the title screen, or the next time the app starts.
**After publishing, a phone therefore shows the new version on the second start at the latest.**
`manifest.webmanifest` and the Apple tags make it open full screen, either way up, from the home screen.
The service worker is not used by `npm run dev`.

### ADR-38: Creature sheets load when needed (Phase 8)
Loading all 104 creature sheets up front cost most of the memory. Only the babies come with the game (eggs,
title screen); `CreatureSheets.js` loads the others for the pet that needs them: before the home opens,
before a pet grows, and for photos of younger days. If a sheet cannot be loaded the baby's is used.

### ADR-39: Filling a phone screen (Phase 8)
- **Size:** whole multiples left 8-16% of a phone's height unused. From 2 device pixels per CSS pixel on
  (`FINE_SCREEN`) an uneven game pixel is too small to see, so the game takes the full height there.
- **Sides:** phones are longer than 16:9. `backdrop.js` shows a 32x18 copy of the picture, twice a second,
  stretched and blurred beside the game instead of black bars (about 0.1 ms per copy).
- **Fullscreen:** tapping Continue or New Egg on a phone also enters fullscreen
  (browsers only allow it from a tap). `settings.fullscreen` is `null` until the player uses the switch in
  Settings; then that choice counts. iPhone browsers cannot do it for a web page: Settings explains Add to
  Home Screen instead, and the installed app shows no switch because it is full screen already.
- **Notch:** the same margin left and right, so the game stays in the middle.
- **Fingers cannot hover:** in the shop, bag, stove and food menu a first tap shows what something is, a
  second tap on it (or the button) buys or uses it. `TOUCH` texts leave out the keyboard.

### ADR-40: The pet family and the collection book
- **One active pet, the rest is a list.** `data.pet` stays the pet the player is with, so every older system
  works unchanged; `data.family` holds the other full pet records. `switchPet` swaps a record; HomeScene then
  restarts behind a short fade in the room where that pet is.
- **Others look after themselves.** Their needs drift towards a calm level (`family.json > rest`) and they never
  get sick (so they never die, ADR-43). Having many pets is not more chores. They do grow up, have birthdays and find their adult form.
- **Companions** (`Companion.js`) walk, rest, nap (longer at night), visit each other and romp. They never use
  furniture, so they are never in the way of the player's pet. `roam` moves them between rooms every 2-5
  minutes, at most 3 others per room; somebody is usually in the player's room, and one may follow through a door.
- **Eggs:** one nest, in the bedroom. The first extra egg is a present, later ones cost 80-300 coins by rarity.
  The offer stays the same all day. Creatures the player never had are 3 times as likely (`eggs.newWeight`).
- **Shared and separate:** coins, bag, home, tasks and awards belong to the player. Needs, memories, outfit,
  tricks, likes and streak belong to the pet; memories carry the pet's `uid`. A hat sits on one head at a time.
- **Book:** `player.book` remembers every creature and adult form, even after the pet's data changes. 8 creatures
  x 5 forms; unknown ones are silhouettes with a hint. New entries pay coins (20 / 35 / 60, form 40).
- **Photos** include the others in the room; they gather around the pet first.
- **New Egg** on the title adds to the family. Erasing everything moved to title Settings > Start over.

### ADR-41: Upright on a phone (version 1.2.0)
Held upright, the game used to be the sideways picture in a narrow strip. Now it has a layout of its own.
- **`view.js` says what the screen shows.** `view = { w, h, tall }` is 480x270 sideways and 270 wide, 400-620 high
  upright (`chooseView`, from 1.2 times higher than wide). Nothing may keep a size from when the file was loaded:
  read `view` while drawing. `ROOM_W/ROOM_H` are the size of a room, which never changes, and neither does the save.
- **Turning.** `scaling.js` waits 120 ms, resizes the engine and calls `announceView`. Scenes start over and open
  again what was open: `UIScene.keep`, the egg offer, the typed name, the settings on the title. A mini-game or a
  hatching egg cannot start over, so `keepLayout` fits the old layout into the new screen until it is done.
  Phaser's `scale.refresh()` does not measure its parent again: call `getParentBounds()` first.
- **Home.** `tallHome()` divides the height: room window (270x270), needs, line about the day (if there is room),
  two rows of four buttons, all within reach of a thumb. `RoomCamera` is the window: it follows the pet, a swipe
  looks around for 6 seconds, a piece of furniture dragged to the edge moves it on. Upright a tap counts when the
  finger lets go, since it may be a swipe. Use `roomView.toRoom(pointer)`, never `pointer.worldX`: that may
  belong to the camera of the scene above.
- **Menus, journal, title, eggs, naming, decorating:** same classes, with the places chosen by `view.tall`.
  More rows, fewer columns, taller buttons, texts wrapped.
- **Mini-games** have an upright field: Berry Catch drops faster over the longer way, the pet is slower on the
  narrower ground, Hop Hop has a lower top speed (less to see ahead), Memory Match has double-size cards and the
  treasure island lies on its side (5 x 8). `SideDrag` converts the finger's place, for a field shown smaller.
- **Panels catch taps where they are.** The engine counts a container's tap area from its middle, so every
  `NineSlice` caught taps half a panel up and to the left. It returns 0 for `displayOriginX/Y` now.

### ADR-42: Lamps light the room
The shade over a room used to follow the time of day only, so switching a lamp changed little more than
the lamp. Now `RoomLight.js` (pure, tested) works out a shade from the time of day AND the lamps
(`lighting.json`): off darkens the room at any hour, on leaves it bright with a pool of light around every
lamp. `RoomSystem.paintShade` paints it into one 480x270 canvas texture, only when something changes
(about 4 ms). The arcade, fish tank and a playing TV shine by themselves; by day an unlit room still gets
light from its windows. Outdoors the lantern matters only after dark. A room without lamps follows the
time of day. Photos use the same shade. Switching a lamp does not wake a sleeping pet.

### ADR-43: A pet can die of neglect
Asked for by the player after 1.2.1. The rule is one number: a pet that stays sick for `sickness.death.afterHours`
(72) dies (`CareSystem.illness`, pure and tested). Sick means health under 40, which takes days of neglect.
Medicine cures it at once, and good care (needs above 50) makes the pet better by itself in about 20 hours, so
"three days sick" means three days with neither. Time with the game closed counts: `simulateOffline` says when
during the time away the pet fell ill (`sickAt`), and the illness counts from then. Left completely alone, a
well-fed pet dies after about five days.
- Warnings: after a day of illness the pet is "very ill", in the last day "critically ill". The line under the
  needs counts down the time left, the name tag says "(very ill)", and a message says it again when it gets
  worse and every 10 minutes in the last day, also on opening the game. Falling ill says what will happen.
- When it dies: the pet lies down and fades, everything closes, and a message waits for OK. The pet gets a
  gravestone in the garden (`home.graves`, along the fence where nothing stands; tap it for the name and how
  many days it lived) and a memory. The oldest of the other pets is who the player is with now. With nobody
  left (and no egg in the nest) the player chooses a new egg, free, and keeps the home, coins and everything.
  If it died while the game was closed, the title screen says so before going on.
- Only the pet the player is with can die: the others look after themselves (ADR-40).
- `MIGRATIONS[8]` (save version 9) restarts the clock for a pet that is sick when the update arrives.

### ADR-44: Mud is made from the pet's own picture
One dirt overlay for every creature (two sizes) put its spots on the face of some creatures. `MudSheets.js` now
makes a mud texture per sheet and mud level the first time it is needed, with the sheet's own frames: grubby is
muddy paws, filthy adds a few splashes just above them. Mud goes only on the body (not its outline, not into
the air), only in the bottom six rows, and never next to a dark line above the feet (an eye or a mouth). The
mud sprite shows the same frame as the pet, so it moves with every animation. `tests/mud.test.js` checks every
frame of every creature sheet.

### ADR-45: Every piece of furniture says what it does, and does something
Players could not tell what the sink, the wardrobe or a picture was for: the pet walked over and reacted, and
for about a dozen pieces ("inspect") that was all that happened. Now:
- A tapped piece shows its name and its `use` from `furniture.json` for two seconds ("Sink & Mirror: Brush
  teeth"). `HomeScene.showUse`.
- Whatever the pet does, the needs it changed float up beside it: a need icon and +12 / -2, the biggest three.
  `HomeScene.noteGain` adds up every `NEEDS_CHANGED` in 150 ms (a meal and its bonus show as one), but not the
  offline catch-up.
- Nothing is only looked at any more: bookshelf = read a picture book; house plants = water them; pictures
  and posters = admire them (a gaze, which now goes through `applyActivity` so it shows and wears off);
  blocks = build a tower; bunting = a party dance; cuckoo clock = wait for the cuckoo; gumball machine = one
  gumball a day (`perDay`, `GameState.takeDaily`, kept in `flags.daily`); the dining table = a meal at the
  table (same food picker as the bowl, food drawn on the tabletop); trophy shelf = the pet admires it and the
  journal opens on Awards (only when you tapped it, never when the pet wanders there by itself).
- `tests/furniture-uses.test.js` checks every tappable piece has a `use` and none is look-only.

### ADR-46: Pets feel alive (expansion phase 1)
The expansion brief (EXPANSION_AUDIT.md) asked that each personality show at least three behaviours of its
own, greet the player its own way, not repeat itself, and never get in the way of care.
- **New behaviours** (`LivingBehaviors.js`, existing animations only):
  - `bringToy`: pushes a toy (its favourite if it is in the room) to the front of the view and waits about
    7 s. Tapping the pet or the toy is a yes: play, plus +4 happiness, +3 affection.
  - `favoriteSpot`: rests on the piece it rested on most (at least twice; sometimes it walks to another room
    for it). Naps and rests count; it is saved in `pet.habits.spots`.
  - `comeOver`: not chosen by itself. When the player stands something back up (a mop brings the pet over to help: ADR-53), an idling
    pet may come over and watch. The chance comes from the personality (`comesOver`: affectionate 0.9,
    independent 0.05).
  - `peekOut`: hides, creeps out slowly, waves.
  - `hideToy`: rolls a toy elsewhere, never near a door, bed or the bowl (`keepClear`).
  - `soloPlay`: bats a toy back and forth alone, then grooms beside it.
  - `sprint`: laps of the room.
  - `inspectNew`: sniffs every piece the player moved or put out while decorating.
- **Signatures**: playful play/bringToy/chase; lazy nap/flop/favoriteSpot; curious investigate/snoop/
  inspectNew; affectionate seekAttention/cuddle/comeOver; mischievous mischief/knockOver/hideToy; independent
  window/explore/soloPlay; shy hide/peekOut/favoriteSpot; energetic zoomies/sprint/bringToy. They also count
  as personality clues.
- **Greetings**: `personalities.json` `greeting` {style, text}: run, peek, glance, yawn, zoom, bounce, sniff,
  sly. `HomeScene.greet` shows the text and `greetCommand` acts it out. A shy second pet steps back and peeks
  before it says hello (`Companion.hello`).
- **Rules** (`behaviors.json`, `PetHabits.applyRules`): a behaviour the pet chose cannot come back until its
  cooldown is over. `gates` leave out what it isn't up to: active behaviours need energy (and some need
  hunger), and a sick pet starts none. Toy behaviours need a loose toy in the room, and night tones down
  laps and toys. The player's commands still come first, and none of these run while the pet sleeps.
- **Save version 10**: `MIGRATIONS[9]` gives every pet `habits: { spots: {} }`.
- `tests/habits.test.js`: every signature and weight is a real behaviour; each signature is weighted above
  average; cooldowns and gates; learning a favourite spot; the out-of-the-way check; come-over chances; a
  version 9 save loading with family pets.

### ADR-47: Bond, a lasting relationship with each pet (expansion phase 2)
The brief asked for a long-term Bond that is not Affection (a short-term need), grows from meaningful
things without grinding, shows in the journal, and unlocks something at each level.
- **Data** (`bond.json`): points per source, each counted at most `perDay` times a day, and at most
  `dailyMax` (25) points a day in all. Playing together 2 (4 a day), a meal 1 (4), tricks 3 (2), a photo 2 (2),
  10 minutes of time together with the pet awake 2 (3), answering when it asks 3 (3), a hello to one of the
  others 1 (2), and a birthday 15 (on top of the daily maximum). Points never go down, and Affection is not
  touched (except a +10 treat at each level-up).
- **Levels**: Stranger 0, Acquaintance 30 (about 2 days), Friend 100, Best Friend 220, Soulmate 400 (about
  3 weeks of normal play; the fastest possible is 16 days).
- **Unlocks**:
  - Acquaintance: it hurries over to you before its personality greeting (`greetCommand`).
  - Friend: "Dance together" in the Play menu, wherever the pet is (`activityMenu` takes extra activities).
  - Best Friend: once a day it brings a small present (`bringPresent`, `takePresent`).
  - Soulmate: the Friendship Charm, a neck accessory that is never sold (`bondGift` in items.json; its icon
    goes at the end of the icon sheet so older icon numbers stay put).
- **Answering a request**: when the pet asks (a need thought, seeking attention, a cuddle) the game notes
  `askedFor(need)`; feeding, medicine, a wash or petting that helps that need within 45 s counts, and so
  does taking the toy it brought.
- **Each pet has its own bond.** A hello or a birthday counts for the pet it belongs to.
- **Level-up**: a memory `bond_N` (with a photo), a toast saying what it unlocked, and the pet celebrates
  in its own personality's greeting style.
- **Journal**: the profile shows the level, a progress bar and what the next level brings.
- **Save version 11**: `MIGRATIONS[10]` gives every pet `bond` as a Stranger.
- `tests/bond.test.js`: the data, the daily limits and how many days each level takes, levels and unlocks,
  time together, which actions count (and that the pet's own play doesn't), answering requests, levelling
  all the way up (charm once, present once a day), and a version 10 save.

### ADR-48: Daily routine, weather and seasons (expansion phase 3)
The brief asked for an optional daily routine that leaves room for needs, personality and the player, and
a simple state-based weather that the pet reacts to, with day/night and seasonal changes.
- **Weather is worked out, not stored** (`WeatherSystem.weatherFor`): the season comes from the month
  (`hemisphere` in weather.json flips it for the south), and every `changeHours` (4) the weather is drawn
  from that season's chances with a hash of the save's start time, the day and the block. So it is the
  same after a reload, different for each save, and needs no save change. Kinds: clear, cloudy, rain and
  (winter only) snow. `gameState.weatherOverride` and the Y debug key force one.
- **What it looks like** (`WeatherView`, rebuilt only when weather, time of day or room change): the
  garden gets an overcast sky (three new sky pictures), a dimmer light, rain with splashes, or snow with a
  white cover that fades in; no sunbeam, no butterflies or fireflies while anything falls. Indoors, any
  furniture with `glass` (the curtained window) shows grey and rain or snow in its pane. Rain and snow
  have their own ambience (rain in the garden, softer rain indoors, winter wind for snow).
- **Seasons**: falling petals in spring and autumn leaves in the garden on dry days; in December a wreath
  on every inside door, in October pumpkins in the garden. A toast says when the weather changes. The
  wreath is fastened to its door (`Furniture.attach`), so it hides while the door stands open.
- **Reactions** (`RoutineBehaviors.js`, weights in `BehaviorSystem.weatherWeights`):
  - rain or snow indoors: it sits at a window and watches (`watchWeather`, the top choice);
  - rain in the garden: it shakes off (a little mud) and goes back in, unless you sent it out in the last
    minute; no chasing butterflies;
  - snow in the garden: it pounces in the drifts (`snowPlay`, more for playful pets);
  - exploring never picks the garden door in rain or snow; on a sunny day it often heads outside.
- **Routine** (`routines.json`): five periods (morning, mid-morning, afternoon, evening, night). Each
  multiplies some existing behaviour weights (never adds new ones) and most have one **moment**:
  morning stretch and breakfast, an afternoon in the garden if it's sunny (else TV, a book or the window),
  waiting for dinner, and a yawn and bed. A moment happens at most once per period
  (`habits.routine.done`, kept to 10 entries; after midnight counts as the night before), with a chance per
  pick that personality changes (lazy pets sleep in and go to bed early, energetic ones the opposite).
- **It never gets in the way**: no moment while the pet is sick, a need other than hunger is below 20, or
  within 60 s of the player's last command; any player command interrupts it like any behaviour. Settings
  has a **Daily routine** switch (`settings.routines`) that turns the nudges and moments off; weather
  reactions stay.
- **First memories**: the first rain, the first snow, and the first time playing in snow.
- `tests/weather.test.js`: seasons both ways, weather stable within a block and changing across them, no
  snow outside winter, the art, sounds and particles all exist, the routine covers each hour once and
  names real behaviours, weights, once-a-period moments and personality chances, and the game state.

### ADR-49: Quests (expansion phase 4)
The brief asked for daily, personal and long-term quests, kept apart from achievements, with visible
progress, rewards claimed once, never a quest that cannot be done, and none required.
- **Daily quests are the daily tasks** (progression.json): the brief's daily examples were already
  there; a "Take a photo" task was added. They still pay automatically, and moved from the Awards page to
  the new **Quests** page.
- **Personal quests** (`quests.json` `personal`, saved in `pet.quests`): up to `active` (3) at a time,
  earliest `tier` first in an order of the pet's own (hash of the pet and quest). On top of those, one
  personality quest per personality, but only once that trait is discovered, so a quest never gives the
  hidden personality away. A quest is offered only when it can be done (`requires`: the garden, another
  pet, furniture with an action), is old enough (`minStage` / `minBond`), and is not already complete.
  Progress keys starting `pet:` count what the player does **with this pet** from when the quest starts
  (`pet.quests.counts`, bumped next to the player stats); others (tricks, bond, rooms, discoveries) are
  read from the pet. The shy quest's `effect: brave` makes the pet hide much less afterwards.
- **Long-term quests** (`long`, saved in `player.quests.long`): goals in steps over the whole save,
  using existing stats where they exist (creatures, forms, treasures), the furthest stage any pet has
  reached, different recipes cooked (`recipe:<id>`, counted from now), and four furniture collections
  (sold in the shop, none of them in a new house). They overlap some achievements on purpose but pay in
  items rather than doubling coins.
- **Claiming** (`GameState.claimQuest`): the quest is marked done (or moved to its next step) before
  anything is paid, then the game saves; a second claim, or one after a reload, finds nothing to pay.
  An accessory the player already owns is paid as half its shop price.
- **Feedback**: a toast when a quest can be claimed (once, `told`), a gold dot on the Journal button, the
  line under the room on a phone, and a memory for each finished personal quest and long-term quest.
- **Journal**: tabs are now as wide as their labels (eight tabs). Quests page 1 is today and the pet's
  quests; the long-term quests follow, split into pages by each row's measured height.
- **Save version 12**: `MIGRATIONS[11]` adds `quests` to every pet and the player.
- `tests/quests.test.js`: the data (keys, items, requirements, one quest per personality, collections
  that can be bought, goals that can be reached), what a new pet is offered, counting from the start,
  claiming once (also after a reload), long-term steps and owned accessories, collections, and a version
  11 save.

### ADR-50: Room activities (expansion phase 5)
The brief asked for a small number of polished interactions in the existing rooms, each with a clear
purpose, readable feedback and animations, working with mouse, keyboard and touch, and no furniture
that does nothing. Everything the phase listed was built.
- **Where the code lives.** Pure rules in `systems/RoomActivities.js` (tested); the save side in
  `core/ActivityState.js`, mixed into `GameStateStore` with `Object.defineProperties` so its getters
  survive; the pet's side in `systems/ActivityBehaviors.js`, mixed into `BehaviorSystem` the same way.
  `BehaviorSystem.useFurniture` asks `activityAction` first and falls back to the old code when it
  returns null, so existing furniture behaves exactly as before. `systems/RoomExtras.js` draws what an
  activity leaves on furniture (plushies, the painting, the nightlight colour, the feeder, the fire);
  `scenes/HomeActivityViews.js` holds the HomeScene hooks (songs, fire, covering eyes, bath toys).
  Tunables are in `data/activities.json`; furniture actions in `furniture.json`.
- **Bedroom.** The pet sleeps in one of three poses (`sleep`, `sleep_curl`, `sleep_sprawl`, new sheet
  rows), chosen by personality, cold weather and chance. The baby mobile plays a lullaby and turns. The
  nightlight has five colours (pick menu; changing it does not wake a sleeping pet); while it is on and
  the lamp is off, it lights the room and the pet sleeps soundly. The plush shelf shows every plushie
  owned (one per creature: claw machine, digging, shop, quests); the pet cuddles its favourite. The
  blanket fort is a hideout and a sleep spot.
- **Bathroom.** Three soaps (pick menu before a bath, or "Just water") add to the bath's effect; owned
  bath toys float in the tub. A bath, shower, swim, puddle or rain leaves the pet wet for a while; the
  hair dryer (or sunbathing, or the fire) dries it, worth a little extra. Bubble Pop is played at the tub.
- **Living room.** The record player plays four songs (they replace the room music until the song
  ends or the room changes); the pet dances to the lively ones, relaxes to the calm one, may doze to the
  lullaby. Dance Along is its mini-game. Hide and seek: the screen goes dark while the player counts, the
  pet hides behind a big piece (`hideBehind`), and the player has three guesses; a tail peeks out after
  a while. The fireplace burns for a few minutes (warmth, drying, a nap), with marshmallows (three a
  day). The board game is Three in a Row against the pet, cleverer as it grows.
- **Kitchen.** The oven bakes (separate from the stove's recipes): a timing bar decides raw, good,
  perfect or burnt, and the servings. Seasonal bakes and holiday meals show only in their season (the
  recipes quest counts only the year-round ones). A birthday cake eaten within two days after a
  birthday is a party, once per birthday.
- **Playroom.** A treat puzzle (faster with practice; a treat when it has refilled), an easel (a
  painting made from a seed, the pet's personality and the room's light, kept in the save as a short
  string; shown on the canvas and in the album, where it can be thrown away), an obstacle course
  (timed, a best time), and two machines: the claw machine (Claw Catch; the day's first catch is the
  prize: a new plushie, or coins for one already owned) and the Snack Stack cabinet. Machine games are
  played on their furniture, not listed in the arcade.
- **Garden.** The feeder takes a bag of bird seed and stays full for a few hours; birds visit by season
  and time (only the owl at night) and go in the bird book. Bugs come out by season, weather and time;
  tap one and the pet pounces (a chance, by personality and energy), and it goes in the bug book. Water
  creatures (dogs, slimes, dragons) swim in the pond with a waterline across the sprite; others paddle.
  Rain makes a puddle to jump in, snow a snowman to build (it stays until the snow goes), sun a spot to
  sunbathe, clouds shapes to watch. The view over the fence can be changed (three new ones, bought once).
  Spring garlands, summer lanterns and autumn leaves join the seasonal decorations.
- **Menus.** Weather activities are offered only in their weather and time of day; a room's activity
  list is paged ("More...") when it does not fit. A small bug under the pointer wins a tap over the
  furniture it is on. New tall pieces are placed back against the wall.
- **Journal.** The album holds paintings with photos; Finds has a second page with the plushie, bird and
  bug collections (silhouettes and hints for the missing ones).
- **Save version 13**: `MIGRATIONS[12]` adds `activity` records to every pet and the player; the new
  pieces (`since: 13` in rooms.json) are added to existing homes.
- `tests/room-activities.test.js`: the data, the pure rules (sleep poses, plushies, times, paintings,
  birds and bugs, baking, offered activities, hiding spots, the mini-games' rules), a version 12 save,
  the claw prize once a day, a dug-up plushie, bake servings and seasons, the birthday party once,
  garden views bought once, wet fur and the nightlight.

### ADR-51: Evolution and collectibles (expansion phase 6)
The brief asked for appearance variations, a bigger collection book, garden collectibles with
discovery rewards, and optional rare forms with no hidden or unfair requirements. The five forms stay
as they were. The player chose: all five rare forms, each with its own art and its requirement shown
openly; the player picks when a pet could change; pets from older saves get a look too; and a mystery
egg turns up very rarely. Everything the phase listed was built.
- **Where the code lives.** Pure rules in `systems/PetLooks.js` (looks), `systems/RareForms.js` and
  `systems/Collections.js` (sets, noses, the mystery egg), all tested. The save side is
  `core/CollectionState.js`, mixed into `GameStateStore` with `Object.defineProperties`, like
  ActivityState. `scenes/HomeCollectionViews.js` holds the HomeScene side (offering a rare form, the
  set and egg messages). Tunables are in `data/looks.json`, `evolution.json` (rare forms), and
  `garden.json` (sets, noses, mysteryEgg).
- **Looks.** Every pet has a coat pattern (plain, spots, a patch, stripes, socks, a blaze), an eye
  colour (six) and a little habit of its own (seven: chasing its tail, hops, a big stretch...). All are
  picked once from its uid, so they never change and old pets get theirs on load. A grown-up also gets
  one trait from how it was raised (rosy cheeks for sweets, a glossy coat for a clean life, scruffy fur
  for exploring, sparkly eyes for play, dreamy eyes for naps), or none if nothing stood out.
  A new pet's look is picked from its egg's uid, so the hatching and naming screens can show it.
- **How looks are drawn.** No new sheets: `LookCover` (entities/LookCover.js) lays an overlay sprite
  over any creature sprite, like the outfit does, and follows its frame, flip, scale and tint. The
  overlay texture is made once per sheet and look by `lookSheet`. The art generator draws open pupils
  in a key colour (`PUPIL`, one step off the outline ink) and writes each sheet's fur colours to
  `data/pet-colours.json`. `lookPixels` finds fur by exact colour and places marks relative to the
  frame's head and eye anchors (pet-anchors.json). It never touches the outline, the face or anything
  outside the creature. The cover is used for the home pet, the other pets, the wardrobe and book
  portraits, mini-games, photos, the hatching and the naming screen.
- **Rare forms.** Crystal (find the three crystals), Golden (20 awards), Shadow (a mischievous,
  independent or shy pet whose doings are a quarter mischief), Rainbow (Best Friends, 5 tricks, 5 of
  its own quests) and Ancient (an elder visited on 25 days). They live in `evolution.forms` with
  `rare: true` and in `rareOrder`; `formOrder` keeps only the five, so growing up never picks one.
  `rareFormsFor` adds the sheets: 72 more pet sheets (all 8 creatures, adult and elder; Ancient elder
  only). When a pet the player is with could take one, a dialog shows the pet as it would look and why:
  "Become ...", "Stay ..." (no, and not asked again) or "Ask me later". The collection book's Rare page
  shows each requirement and the pet's progress, and can make the change too, also after a no. A pet
  that became a rare form keeps `baseForm`; only the elder-only Ancient is still offered to it.
- **Garden finds.** 9 new treasures (25 in all), in five sets: Nature Walk, Lost Toys, Fossils, Crystals
  and Buried Treasure. A finished set pays coins and a decoration that can only be won (nature frame,
  rocking horse, fossil display, crystal lamp, treasure chest; `reward: true` in furniture.json, never
  in the shop). A pet's personality gives it a nose for one set (`noses`), whose treasures it finds
  more often. Two rare seeds can be dug up: giant sunflowers and glimmerbells, slow crops with their own
  foods. The mystery egg comes up at most once a week (4% of digs, not while one waits) and goes into
  the nest from the bag; it hatches rarer creatures more often.
- **Journal.** The profile lists the pet's look. Finds page 1 shows the treasures set by set with
  their prizes and the pet's nose; page 2 the plushies, birds and bugs; page 3 the tricks. The book has
  Forms, Rare and Looks pages for each creature.
- **Save version 14**: `MIGRATIONS[13]` adds `player.finds` (claimed sets, the last mystery egg).
  Looks are given on load (`giveLooks`), so no migration is needed for them.
- `tests/collectibles.test.js`: the looks data and rolls, the upbringing trait, the overlay pixels
  (only fur and pupils, real colours), colours and anchors for every sheet, looks for new, hatched and
  old pets, a version 13 save, the rare forms' data, goals, offers, taking and turning one down, the
  garden data and sets, a nose, and the mystery egg from the dig to the nest.

### ADR-52: Contests, festivals and more mini-games (expansion phase 7)
The brief asked for one competition type, one new mini-game and seasonal events on reusable systems; for
difficulty levels; for a streak that forgives; for a report on time away made only from things that
happened; and for pet death to be optional without silently changing a save. The player chose: agility and
tricks contests, all three new games (Fishing with a collection, Whack-a-Bug, Pet Racing), five festivals
of about two weeks with prizes that come back every year, the away report, the kinder streak, and pet
death as a setting that starts **on**. Everything was built.
- **Where the code lives.** Pure, tested rules in `ContestSystem`, `FestivalSystem`, `FishingSystem` and
  `AwaySystem`; levels in `MiniGameSystem`; grace in `PersonalitySystem`. The save side is
  `core/EventState.js` (mixed into `GameStateStore`), the pet's part `systems/EventBehaviors.js` (mixed into
  BehaviorSystem), the home's part `scenes/HomeEventViews.js`, the menus `ui/EventMenus.js`. Tunables are in
  `contests.json`, `festivals.json`, `fishing.json`, `away.json`, `minigames.json` and `evolution.json`
  (`graceAfter`).
- **Contests.** Entered at the show stage; three cups each, a cup opens when the one before is won. The
  score is up to 90 for the player's timing and up to 10 for the pet (practice, rest, tricks it knows).
  Rivals score close to a fixed level per cup, the same all day, so skill decides and nothing is drawn at
  the end. The first win of a cup pays its prize once; later places pay coins, less after four a day.
  Tricks needs tricks the pet has learned. Cups belong to the player, so every pet can compete for them.
  The Cup Shelf (won with the first cup) shows the best cup of each contest.
- **Levels.** `levels` in minigames.json: easy, normal and hard change a game's pace, star goals and coins
  (0.7 / 1 / 1.3). Best scores are kept per level; the game remembers the last level chosen. Games without
  `levels` have no buttons.
- **New games.** Fishing (at the pond: cast, wait for the bite, reel without snapping the line; 12 fish by
  season, weather and time of day, kept with their biggest size in the journal), Whack-a-Bug (garden menu)
  and Pet Racing (arcade: four lanes against three rivals). `machine` and `place` keep a game out of the
  arcade list.
- **Festivals.** Fixed dates each year (`from`/`to`, may run over New Year): Spring Mar 20 - Apr 3,
  Birthday May 10-24, Summer Jul 10-24, Halloween Oct 19 - Nov 1, Winter Dec 18 - Jan 2. While one is on:
  garlands over the doors, a corner and a stall in the garden, five things a day to find around the house,
  a few usual activities that count extra, and a game at the stall (one class, `FestivalGame`, with a
  `field` per festival). All of it earns tokens; tokens and prizes are kept, so what is not won this year can
  be won next year. A small coin gift can be claimed once a year. Finds are picked from the save and the
  day, and `findSpot` moves one along when furniture would hide it. Debug: `gameState.festivalOverride =
  'spring'`.
- **While you were away.** After 45 minutes the pet gets something to do every 1-3 waking hours (at most
  six): play, a trip to the garden that may bring something back, a bird at the feeder, a friend. Each is
  first *done* to the save (needs, bag, bird book, paw prints) and only then written down; no need is pushed
  below a floor. The list opens by itself after an hour away, closes with one tap, and stays in the journal
  (Memories). It names nothing the player failed to do.
- **Streak.** One missed day is forgiven, and the next grace day comes after five days in a row. The journal
  says when it is ready, and a message says when it was used.
- **Pet death.** Settings > "Pets can die", on for every existing and new save. Off: a sick pet stays very
  ill until it gets care, and the warnings do not mention dying. Switching it on again restarts the clock of
  an illness already running, so a pet never dies at once.
- **Save version 15**: `MIGRATIONS[14]` adds the contest, festival, fish and away records; old best scores
  count as "normal".
- `tests/events.test.js`: the data, contest scoring and rivals, prizes once, levels, fish by season, the
  festival calendar (also over New Year), finds, tokens and prizes across years, the away events against the
  save, the grace day, the death setting, and a version 14 save.

### ADR-53: Things in the player's hand: throwing toys and mopping (1.12.0)
- **One "something in the hand" mode.** The feather wand, a toy and the mop share it: `HomeScene.holding`,
  `putAway()`, and the event `WAND_MODE` with what is held ('wand' | 'throw' | 'mop' | 'shine' | false). The UI
  hides its buttons, shows one "Put away" button and says what to do (upright the hint stays; sideways it goes
  before waiting messages). Turning the phone keeps it in the hand.
- **Throwing.** A press on a loose toy picks it up at once, so one swipe throws it. `HandTools.flick` turns the
  speed of the last 110 ms into a throw, a tap throws an arc to that spot (`lob`), and `stepBall` lets it bounce,
  roll, come back from the side walls and hop off furniture. How each toy bounces is in `activities.json`
  (`fetch.toys`; a test wants an entry for every movable toy). The pet runs after it, may catch it in the air,
  and carries it back. The first fetch counts as play (boredom, favourite toy, requests); six cheer it up, all
  cost energy, and it stops when it is tired, after 15, or when nobody throws for 15 seconds. A tired or sick pet
  refuses as before. Alone the pet still bats toys about (`playWith`); a toy it brings can be thrown at once.
- **Mopping.** A tap on a print, or the bucket, puts the mop in the hand. A print goes after about 46 pixels of
  rubbing (two passes); the floor stays wet for a moment. The pet comes along: it stands fallen things up, and
  wipes a print itself when the mop rests for 5 seconds, so "Clean the house" still works without mopping. From
  the bucket they go on to every room that needs it; from a print they stay in that room. A sleeping pet sleeps
  on. With no mud anywhere the floor can be mopped to a shine. Upright, a finger at the edge moves the view.
- **Taps after turning the phone.** The report: turned from sideways to upright, taps landed in the wrong place.
  It did not happen in a desktop browser, but one way to cause it did: when the notch margin changes after the
  turn without a resize, the picture moved and the engine kept the old tap area. `scaling.js` now watches the
  page for 3 seconds after a turn, notices changed margins (ResizeObserver, and each tap checks before it
  counts), and lays the page out afresh four times, which also covers reports that home-screen apps on iPhones
  keep the old touch area after a turn. It never does so under a finger. Hop Hop and Snack Stack
  now read taps in the coordinates of the field, so their close button is clear after a turn too.
- Paw prints are darker, so they show on wooden floors.
- `tests/hand-tools.test.js`: flicks, arcs, bouncing, walls and furniture, rubbing, an entry for every toy.

### ADR-8h: Save version 8
`SAVE_VERSION` is 8. `MIGRATIONS[7]` adds an empty `family`, gives the egg a room, marks older memories as the
current pet's and fills the book with that pet's creature and form.

### ADR-8g: Save version 7
`SAVE_VERSION` is 7. `MIGRATIONS[6]` adds the treasure collection, starter seeds, garden, outfit, tricks
and mud. `home.contentVersion` lets `LayoutSystem.addNewContent` add new default pieces (shower, mop,
stage...) to rooms the player has already rearranged, without moving anything.

### ADR-8f: Save version 6
`SAVE_VERSION` is 6. `MIGRATIONS[5]` adds an empty `home.layouts`: older homes look the same as before.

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

**Add furniture:** add an entry to `furniture.json` (name, `description`, texture, `size` in pixels,
`layer`: wall/floor/decal, optional `theme` and `activities` for the menu,
`footprint` for floor items, `approach` offset, `actions` with a `primary`, and `use`: the few words
shown when it is tapped, e.g. "Read a book"; ADR-45), then place it in a
room's `furniture` list in `rooms.json`. Built-in actions: `inspect, nap, play, gaze, nudge,
toggleLight, enter, bedtime, medicine, wand, awards`; an action with `"select": "food"` opens the food
picker (the bowl, or the table with a `foodSpot`); `perDay` limits a timed activity to so many a day;
`cover` names a frame drawn over the pet while it is inside (the shower curtain); any other action is a timed activity configured in JSON (ADR-15, see
`bathtub_claw` for a full example). Multi-frame items declare `frames` (and optional `animations`).
To sell it, add it to `shop.json` `stock` under a home tab (at most 14 items per tab) and run
`npm run assets` so it gets a thumbnail. `tests/customization.test.js` checks sizes, thumbnails and ids.

**Add a wallpaper, wall panel or floor:** draw a tile in `tools/art/decor.mjs`, save it in
`tools/generate-assets.mjs`, list the image in `assets.json`, add it to `surfaces.json` (`name`,
`texture`, `theme`; `starter: true` = free for everyone) and price it in `shop.json`.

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

**Add a festival:** add it to `festivals.json` (`from`, `to`, `game`, `rooms`, `bonus`, `prizes`), a frame to
each festival sheet (stall, doors, yard, finds) in `tools/art/`, and a `fest_...` game with a `field` to
`minigames.json`. **Add a fish:** add it to the end of `fishing.json` and of the fish sheet.
`tests/events.test.js` checks both.

**Add a sound:** add a generator to `SFX` in `tools/audio/sounds.mjs`, run `npm run sounds`, add the
key to `sounds.json` (`volume`, optional `minGap`, `vary`) and call `sfx('key')` where it happens,
or give a furniture action `"sound"` / `"loopSound"`. Music is in `tools/audio/music.mjs`, room sounds in
`tools/audio/ambience.mjs`. To use a real recording instead, drop the file (any format browsers play)
into `public/assets/audio/` and point the `url` at it. `tests/audio.test.js` checks that every
`sfx('...')` call, emote and furniture sound exists.

**Add a daily task or achievement:** add an entry to `progression.json` (`stat`, `goal`, `reward`,
text). Stats are counted in GameState (`track()`); `tests/progression.test.js` checks ids and
game names.

**Add a crop:** add it to `crops` in `garden.json` (`seed`, `row`, `growMinutes`, `yields`), a row of growth
stages in `tools/art/garden.mjs` (`CROP_ORDER`), the seed in `items.json` + `shop.json` and the food it gives.

**Add a treasure:** add it to `treasures` in `garden.json` and its icon to `tools/art/food.mjs`.

**Add a recipe:** add the dish to `food.json` (tag `cooked`) and the recipe to `recipes.json`.

**Add a trick:** add it to `tricks.json` with `steps` (see `_doc` there for the step types).

**Add an accessory:** draw it in `tools/art/accessories.mjs`, then add it to `items.json` (`category`
`accessory`, `slot`) and `shop.json`. **New icons always go at the end** of the sheet, because the data
refers to icons by number. `tests/activities.test.js` checks all of the above.

**Add a memory:** call `this.remember('type', text)` (once ever) or `gameState.addMemory()`, and add the type
to `memories.json` for its icon and, if it should be photographed, the pose.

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
| `pets/<creature>_baby.png` | 8 creature sheets (32×32 frames, 16 animation rows, shared body plan). |
| `pets/<creature>_child.png`, `_teen.png`, `_adult_<form>.png`, `_elder_<form>.png` (Phase 5) | 12 more sheets per species: child 32×32, teen/adult/elder 40×40; bigger bodies, longer legs; forms add a tint, a mark (star, gem), an accessory (bandana, bow, tufts); elders are greyed with brows. Generated from the same body plan. |
| `eggs/egg_<type>.png` | 4 egg designs: wobble frames, 3 crack stages, shell halves |
| `eggs/nest.png`, `cushion.png`, `reveal_rays.png` | Egg nest, selection cushion, reveal sunburst |
| `furniture/*.png` | Bed, curtained window (3 time-of-day frames), bookshelf, wardrobe, nightstand lamp (on/off), plant, rug, painting, ball (4-frame roll) |
| `furniture/*.png` (Phase 3, `tools/art/home.mjs`) | Doors (closed/open), clawfoot bathtub (empty/bubbles), sink & mirror, towel rack, bath shelf, bath mat, rubber duck, wall sconce, fridge (closed/open), counter & stove, wall cabinet, food bowl (empty/full), dining table, pendant lamp, gingham mat, sofa, retro TV (off + 2 picture frames), floor lamp, yarn ball, scratching post, sage rug, pet portrait |
| `rooms/*.png` | Wallpapers (rose, mint, lemon, sage), wainscots (cream, tiles, walnut), trims, floors (oak, mint checker, terracotta, walnut); shading overlay; sunbeam; warm and cool glows; drop shadow |
| `backgrounds/*.png` | Main-menu dusk scene, cloud, firefly mote |
| `ui/*.png` | Need icons (+ journal book icon), emote bubbles (incl. thought, sick, yuck), particles (incl. stink, fly), 9-slice panels and buttons, pointer, logo, favicon |
| `ui/food.png` (Phase 4, `tools/art/food.mjs`) | 20 food icons + medicine (16×16) |
| `ui/feather_wand.png`, `furniture/toy_basket.png` | Feather wand, toy basket (`ui/mop.png` and `garden/wet_floor.png` are in `tools/art/garden.mjs`) (the old dirt overlays are gone: ADR-44) |
| `ui/food.png` (Phase 6) | + vitamins, squeaky mouse, bubble wand icons; `ui/icons.png` + bag, shop, trophy, scroll |
| `furniture/*.png` (Phase 6, `tools/art/playroom.mjs`) | Arcade cabinet (attract animation + playing frame), toy chest (closed/open), beanbag, toy blocks, trophy shelf (5 fill levels), rainbow rug |
| `rooms/wallpaper_stars.png`, `floor_foam.png` | Playroom surfaces |
| `backgrounds/minigame_meadow.png`, `minigame_ground.png`, `minigame_cloth.png` | Mini-game backdrops (meadow, scrolling ground tile, tablecloth tile) |
| `ui/cards.png`, `ui/game_props.png` | Memory cards (back/face/matched); berry, golden berry, pebble, star, toy block |
| `furniture/*.png`, `rooms/*_ocean/forest/candy/space.png`, `floor_sand/moss/wafer/moon.png` (Phase 7, `tools/art/decor.mjs`) | 24 shop pieces (beds, seats, toys, plants, lamps, rugs, wall decor) and 12 themed surfaces |
| `ui/decor_icons.png` (Phase 7) | 40×32 thumbnails of all furniture and surfaces, made from the art above |
| `fonts/pixel*.png/.xml` | 5×7 bitmap font (generated) |
| `audio/sfx/*.flac`, `audio/music/*.flac`, `audio/ambience/*.flac` | 69 chiptune sound effects, 5 music loops, 6 room sounds (generated by `tools/audio/`) |
| `backgrounds/*_tall.png` (1.2.0) | The title, meadow, park and beach for an upright phone (270×620; all but the beach are drawn from the bottom up) |
| `ui/app_icon_*.png` (Phase 8) | Home screen icons |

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

## Phase 7 – completed features

- Decorate mode in every room: drag and drop (mouse, touch, keyboard), put away, storage drawer,
  reset to the original look. Layouts are saved per room.
- 24 new furniture pieces, decorations, lights and rugs; almost all do something for the pet.
- 9 wallpapers, 7 wall panels and 9 floors (the original ones are free), in 4 themed sets.
- Home section in the shop with thumbnails, descriptions and "in the house / in storage" counts.
- Real path-finding; the AI, activity menu and need requests follow the player's furniture.
- Three achievements (decorating and painting); the pet inspects new furniture.
- Save version 6.

### Phase 7 test log (2026-12-12)
132 unit tests pass (23 new in `tests/customization.test.js`). Browser checks:
- A v5 save upgrades and looks unchanged; a decorated room survives a reload.
- Bed dragged; plant on the bookshelf refused ("Something is already there.") and snapped back.
- All home shop tabs; 10 purchases; storage, walls and floor drawers; keyboard nudge, set down, delete.
- All 24 new pieces placed and used by the pet one by one: no errors.
- No bed in the house: warning on leaving, floor nap. Sleeping pet: stays asleep on a moved bed, the
  bed cannot be put away.
- Walk through all 5 rooms with extra furniture in the way; decorating while the pet is walking;
  pausing while decorating; touch drag at phone size (844×390).

Bugs found and fixed during testing:
- Messages covered the drawer; they now drop in under the top bar while decorating.
- The wallpaper drawer opened on the first entry instead of the one in use.
- An interrupted floor nap was still written to the memories.
- The underwater porthole would have cast a sunbeam.

---

## Completing Phases 1-7 (2026-12-12, version 0.8.0)

A check of the whole brief against the game found features that had been put off in earlier phases.
All of them are built now:

| Brief | Built |
| --- | --- |
| Garden: exploring, collectibles, playing outdoors, plants, special items | 6th room: digging, 16 treasures, butterflies, pond, hammock, tree, vegetable bed with 5 crops |
| Bathroom: showering, cleaning | Shower; muddy paw prints and a mop |
| Bedroom: changing outfits. Shop: accessories | Wardrobe, 14 accessories in 3 slots |
| Kitchen: preparing meals | Cooking at the stove, 8 recipes |
| Playroom: training, special activities | Show stage, 7 tricks, daily show |
| Mini-games: ball catching, treasure hunting | Ball Catch and Treasure Hunt (5 games in the arcade) |
| Shop: special items | Treasure map, magic plant food, crystal ball |
| Food influences growth | Good food brings the next life stage closer |
| Journal: favourite toy discovery | Found by playing; shown under Likes |
| Export and import save data | Back up save / Load save file |

### Test log (2026-12-12)
158 unit tests pass (26 in `tests/activities.test.js`). Browser checks, no errors:
- A version 6 save upgrades and keeps its layouts; new egg, hatch, Save & Quit, Continue.
- Every new activity by menu and by tapping; being interrupted in the garden, while cooking and mid-trick.
- Both new mini-games to the results screen; wardrobe on a one-eyed creature; shop, bag and journal tabs.
- Decorating outdoors; the crops move with the vegetable bed. Phone landscape size (844x390).
- Special items; save file made, loaded back, and a broken file refused.
- 3-4 minutes unattended, twice: varied behaviour, nothing stuck.

Bugs found and fixed during testing:
- The home crashed when it was opened a second time in one visit (old coin counter reference).
- A request made while the pet was dozing on the floor, or in the middle of a meal, was silently dropped:
  the pet stayed in the sleeping / eating pose, which refuses other animations. The pose now always ends.
- The stage light washed out the pet; crops stayed behind while dragging the bed; Treasure Hunt's
  numbers were too small; seven shop tabs did not fit; long walks through the house were slow (it trots now).

---

## Phase 8 – completed features (2026-12-13, version 1.0.0)

| Brief | Built |
| --- | --- |
| Pet journal | Framed portrait, page-turn animation and sound, Rename; new Album tab |
| Memories | Icons, 12 milestone stamps that find their memory, 48 photos taken at special moments or by the player, tap to enlarge |
| Sound effects | 69: footsteps per floor, a voice per species, page, camera, birthday |
| Music | 5 loops: title, home, night, garden, mini-games |
| Room sounds | Garden birds, night crickets, kitchen hum, clock, bathroom drips, playroom |
| Animations | 8 new poses, smoother walk, sleep and sad; habits per personality; quirks per room; moving details on furniture; reacts to sounds by looking where they came from |
| Interface | Current room always visible; settings screen on the title and in the pause menu |
| Mobile optimization | Bigger buttons on touch screens, notch margins, turn-your-phone hint, home screen app, offline play, battery saver |
| Performance testing | See below |

### Performance (desktop, development server, same test before and after)
| | Before Phase 8 | After |
| --- | --- | --- |
| Texture memory | 45.1 MB | 11.0 MB (sheets now have twice the rows, but load when needed) |
| Textures | 268 | 170 |
| Audio files | 2.8 MB for 47 sounds | 3.1 MB for 80 |
| Decoded audio | 10.6 MB | 18.5 MB (longer loops; at most 3 are kept) |
| Game step per frame | ~0.2 ms | ~0.24 ms (a frame lasts 16.7 ms) |
| Draw calls | 4 | 3.4-5.9 |

Opening and closing every menu and walking through all rooms over and over leaves objects, timers,
listeners and graphics memory at the same level. Battery saver gives 30 pictures a second on 30, 60, 90
and 120 Hz screens, with the game at normal speed. **Not measured on a real low-end phone.**

### Test log (2026-12-13)
182 unit tests pass. Browser checks, no errors:
- New egg, hatch, naming, home and journal by tapping at phone size (740x360); portrait 375x812.
- All 35 activities in all 6 rooms; all 5 mini-games to the results; decorating; sleeping.
- All 8 species as adults; one pet through every life stage, then reloaded; photos of younger days.
- Settings by tap and key, on the title screen and in the game; renaming.
- The built game on a plain web server: 2.9 MB in 240 files until the title screen; then played with the
  server switched off, including a creature whose sheet had not been used before; an update was offered,
  installed with the button and kept the save.
  (Test offline play with a plain server, e.g. `python -m http.server --directory docs`: the Vite
  development server answers with CSS in a form that cannot be cached.)

Bugs found and fixed during testing:
- Mini-games crashed on opening (missing import from this phase's sound work).
- Every menu left an endless pointer animation behind; after hours of play they would have added up
  (an older bug).
- The first meal was only remembered if the pet finished eating undisturbed (an older bug).
- Battery saver gave 20 instead of 30 pictures a second on 60 Hz screens.
- Offline, scripts and styles were not found in the offline copy (response header `Vary`).

### Phone and polish pass (2026-12-13)
Every screen looked at in phone size (760x350 at 2 device pixels; also 667x375, 375x740 upright, and with
notch margins). Changed:
- The game fills the height; glowing sides; fullscreen on Continue / New Egg (ADR-39).
- Messages drop in under the top bar; they used to cover the buttons at the bottom.
- One tap in the shop bought the item at once, one tap in the food menu served it: now the first tap selects.
- Shop, bag and food cells are bigger, with prices and amounts under the icons instead of on top of them.
- Grey notes on cream panels had a smeared shadow (`COLORS.mutedInk`, `dangerInk` without shadow now).
- No keyboard hints on phones; clearer turn-your-phone hint.
- Feather wand: held 44 px above a finger (`WAND_LIFT`) so the finger does not hide it, and a Put away button
  takes the place of the bottom buttons while playing. On a phone there was no way to stop before.
- Berry Catch and Ball Catch: a finger drags the pet along from anywhere (`SideDrag.js`), a tap still sends it
  to that spot. Decorate: the selected piece can be dragged from any free spot.
  (Checked all other activities: they are tapped, not dragged, and a tap on the floor stops them.)

## Pet family and collection book (2026-12-13, version 1.1.0)
- Hatch more eggs without losing anything; the others live in the home; switch by tapping a pet or in the journal.
- Journal > Family: pet cards, nest, collection book. 8 achievements (41 in all) and 2 daily tasks.
- Save version 8 with migration; `tests/family.test.js`.

### Test log (2026-12-13)
198 unit tests pass. Browser checks, no errors:
- A version 7 save upgraded; free egg, bought egg, warming, hatching and naming beside other pets; 8 pets.
- Tapping a pet and switching, by tap and by keyboard; journal pages at 760x350; home at 375x740 and 1280x720.
- A pet following through a door; naps at night; the garden; photos with friends; decorating; the wardrobe swap.
- 73 simulated minutes with 7 others and room changes: at most 4 in a room, nothing piles up in memory.
- Start over, then a first egg and pet as a new player.

Bugs found and fixed during testing:
- All pets stood on one spot after hatching; a room could hold the whole family. Now they spread out.
- Pets stopped behind the buttons at the bottom, where nobody could see or tap them.
- The egg screen's details line and the "Start over" question ran out of their boxes.

### Sound fix (2026-12-13, version 1.1.1)
The published game could go silent on a phone and stay silent. Phaser pauses sound on `blur` and only resumes
after `focus`, which phones do not always send (fullscreen, messages, other apps); after that no tap helped.
`soundWake.js` checks on every tap, key and return to the game. On phones only leaving the game pauses sound.

**iPhone, version 1.1.2.** 1.1.1 was still silent on an iPhone. Two possible causes, both removed:
- iPhones mute Web Audio in silent mode (WebKit bug 237322). The page now asks for the `playback` audio session
  before the engine opens its output. Side effect: it stops music from other apps, so with all three volumes at
  0 it asks for `ambient` instead.
- Sounds went through the browser's FLAC decoder, and effects were skipped if it said it cannot play FLAC.
  `flac.js` reads the files itself: effects at first use, music in slices of 5 ms.
Settings on phones shows a "Sound check" line (`AudioSystem.status`) so a silent phone can tell us why.

## Upright on a phone (2026-12-14, version 1.2.0)
Every screen has an upright layout (ADR-41); sideways nothing changed. The turn-your-phone hint is gone.

### Test log (2026-12-14)
218 unit tests pass (new: `tests/view.test.js`, `tests/room-light.test.js`). Looked at in the browser with touch emulation:
- 390x780, 390x664, 390x553 and 320x480 upright; 780x390, 780x360 and 1280x720 sideways.
- Home, all menus, shop, bag, seven journal tabs, collection book, photo viewer, settings, title, choosing, warming,
  hatching and naming an egg, decorating (select, drag, swipe, put away, storage, walls), feather, five mini-games.
- Turning with the shop open, while decorating, choosing an egg, hatching, with a half-typed name, during a
  mini-game and on its results.

Bugs found and fixed during testing:
- After turning, the game stayed as small as before in a corner.
- The drawer's invisible tap area covered the buttons above it (see the last point of ADR-41).
- The coin counter was off screen after a mini-game during which the phone was turned.

### Quality control pass (2026-12-14)
A script opened every menu, tab, item and dialog with a worst-case save (longest name, eight pets, seven-digit
coins, everything owned) at 320x474, 390x780/844, 780x390, and looked for text that is cut off, overlaps or is
off screen. Random taps, swipes, keys, second fingers and turns (about 1,600 actions) gave no errors, and 50
turns in a row leave no extra objects or listeners. Found and fixed:
- Hop Hop: the hearts jumped onto the score bar when the phone was turned during the game.
- A second finger on the room counted as a tap and stopped the swipe of the first.
- The line for today's task ran off the screen for the longest task.
- Six or more digits of coins ran under the close button of the shop and other menus.
- A question on the title screen (such as Start over) disappeared when the phone was turned.
- Seed texts (sideways) and one drawer caption (smallest phones) were a little too long.
- Lamps hardly changed the light in a room (ADR-42), and switching one woke a sleeping pet.
- Tapping Decorate while the pet walked through a door did nothing; now it opens right after.

### Fixes from playing on an iPhone (2026-12-14, version 1.2.1)
- Upright, every tap landed a little above or below the finger. The engine places a tap from where the page
  says the canvas is, and that answer could be off on the phone. Each touch now also reads where the browser
  itself saw it land on the canvas (`offsetX/Y` of the pointer event, which comes before the touch event the
  engine reads) and corrects the engine's canvas position first (`installTouchFix` in `config/scaling.js`).
  Tested by making the page report a canvas position 25-40 px wrong: taps still landed exactly. The page can
  no longer scroll or bounce either.
- A dark line ran along the bottom of every wall: the room shading's contact shadow (22% black, 3 px) sat right
  under the baseboard's dark bottom edge, and scaled up on a phone that read as a line. Both are softer now.

- The dark line was still there, across furniture too (lighter above, darker below): the room's own shadows
  (`shading_default.png`: ceiling, wall base, sides) were drawn over everything in the room. They are behind
  the furniture now (`DEPTH.SHADING` 3, just above walls and floors).

## Pets can die of neglect (2026-12-14, version 1.3.0)
See ADR-43. 224 unit tests pass (new: `tests/death.test.js`; the family growing-up test now looks in every two
days, because a pet left alone for eight days dies). Tested in the browser upright: warnings and countdown, a
pet dying with another pet in the home (that pet takes over), the grave in the garden and tapping it, and the
only pet dying while the game was closed (message on the title screen, free egg, coins and graves kept).

### Fixes from playing (2026-12-20, version 1.3.1)
- A dirty pet (often a sick one too) had mud spots over its eyes: see ADR-44.
- The watered soil in the vegetable bed was an oval that hung over the front board, and the middle plot had a
  post running through it. The post is on the front board only now, the wet soil fills each plot between the
  boards, and the plots (`garden_bed.plots`) sit in the middle of the soil.
- Furniture that seemed to do nothing (version 1.4.0): see ADR-45.
- The sink's drip started at the tap's stem and fell about 19 pixels, in front of the stand. It is half size
  now, starts at the spout's tip and fades out as it lands in the basin (`ambientFx` `fallMs`, `scale`).
- The shower curtain stayed open while the pet showered. The shower sheet has a 4th frame, the curtain pulled
  shut on its own; a timed activity with `"cover": "<frame>"` draws that frame over the pet while it is inside,
  sliding shut from the right with a rustle (`performActivity`). The curtain is see-through enough to show
  the pet's shape.

---

## Known issues / limitations

- The upright layout was tested in a desktop browser that imitates phones, not on a real one.

- Family balance is first-pass: egg prices, odds for new creatures, roaming times (`family.json`).
- The collection book's two pages (Pets / Collection book) are switched by pointer only.

- Mini-game balance (star thresholds, coin rates, prices) is first-pass; tune in `minigames.json`,
  `shop.json` and `progression.json` after real play.
- Growth times, dig odds, recipe effects and lesson speed are first-pass values (`garden.json`,
  `recipes.json`, `tricks.json`, `food.json`).
- Sharing a save file was tested as a download on desktop; the phone share sheet needs a check on a
  real phone.
- Contest, race and festival balance was tuned with an automatic player, not with people (`contests.json`,
  `minigames.json`, `festivals.json`).
- Furniture cannot be rotated or sold back, and there is no undo besides Reset.
- Furniture prices are first-pass values (25–240 coins).
- Sounds and music are generated chiptune placeholders (see ADR-25 and ADR-34).
- The home screen app, offline play, notch margins and fullscreen were checked in a desktop browser and by
  unit tests, not on a real phone. The test browser never answered the request for fullscreen, so only the
  request itself is proven there.
- Sound was checked by data (levels, loop points, which sounds fire) and in the browser, but the
  mix should be judged by ear on real devices, especially phone speakers.
- Bedtime switches the lights off only after dark; by day the player can do it.
- When the Browser pane / tab is hidden the game runs at a few fps (browser throttling); timers are
  wall-clock based so the simulation stays correct.
- Stage ages (1 / 3 / 7 / 30 days) and evolution weights are first-pass values; they need a
  balance pass with real play over several days (evolution.json / creatures.json only).
- Child/teen/adult/elder art is generated from the shared body plan: forms differ by tint, marks and
  accessories, not by silhouette (final art can replace the sheets one by one).
- Synthetic key presses from the browser-automation tool were sometimes dropped or doubled when
  sent in quick bursts. Single presses and real typing behaved correctly, and the logic was verified
  step by step, so this looks like a test-harness timing artifact. Worth a re-check on real devices.
- Hatch times (3–8 min) are prototype values; tune in `eggs.json` before release.
- Phaser is ~1.2 MB minified (318 KB gzipped) in its own cacheable chunk.
