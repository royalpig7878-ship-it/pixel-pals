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
- [ ] Keep the same egg offer until one is chosen (store it in the save)
- [ ] Digits row / page on the on-screen keyboard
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
- [ ] Garden (rooms.json + door; brief lists it)
- [x] Autonomous room changes (hungry → kitchen request, exhausted → bed) (Phase 4)
- [ ] Bathroom/kitchen-specific idle behaviours (splashing the duck, sniffing the fridge)
- [ ] Shower and outfit-changing (wardrobe) interactions (Phase 4 / Phase 7)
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
- [ ] Shower / soap options and a "brush" tie-in to a dental need (brief: "Showering. Brushing. Cleaning.")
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
- [ ] Rename pet (reuse NamingScene) and a "family tree / origin" entry in the journal
- [ ] Balance pass on stage ages and evolution weights after multi-day play
- [ ] Distinct silhouettes per evolution form (final art)
- [ ] Sound-reaction startles tied to real sound effects (Phase 8 audio)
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
- [ ] Ball Catching and Treasure Hunt mini-games (brief's other ideas; Treasure Hunt fits the garden)
- [ ] Balance pass on prices, coin rates and star thresholds after real play
- [ ] Shop sections for furniture, wallpaper, flooring, decorations, accessories (Phase 7)
- [ ] "Special events" calendar (seasonal days with bonus coins / shop items)
- [x] Mini-game sounds and music (added early, see Phase 8)
- [ ] Coin ledger view (recent earnings) in the journal

## Phase 7 – Customization
- [ ] Furniture placement mode with drag-and-drop, move/remove, save layouts
- [ ] Wallpaper/flooring swapping (surfaces are already tile textures)
- [ ] Grid/A* path-finding to replace the simple detour in RoomSystem.findPath
- [ ] Decorations, lighting options, themed sets

## Phase 8 – Polish
- [ ] Pet journal polish (portrait frames, page-turn animation, photos)
- [x] Sound effects (45), 2 music loops, Sound/Music volume in the pause menu (added after Phase 6)
- [ ] Replace placeholder sounds with final audio (smaller OGG/MP3 files), more music (night, garden)
- [ ] Footsteps, ambient room sounds (rain, fridge hum, birds in the garden)
- [ ] Settings screen; export/import save UI (SaveSystem already supports strings)
- [ ] Mobile: rotate-device prompt for portrait, larger touch targets review
- [ ] Performance pass on low-end phones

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
- (P) All sounds and music are generated chiptune placeholders (tools/audio/)
- (P) Prices, coin rewards and mini-game thresholds are prototype values (shop.json, progression.json, minigames.json)

## Known bugs / tech debt
- `findPath` only detours around furniture against the back wall (see Phase 7).
- Portrait phones are letterboxed (see Phase 8).
