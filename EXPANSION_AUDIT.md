# Pixel Pals Expansion: Phase 0 Audit

Date: 2026-12-20. Game version 1.4.0 (not yet committed). This audit checks the "Gameplay Expansion
Recommendations" brief against the code as it is today. No gameplay was changed for this audit.

## 1. The project as it stands

| | |
| --- | --- |
| Engine and language | Phaser 3.90, plain JavaScript (ES modules), Vite 8; no other runtime dependencies |
| Platforms and input | Phone (upright layout, home-screen app, works offline) and desktop; touch, mouse and keyboard |
| Game state | One `GameStateStore` (`src/core/GameState.js`) that sends events; scenes and systems listen to them |
| Logic and content | Pure, tested systems in `src/systems/` (needs, care, evolution, personality, progression, garden, training...); content in `src/data/*.json` |
| Saves | localStorage with a backup slot and export/import; versioned (`SAVE_VERSION` 9) with a chain of `MIGRATIONS`, one step per version |
| Tests | 228 `node:test` tests, all passing |
| Art | Generated in code (`tools/art/*.mjs`, `npm run assets`). Creature sheets have 16 animations: idle, walk, sad, sleep, eat, sit, groom, dance, blink, look, sneeze, happy, stretch, pounce, wave, shake |

## 2. Feature audit

Status: **Have** = already built. **Part** = partly there, and the brief wants more. **Missing** = not built.

### Priority 1: pets feel alive
| Feature | Status | What exists today |
| --- | --- | --- |
| Personality drives behavior | **Have** | `personalities.json` gives each personality weights over 17 behaviors, idle habits, likes, walking speed and need rates. `BehaviorSystem.choose()` combines these with needs, time of day, sickness and the room |
| 3+ distinct behaviors per personality | **Part** | Each personality has 1-2 signature behaviors (Playful: play; Lazy: nap, flop; Curious: investigate, snoop; Affectionate: seekAttention, cuddle; Mischievous: mischief, knockOver; Independent: window, explore; Shy: hide; Energetic: zoomies). The other behaviors are shared, with different weights |
| Behavior respects state | **Have** | Tired pets nap and stop playing; sick pets stop zoomies and mischief; night means more naps and no zoomies; very low energy goes to bed |
| Cooldowns and randomness | **Part** | The weighted pick is random, and the last behavior is less likely to repeat (x0.35). There are no cooldowns per behavior |
| Data-driven | **Have** | Weights and habits come from JSON; new behaviors are methods on `BehaviorSystem` |
| Greets you when you return | **Part** | A wave, a "happy" sound and hearts, plus a toast that says how long you were away. It is the same for every personality |
| Follows the player | **Part** | Other family pets follow your pet between rooms. The player has no character on screen, so "following the player" needs a design choice (see Phase 1) |
| Brings a favourite toy | **Missing** | A favourite toy exists (bigger happiness boost) but the pet never brings it |
| Reacts when woken | **Have** | Tapping a sleeping pet wakes it (grumpy if woken early) |
| Favourite resting spots | **Missing** | It naps wherever a nap spot is |
| Harmless messes | **Have** | Muddy paw prints from the garden, knocked-over furniture, the mop to clean up |
| Reacts to the player and nearby things | **Have** | Petting reactions, startles, inspecting new furniture, family pets saying hello |

### Priority 2: Bond
| Feature | Status | What exists today |
| --- | --- | --- |
| Long-term Bond, separate from Affection | **Missing** | Closest thing: a care streak (`relationship.streak`) that raises affection gains by up to +50%. It resets when you miss a day, so it isn't a lasting bond |
| Bond levels, unlocks, shown in journal | **Missing** | |

### Priority 3: routines and environment
| Feature | Status | What exists today |
| --- | --- | --- |
| Time of day | **Have** | Morning, day, evening and night from the real clock; window and room light change; more naps at night |
| Daily routine (wake and stretch, eat, play...) | **Part** | Only the night effects above; no morning routine and no meal-time habit |
| Weather and seasons | **Missing** | No weather or season system, and no rain or snow art |

### Priority 4: room activities
| Feature | Status | What exists today |
| --- | --- | --- |
| Every piece of furniture does something | **Have** | 1.4.0: every tappable piece has a use and says what it does |
| Brief's new activities (fort, hairdryer, music player, fireplace, baking, drawing, bird feeder, bugs...) | **Missing** | Each needs new furniture art |

### Priority 5: quests
| Feature | Status | What exists today |
| --- | --- | --- |
| Daily goals | **Have** | 3 daily tasks a day from a pool of 18, with an all-done bonus |
| Personal pet quests | **Missing** | |
| Long-term goals | **Part** | 41 achievements already cover many long-term goals (all creatures, all forms, raising pets, finds), but they aren't presented as quests |

### Priority 6: evolution and appearance
| Feature | Status | What exists today |
| --- | --- | --- |
| Five forms, chosen by how you raised it | **Have** | Sunny, Swift, Cozy, Wild, Mystic, scored from the care log |
| Variation within a form | **Have** (1.10.0) | Each pet has its own coat pattern, eye colour and habit, and grows up with a trait from how it was raised |
| Collection book | **Have** | Records creatures, forms, rare forms and the looks seen, with coin rewards |
| Rare forms | **Have** (1.10.0) | Crystal, Golden, Shadow, Rainbow and Ancient, with open requirements; the player chooses |

### Priority 7: garden finds
| Feature | Status | What exists today |
| --- | --- | --- |
| Digging, treasures, rarity, Finds page | **Have** | 25 treasures in 4 rarities and 5 sets with decoration prizes, plus seeds, food and coins. The tree drops finds too |
| Personality affects finds | **Have** (1.10.0) | Each personality has a nose for one treasure set |
| Mystery eggs, fossils, crystals | **Have** (1.10.0) | Fossils, crystals, old toys, coins, two rare seeds, and a mystery egg about once a week at most |

### Priority 8: competitions and events
| Feature | Status | What exists today |
| --- | --- | --- |
| Competitions | **Have** (1.11.0) | Agility and tricks contests, three cups each, decided by the player's timing |
| Seasonal events | **Have** (1.11.0) | Five festivals of about two weeks; prizes come back every year |

### Priority 9: mini-games
| Feature | Status | What exists today |
| --- | --- | --- |
| 5 games, best scores, stars, coins with a daily limit | **Have** | |
| Difficulty levels | **Have** (1.11.0) | Easy, normal and hard, with a best score each |
| New games | **Have** (1.11.0) | Fishing, Whack-a-Bug, Pet Racing and one game per festival |

### Care and rewards (section 12)
| Feature | Status | What exists today |
| --- | --- | --- |
| Sickness with warnings | **Have** | Sick, serious and critical warnings and reminders; medicine; getting better on its own above health 70 |
| Death after 3 days of untreated sickness | **Have (your decision)** | You asked for this on purpose in 1.3.0. Since 1.11.0 it is a setting ("Pets can die") that starts on, as you chose |
| Streak with a grace day | **Have** (1.11.0) | One missed day is forgiven; the next grace day comes after five days in a row |
| Food types with different benefits | **Have** | 32 foods, each with its own effects (vegetables give health, treats give happiness...), tags, favourites and dislikes |

### Away time (section 13)
| Feature | Status | What exists today |
| --- | --- | --- |
| Needs simulated while away, safely | **Have** | Half speed, needs never drop below 10, capped at 72 hours |
| "What your pet did while you were away" | **Have** (1.11.0) | A small simulation changes the save first; the list tells only that, and stays in the journal |

## 3. Risks and decisions

1. **Pet death.** You chose death after 3 days of neglect, with warnings and a grave. The brief says death
   should be optional ("Hardcore Mode") and not the default. I won't change this unless you decide to.
   The options are: keep it as it is, make it a setting that is on, or make it a setting that is off.
2. **Uncommitted 1.4.0 work.** The furniture uses, shower curtain, sink drip, mud fix, garden bed and game
   guide are not committed yet. I recommend committing them before Phase 1, so each phase is its own
   commit and easy to undo.
3. **Save changes.** Phase 1 adds one small field per pet (habits such as its favourite spot). It will be
   a version 9 to 10 migration that fills in safe defaults, with a test that loads an old save.
4. **"Following the player".** There is no player character, so I'd show it as the pet coming over to
   where you tap and touch things, and running to greet you. Real following can't be done without a
   player character.
5. **Art.** Phase 1 uses only the 16 animations and furniture that already exist. Weather (Phase 3), new
   room activities (Phase 5) and appearance variations (Phase 6) will need new art. Where that art is
   missing I'll use named placeholders and list them, as the brief asks.
6. **Overlap with existing features.** Bond must not repeat the care streak. Quests must not repeat
   daily tasks or achievements. Phases 2 and 4 will build on those systems, not run alongside them.

## 4. Proposed Phase 1: living pet behavior (smallest safe plan)

The goal is that each personality shows at least 3 behaviors you can recognise, plus its own greeting,
without blocking your care.

**Everything stays data-driven** (`personalities.json`):
- Each personality gets a `greeting`, a list of signature behaviors, and the new behaviors' weights.
- Shared behavior cooldowns go in one table, so the same behavior can't come back within a set time.

**New behaviors** (existing animations only):

| Behavior | Who does it most | What you see |
| --- | --- | --- |
| `bringToy` | Playful, Energetic | Pushes a toy (ball, yarn, duck) over to the middle of your view, sits and waits. Tap it within a few seconds and you play together |
| `favoriteSpot` | Lazy, Shy, Independent | Learns a favourite resting place from where it naps most, and goes back there to doze, groom or sit |
| `comeOver` | Affectionate | After you tap something (tidy up, wipe a print, use furniture), trots over to watch you and stays close for a moment |
| `peekOut` | Shy | After hiding, peeks out with a "look" and creeps out slowly; it is slower to warm up to a new pet |
| `hideToy` | Mischievous | Rolls a toy somewhere else in the room, then acts innocent. It never blocks doors, the food bowl or the bed |
| `soloPlay` | Independent | Plays with a toy by itself for a while without asking you |
| `sprint` | Energetic | Runs laps of the room with happy hops (when its energy is above 60) |
| `inspectNew` | Curious | A stronger version of the existing "inspect new furniture": sniffs anything you moved or placed in the room |

That gives every personality at least 3 signature behaviors. For example: Playful has play, bringToy and
chase; Lazy has nap, flop and favoriteSpot; Shy has hide, peekOut and favoriteSpot.

**Per-personality greeting** when you return:
- Affectionate runs over with hearts.
- Shy peeks out, then waves.
- Independent glances over and carries on.
- Lazy yawns and stretches.
- Energetic does a zoomie loop.
- Playful bounces with a pounce.
- Curious sniffs you.
- Mischievous waves with a "note" emote.

**Rules kept from today:**
- Your commands always come first.
- Tired, sick, sleeping or hungry pets don't start the active behaviors.
- Nothing ever blocks doors, the bowl or the bed.

**Save:** pet `habits` ({ spot counts }) arrive in a version 10 migration with defaults.

**Tests:**
- Each personality's weights choose its signature behaviors more often, and tired or sick pets never
  choose active ones.
- Cooldowns stop a behavior from coming back too soon.
- The favourite spot is learned and saved.
- An old version 9 save loads and gains the new field.
- In the game: every personality checked in the browser, multiple pets, and phone layout.

**Docs:** an ADR in DEVELOPMENT.md, TODO.md, and the game guide's personality section.

**Status:** Phase 1 is done (version 1.5.0, ADR-46 in DEVELOPMENT.md). Phase 2, Bond, is done (version 1.6.0,
ADR-47). Phase 3, the daily routine, weather and seasons, is done (version 1.7.0, ADR-48). Phase 4, quests, is done
(version 1.8.0, ADR-49). Phase 5, room activities, is done (version 1.9.0, ADR-50). Phase 6, evolution and
collectibles, is done (version 1.10.0, ADR-51). Phase 7, contests, festivals and mini-games, is done (version
1.11.0, ADR-52). That was the last phase of the brief.

Phases 2-7 follow the brief's order, each with its own audit check, tests and commit, and each waits for
your go-ahead.
