# Pixel Pals – TODO

Legend: [x] done · [ ] to do · (P) placeholder that must not become permanent

## Phase 1 – Foundation ✅ (2026-12-10)
- [x] Vite + Phaser 3 project, modular structure, data-driven content
- [x] Pixel-perfect 480×270 rendering, device-pixel integer scaling, fullscreen
- [x] Main menu (Continue / New Pet / Fullscreen, keyboard + touch)
- [x] Full-screen bedroom with furniture, real-clock lighting, lamp
- [x] Animated creature from a sprite sheet (idle, blink, walk, happy, sleep, look, sad)
- [x] Idle behaviour + personality-weighted autonomous AI
- [x] Basic movement (tap-to-walk, keyboard), petting, furniture interactions
- [x] HUD with name, age and all six needs
- [x] Needs decay + offline progression, saving/loading with backup and versioning
- [x] Unit tests (18) and browser test pass

## Phase 2 – Creature system ✅ (2026-12-10)
- [x] Egg selection screen (4 egg types, 4 rarity tiers, creature pools in data)
- [x] Hatching countdown (real time, persists offline), warming, crack stages
- [x] Hatching animation and creature reveal
- [x] Weighted random creature selection (pool weight × rarity weight), rolled at egg choice
- [x] Naming screen (on-screen pixel keyboard + physical keyboard), replaces random starter name
- [x] 8 placeholder creatures, one per category, on a shared body plan
- [x] Animation state machine on Pet (base/one-shot states, priorities, fallbacks)
- [x] Egg phase in GameState/HUD/Home; save v2 + migration from v1
- [x] Unit tests (32) and browser test pass

## Phase 2 follow-ups (small, pick up when convenient)
- [ ] Odds disclosure screen ("possible creatures" list with silhouettes) on egg selection
- [x] Keep the same egg offer (it stays the same all day, see the pet family)
- [x] Digits row on the on-screen keyboard (Phase 8)
- [ ] Re-check rapid keyboard input on real devices (see DEVELOPMENT.md known issues)

## Phase 3 – Home environments ✅ (2026-12-10)
- [x] Bathroom, kitchen, living room: data, surfaces, furniture, lighting presets, ambience
- [x] Doors + room navigation (tap a door, room picker, 1-4); multi-room routes (BFS)
- [x] Walk-to-door → open → fade → RoomSystem.build(next) → out of the matching door; one Pet instance
- [x] Contextual activity menu per room (+ browse other rooms' activities)
- [x] Interactive furniture with gameplay: bath, sink, bowl, fridge, sofa, TV, scratching post, toys
- [x] Data-driven timed activities (performActivity), creature-category restrictions
- [x] `eat` animation row for all creatures
- [x] Unit tests (47) and browser test pass

## Phase 3 follow-ups
- [x] Playroom (Phase 6)
- [x] Garden (see "Completing Phases 1-7")
- [x] Autonomous room changes (hungry → kitchen request, exhausted → bed) (Phase 4)
- [x] Bathroom/kitchen-specific idle behaviours (splashing the duck, sniffing the fridge) (Phase 8)
- [x] Shower, wardrobe and wearable accessories (see "Completing Phases 1-7")
- [x] Door sounds (footsteps still to do)

## Phase 4 – Gameplay systems ✅ (2026-12-11)
- [x] Food data (20 foods, 6 categories, all favourites), inventory, starter pantry, fridge finds
- [x] Feeding flow with food picker, bowl contents, favourites, full/treat rules
- [x] Bathing with dirt visuals and shake-off
- [x] Bedtime with lights out, wake-up routine, auto-bed when exhausted
- [x] Play together (feather wand), tired/sick refusals, boredom
- [x] Happiness coupling, dark-sleep bonus, sickness + medicine + natural recovery
- [x] Need requests (thought bubble + walking to the right room)
- [x] Save v3 migration; 70 unit tests; browser test pass

## Phase 4 follow-ups
- [x] Showering, brushing, cleaning (see "Completing Phases 1-7")
- [x] Inventory screen outside feeding (Phase 6 bag)
- [x] Medicine restock (Phase 6 shop)
- [ ] Feeding by dragging food onto the pet (alternative to the bowl)
- [ ] Balance pass on decay rates with real play sessions (needs.json only)

## Phase 5 – Advanced creature systems ✅ (2026-12-11)
- [x] Aging through 5 life stages by elapsed time (incl. offline), growth scene, birthdays
- [x] Branching evolution (5 forms per species) from care history, visible leaning in the journal
- [x] Personality: primary + secondary trait, discovery by observed behaviour (hint → reveal)
- [x] 9 new autonomous behaviours (zoomies, snoop, knock over, hide, flop, explore, startle, cuddle, bored)
- [x] Pastime counting, favourite discovery, personality likes, disliked foods
- [x] Care streak / relationship bonus
- [x] Pet journal (profile, memories, likes)
- [x] Save v4 migration; 89 unit tests; browser test pass

## Phase 5 follow-ups
- [x] Rename pet (Phase 8)
- [ ] "Family tree / origin" entry in the journal
- [ ] Balance pass on stage ages and evolution weights after multi-day play
- [ ] Distinct silhouettes per evolution form (final art)
- [x] Sound-reaction startles tied to real sound effects (Phase 8)
- [ ] Personality-specific furniture reactions for more objects (wardrobe, bath)

## Phase 6 – Progression ✅ (2026-12-11)
- [x] Bag (inventory UI): feed, use care items, play with toys
- [x] Coins: daily bonus, daily tasks, achievements, special events, mini-games; HUD counter
- [x] Shop: food, treats, care, toys; daily special; per-day limits
- [x] Playroom with arcade, toy chest, beanbag, trophy shelf
- [x] Mini-game scene + Berry Catch, Memory Match, Hop Hop (stars, coins, drops, needs, bests)
- [x] Daily tasks + 19 achievements; journal Awards tab; trophies
- [x] Save v5 migration; 105 unit tests; browser test pass

## Phase 6 follow-ups
- [x] Ball Catch and Treasure Hunt mini-games (see "Completing Phases 1-7")
- [ ] Balance pass on prices, coin rates and star thresholds after real play
- [x] Shop sections for furniture, wallpaper, flooring, decorations (Phase 7)
- [ ] "Special events" calendar (seasonal days with bonus coins / shop items)
- [x] Mini-game sounds and music (added early, see Phase 8)
- [ ] Coin ledger view (recent earnings) in the journal

## Phase 7 – Customization ✅ (2026-12-12)
- [x] Decorate mode with drag-and-drop, move/remove, storage, reset; layouts saved per room
- [x] Wallpaper, wall panel and floor swapping
- [x] Grid/A* path-finding (src/systems/Pathfinder.js)
- [x] 24 pieces of furniture, decorations, lights and rugs; 4 themed sets (ocean, forest, candy, space)
- [x] Home section in the shop; 3 achievements
- [x] Save v6 migration; 132 unit tests; browser test pass

## Phase 7 follow-ups
- [ ] Rotate/mirror furniture; sell furniture back; several saved layouts per room
- [ ] Balance pass on furniture prices after real play

## Completing Phases 1-7 ✅ (2026-12-12)
Everything the brief asks for in Phases 1-7 that had been put off. Rule from now on: what the brief
lists for a phase is built in that phase, or the user is asked first.
- [x] Garden: digging, 16 treasures, 5 crops, tree, pond, hammock, butterflies and fireflies, sky by time of day
- [x] Shower, muddy paws, paw prints, mop
- [x] Wardrobe and 14 accessories that follow every animation
- [x] Cooking: 8 recipes from garden and pantry ingredients
- [x] Training: 7 tricks, lessons, daily show
- [x] Ball Catch and Treasure Hunt
- [x] Special items in the shop: treasure map, magic plant food, crystal ball
- [x] Good food speeds up growth; favourite toy discovery
- [x] Back up save / Load save file
- [x] Save v7 migration; 158 unit tests; browser test pass

## Phase 8 – Polish ✅ (2026-12-13)
- [x] Pet journal: framed portrait, page turns, rename
- [x] Memories: icons, milestone stamps, photo album (automatic and by the player)
- [x] 69 sound effects: footsteps, voices, page, camera, birthday; FLAC files
- [x] 5 music loops (title, home, night, garden, mini-games) and 6 room sounds
- [x] 8 new poses, smoother walk; habits per personality, quirks per room, ambient details
- [x] Settings screen; current room in the HUD
- [x] Mobile: home screen app, offline play, notch margins, bigger touch targets, turn-your-phone hint, battery saver
- [x] Performance: sheets load when needed (45 -> 11 MB), menu animation leak fixed, long-run check
- [x] Export/import of the save as a file
- [x] Phone pass: fills the screen, fullscreen on Continue / New Egg, messages at the top, tap once to select

## Phase 8 follow-ups (need real devices or final assets)
- [ ] Play it on a real low-end phone; check fullscreen, the home screen app, offline play and the sound mix there
- [ ] Final art and audio in place of the generated placeholders

## Pet family and collection book ✅ (2026-12-13)
- [x] Several pets: hatch new eggs beside the others, switch by tapping or in the journal
- [x] The others live in the home: walk, nap, meet, follow through doors, grow up, join photos
- [x] Collection book: 8 creatures, 40 adult forms, hints, coin rewards
- [x] 8 achievements, 2 daily tasks; New Egg keeps the pets, Start over in title Settings
- [x] Save v8 migration; 198 unit tests; browser test pass
- [ ] Balance pass on egg prices and roaming after real play

## Upright on a phone ✅ (2026-12-14, version 1.2.0)
- [x] Home: window into the room that follows the pet, swipe to look around, needs and eight big buttons below
- [x] Upright menus, shop, bag, journal, collection book, settings, title, eggs, hatching, naming, decorating
- [x] Upright fields for all five mini-games, tall backdrops
- [x] Turning the phone at any time; what was open stays open
- [x] Quality control pass: seven small faults found and fixed (see DEVELOPMENT.md)
- [x] Lamps really light and darken a room, day and night
- [x] 218 unit tests; browser test pass in four upright and three sideways sizes
- [ ] Play it upright on a real phone
- [x] 1.2.1: taps upright landed above or below the finger (fixed); dark line where wall meets floor (softened)
- [x] The dark line across furniture: room shadows are behind the furniture now
- [x] 1.3.0: a pet that stays sick for three days without care dies: warnings, grave in the garden, new egg (ADR-43)
- [x] 1.3.1: mud no longer covers a dirty pet's face (ADR-44); planted soil sits inside the garden bed
- [x] 1.4.0: tapped furniture says what it does, need changes float up from the pet, and every look-only piece got a real use (ADR-45); the sink drip falls into the basin; the shower curtain closes while the pet showers
- [x] 1.5.0 (expansion phase 1): pets feel alive: 8 new personality behaviours, a greeting per personality, cooldowns, a favourite spot (ADR-46)
- [x] 1.6.0 (expansion phase 2): Bond, 5 levels from Stranger to Soulmate, each unlocking something; shown in the journal (ADR-47)
- [x] 1.7.0 (expansion phase 3): daily routine, weather (rain, snow, overcast) and seasons, with the pet reacting to them (ADR-48)
- [x] 1.8.0 (expansion phase 4): quests, daily, personal (by personality and progress) and long-term, claimed in the journal (ADR-49)
- [x] 1.9.0 (expansion phase 5): room activities in every room: sleep poses, mobile, nightlight colours, plush shelf, fort; soaps, bath toys, hair dryer, Bubble Pop; record player, Dance Along, hide and seek, fireplace, Three in a Row; oven baking, seasonal and birthday bakes; treat puzzle, easel, obstacle course, claw machine, Snack Stack; bird feeder, bugs, swimming, puddles, snowman, sunbathing, cloud watching, garden views, more seasonal decorations (ADR-50)
- [x] 1.10.0 (expansion phase 6): every pet has its own coat pattern, eye colour, habit and grown-up trait; five rare forms (Crystal, Golden, Shadow, Rainbow, Ancient) with open requirements, chosen by the player; 25 treasures in five sets with decoration prizes; a nose for one set by personality; two rare seeds; a mystery egg about once a week at most; the book's Rare and Looks pages (ADR-51)
- [x] 1.10.1: Settings held upright: a wider panel with taller rows and bigger buttons; a whole row can be tapped (a toggle's words too) with no dead gaps between rows; a tap on the edge of - or + is one step (it used to mute the sound or turn it to full)
- [x] 1.11.0 (expansion phase 7): agility and tricks contests with three cups each and a cup shelf; Fishing with 12 fish to collect, Whack-a-Bug and Pet Racing; easy, normal and hard levels; five yearly festivals with a stall, a game, things to find and prizes; "While you were away"; a streak that forgives a missed day; "Pets can die" as a setting, on by default (ADR-52)
- [x] 1.12.0: throw the ball, duck and yarn and the pet brings them back; mop paw prints by hand while the pet helps; taps are measured afresh after turning the phone; darker paw prints (ADR-53)
- [ ] Check on a real iPhone that taps land right after turning it from sideways to upright (home-screen app)
- [ ] Balance pass on contests, levels and festivals after real play

## Placeholders to replace (P)
- (P) All art in `public/assets/` is procedurally generated placeholder art (see DEVELOPMENT.md)
- (P) Child/teen/adult/elder and evolution-form sheets are generated from the shared body plan
- (P) All 8 creatures are procedural placeholders sharing one body plan (tools/art/creatures.mjs)
- (P) Egg designs, nest, cushion and reveal rays are procedural placeholders (tools/art/eggs.mjs)
- (P) Hatch times are short prototype values (eggs.json)
- (P) Stage ages and evolution weights are prototype values (creatures.json, evolution.json)
- (P) Bathroom, kitchen, living-room furniture, doors and surfaces are procedural (tools/art/home.mjs, room.mjs)
- (P) The `eat` animation is a simple head-down chomp on the shared body plan
- (P) Food/medicine icons, dirt overlay, feather wand and toy basket (tools/art/food.mjs)
- (P) Playroom furniture/surfaces, mini-game backdrops, cards, game props, toy icons (tools/art/playroom.mjs, food.mjs, ui.mjs)
- (P) Phase 7 furniture, wallpapers, panels and floors (tools/art/decor.mjs)
- (P) Garden, shower, stage, accessories, crops, treasures (tools/art/garden.mjs, accessories.mjs, food.mjs)
- (P) Rare-form art, coat patterns and set prizes (tools/art/creatures.mjs, collectibles.mjs; looks are drawn at runtime by PetLooks.js)
- (P) All sounds and music are generated chiptune placeholders (tools/audio/)
- (P) Prices, coin rewards and mini-game thresholds are prototype values (shop.json, progression.json, minigames.json)

## Known bugs / tech debt
- Browser checks by script miss nothing that runs, but a name that is never imported only shows up when its
  code runs: there is no linter in the project yet.
