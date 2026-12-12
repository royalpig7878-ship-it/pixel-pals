# Generated placeholder assets

Everything in this folder is **placeholder art** produced by `npm run assets`
(`tools/generate-assets.mjs`). Replace files one-for-one with final art, keeping the
same frame sizes and frame order (or update the matching entry in `src/data/`).

## pets/<creature>_baby.png - 32x32 frames, 8 columns, faces RIGHT
One sheet per species: mochi_kit, puddle_pup, clover_bun, maple_fox, sprout_drake, jelly_slime, zibbit, gloomling. All share this row layout
(animation set "standard_32" in src/data/animation-sets.json):

| Row | Animation | Frames |
| --- | --- | --- |
| 0 | idle | 6 |
| 1 | blink | 3 |
| 2 | walk | 4 |
| 3 | happy | 6 |
| 4 | sleep | 2 |
| 5 | look | 4 |
| 6 | sad | 2 |
| 7 | eat | 4 |

## eggs/egg_<type>.png - 32x32 frames, 8 columns
Row 0: wobble (upright, lean left, upright, lean right).
Row 1: crack 1, crack 2, crack 3, bottom shell half, top shell half.
Types: meadow, forest, ember, cosmic

## eggs/reveal_rays.png - 160x160 frames
0-1: alternating sunburst used behind the creature reveal

## ui/icons.png - 10x10 frames
0: hunger, 1: happiness, 2: energy, 3: hygiene, 4: health, 5: affection, 6: menu, 7: coin, 8: star, 9: home, 10: paw, 11: book, 12: bag, 13: shop, 14: trophy, 15: scroll

## ui/emotes.png - 16x16 frames
0: heart, 1: sleep, 2: exclaim, 3: question, 4: note, 5: dots, 6: sparkle, 7: sad, 8: thought, 9: sick, 10: yuck

## ui/food.png - 16x16 frames (food.json / items.json "icon")
0: kibble, 1: meat_patty, 2: fish_bites, 3: mushroom_stew, 4: roast_veggies, 5: carrot, 6: clover_salad, 7: spicy_pepper, 8: apple, 9: banana, 10: crunchy_biscuit, 11: warm_milk, 12: mud_pie, 13: berry_tart, 14: jelly_cube, 15: star_candy, 16: sweet_syrup, 17: moon_cheese, 18: golden_honey, 19: rainbow_fruit, 20: medicine, 21: vitamins, 22: squeaky_mouse, 23: bubble_wand

## pets/<creature>_<stage>[_<form>].png (Phase 5)
child (32x32), teen (40x40), adult_<form> and elder_<form> (40x40) for forms
sunny, swift, cozy, wild, mystic. Same row layout as the baby sheet.

## pets/overlay_dirt.png (32x32) and overlay_dirt_40.png (40x40), same anchor as creature sheets
0: grubby, 1: filthy

## ui/fx.png - 8x8 frames
0: heart, 1: sparkle, 2: star, 3: dust, 4: zed, 5: note, 6: shell, 7: bubble, 8: drop, 9: steam, 10: crumb, 11: stink, 12: fly

## ui/panels.png - 16x16 nine-slice frames (4px corners)
0: light panel, 1: dark HUD panel, 2: inset trough

## ui/buttons.png - 16x16 nine-slice frames (4px corners)
0: normal, 1: hover, 2: pressed, 3: disabled

## furniture/window_curtained.png - 72x56 frames
0: day, 1: sunset, 2: night

## Multi-frame furniture (frame order = "frames" in src/data/furniture.json)
- door_wood.png, door_white.png - 38x60: 0 closed, 1 open
- bathtub.png - 84x44: 0 empty, 1 bubbles
- wall_sconce.png 16x22, pendant_lamp.png 26x46, floor_lamp.png 22x64, nightstand_lamp.png 28x50: 0 on, 1 off
- fridge.png - 36x68: 0 closed, 1 open
- food_bowl.png - 22x12: 0 empty, 1 full
- tv_stand.png - 54x56: 0 off, 1-2 on (alternating picture)
- toy_ball.png, toy_duck.png, toy_yarn.png - 12x12: 4-frame roll
- arcade_cabinet.png: 0-1 attract screen (animation), 2 playing (Phase 6)
- toy_chest.png: 0 closed, 1 open
- trophy_shelf.png: 0-4 = 0, 1, 3, 6, 10+ achievements ("trophyStates")

## ui/cards.png - 30x36 frames (Phase 6, Memory Match)
0: back, 1: face (a food icon is drawn on top), 2: matched face

## ui/game_props.png - 16x16 frames (Phase 6 mini-games)
0: berry, 1: golden berry, 2: pebble, 3: star, 4: toy block

## backgrounds/minigame_*.png (Phase 6)
minigame_meadow.png 480x270 (grass top at y 222); minigame_ground.png and minigame_cloth.png are tiles

## furniture/nightstand_lamp.png - 28x50 frames
0: lamp on, 1: lamp off

## furniture/toy_ball.png - 12x12 frames
0-3: roll cycle

## fonts/pixel.* - 5x7 bitmap font (BMFont XML), 8px cell, 10px line height
pixel.png is white (tint in WebGL), pixel_ink.png is the outline/shadow colour.
