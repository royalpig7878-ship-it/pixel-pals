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
| 2 | walk | 6 |
| 3 | happy | 6 |
| 4 | sleep | 3 |
| 5 | look | 4 |
| 6 | sad | 3 |
| 7 | eat | 4 |
| 8 | sit | 4 |
| 9 | groom | 4 |
| 10 | stretch | 6 |
| 11 | pounce | 5 |
| 12 | wave | 3 |
| 13 | dance | 6 |
| 14 | shake | 3 |
| 15 | sneeze | 4 |
| 16 | sleep_curl | 3 |
| 17 | sleep_sprawl | 3 |
| 18 | swim | 4 |

## eggs/egg_<type>.png - 32x32 frames, 8 columns
Row 0: wobble (upright, lean left, upright, lean right).
Row 1: crack 1, crack 2, crack 3, bottom shell half, top shell half.
Types: meadow, forest, ember, cosmic, mystery

## eggs/reveal_rays.png - 160x160 frames
0-1: alternating sunburst used behind the creature reveal

## ui/icons.png - 10x10 frames
0: hunger, 1: happiness, 2: energy, 3: hygiene, 4: health, 5: affection, 6: menu, 7: coin, 8: star, 9: home, 10: paw, 11: book, 12: bag, 13: shop, 14: trophy, 15: scroll, 16: brush, 17: box, 18: egg, 19: cake, 20: camera, 21: gear, 22: game, 23: leaf, 24: sick, 25: grow, 26: bath, 27: hat, 28: gem

## ui/emotes.png - 16x16 frames
0: heart, 1: sleep, 2: exclaim, 3: question, 4: note, 5: dots, 6: sparkle, 7: sad, 8: thought, 9: sick, 10: yuck

## ui/food.png - 16x16 frames (food.json / items.json "icon")
0: kibble, 1: meat_patty, 2: fish_bites, 3: mushroom_stew, 4: roast_veggies, 5: carrot, 6: clover_salad, 7: spicy_pepper, 8: apple, 9: banana, 10: crunchy_biscuit, 11: warm_milk, 12: mud_pie, 13: berry_tart, 14: jelly_cube, 15: star_candy, 16: sweet_syrup, 17: moon_cheese, 18: golden_honey, 19: rainbow_fruit, 20: medicine, 21: vitamins, 22: squeaky_mouse, 23: bubble_wand, 24: strawberry, 25: tomato, 26: pumpkin, 27: moon_berry, 28: fruit_salad, 29: veggie_soup, 30: berry_pancakes, 31: fish_curry, 32: pumpkin_pie, 33: garden_pizza, 34: honey_toast, 35: rainbow_cake, 36: carrot_seeds, 37: strawberry_seeds, 38: tomato_seeds, 39: pumpkin_seeds, 40: moonflower_seeds, 41: smooth_pebble, 42: blue_feather, 43: acorn, 44: snail_shell, 45: old_button, 46: glass_marble, 47: lucky_clover, 48: ladybug_charm, 49: sea_glass, 50: ancient_coin, 51: amber_bug, 52: tiny_key, 53: dino_tooth, 54: fossil_shell, 55: star_shard, 56: golden_acorn, 57: party_hat, 58: straw_hat, 59: beanie, 60: wizard_hat, 61: crown, 62: hair_ribbon, 63: flower_crown, 64: round_glasses, 65: sunglasses, 66: star_shades, 67: cozy_scarf, 68: bell_collar, 69: bow_tie, 70: flower_lei, 71: treasure_map, 72: plant_food, 73: crystal_ball, 74: friend_charm, 75: plush_kit, 76: plush_pup, 77: plush_bun, 78: plush_fox, 79: plush_drake, 80: plush_slime, 81: plush_zibbit, 82: plush_gloom, 83: lavender_soap, 84: berry_bubbles, 85: mint_scrub, 86: toy_boat, 87: toy_whale, 88: bird_seed, 89: star_cookies, 90: banana_bread, 91: carrot_cake, 92: birthday_cake, 93: clover_wrap, 94: blossom_buns, 95: ice_lolly, 96: apple_crumble, 97: winter_feast, 98: marshmallow, 99: painting, 100: wooden_top, 101: faded_duck, 102: tin_robot, 103: fern_fossil, 104: trilobite, 105: amethyst, 106: rose_quartz, 107: moon_crystal, 108: silver_coin, 109: sunflower_seeds, 110: glimmer_seeds, 111: sunflower_hearts, 112: glimmer_pod, 113: mystery_egg, 114: winner_medal, 115: top_hat, 116: bunny_ears, 117: swim_goggles, 118: pumpkin_hat, 119: bat_wings, 120: snow_hat, 121: antlers, 122: party_ribbon, 123: game_fishing, 124: game_whack, 125: game_racing, 126: game_agility, 127: game_tricks

## pets/<creature>_<stage>[_<form>].png (Phase 5)
child (32x32), teen (40x40), adult_<form> and elder_<form> (40x40) for forms
sunny, swift, cozy, wild, mystic, crystal, golden, shadow, rainbow, ancient. Same row layout as the baby sheet.

## ui/app_icon_192.png, app_icon_512.png (Phase 8)
Home screen icons (keep the edges free, phones crop them round)

## ui/fx.png - 8x8 frames
0: heart, 1: sparkle, 2: star, 3: dust, 4: zed, 5: note, 6: shell, 7: bubble, 8: drop, 9: steam, 10: crumb, 11: stink, 12: fly, 13: leaf, 14: petal, 15: rain, 16: snow, 17: leaf_autumn, 18: ember, 19: paint, 20: paint_blue, 21: puff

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
0: berry, 1: golden berry, 2: pebble, 3: star, 4: toy block, 5: ball, 6: golden ball, 7: beach ball, 8: chest, 9: coins

## ui/treasure_tiles.png - 44x36 frames (Treasure Hunt)
0: sand, 1: dug, 2: dug up a chest

## ui/decor_icons.png - 40x32 frames, 10 columns (Phase 7)
Thumbnails made from the furniture and surface art (do not draw these by hand; run
`npm run assets` after adding a piece). Order:
0: bed_cozy, 1: window_curtained, 2: bookshelf_oak, 3: wardrobe_oak, 4: nightstand_lamp, 5: plant_monstera, 6: rug_oval_rose, 7: picture_landscape, 8: toy_ball, 9: bathtub_claw, 10: sink_mirror, 11: towel_rack, 12: bath_shelf, 13: bath_mat, 14: toy_duck, 15: wall_sconce, 16: fridge_mint, 17: counter_stove, 18: wall_cabinet, 19: food_bowl, 20: table_chairs, 21: pendant_lamp, 22: kitchen_mat, 23: sofa_peach, 24: tv_retro, 25: floor_lamp, 26: toy_yarn, 27: scratch_post, 28: rug_rect_sage, 29: picture_portrait, 30: toy_basket, 31: arcade_cabinet, 32: toy_chest, 33: beanbag, 34: toy_blocks, 35: trophy_shelf, 36: rug_rainbow, 37: bed_canopy, 38: pet_cushion, 39: armchair_sea, 40: stool_mushroom, 41: teepee, 42: fish_tank, 43: telescope, 44: rocket_ride, 45: toy_piano, 46: gumball_machine, 47: plant_cactus, 48: plant_flowers, 49: lamp_moon, 50: lamp_glowshroom, 51: lights_fairy, 52: clock_cuckoo, 53: poster_space, 54: bunting_party, 55: plant_hanging, 56: window_porthole, 57: rug_wave, 58: rug_leaf, 59: rug_heart, 60: rug_galaxy, 61: tree_apple, 62: garden_bed, 63: flower_patch, 64: garden_pond, 65: garden_hammock, 66: garden_lantern, 67: stepping_stones, 68: shower_stall, 69: mop_bucket, 70: trick_stage, 71: blanket_fort, 72: baby_mobile, 73: nightlight, 74: plush_shelf, 75: hair_dryer, 76: record_player, 77: fireplace, 78: board_game, 79: puzzle_box, 80: easel, 81: agility_course, 82: claw_machine, 83: arcade_stack, 84: bird_feeder, 85: nature_frame, 86: rocking_horse, 87: fossil_display, 88: crystal_lamp, 89: treasure_chest, 90: cup_shelf, 91: flower_arch, 92: beach_parasol, 93: ghost_lamp, 94: festive_tree, 95: balloon_bunch, 96: wallpaper_rose_stripes, 97: wallpaper_mint, 98: wallpaper_sage, 99: wallpaper_lemon, 100: wallpaper_stars, 101: wallpaper_ocean, 102: wallpaper_forest, 103: wallpaper_candy, 104: wallpaper_space, 105: wainscot_cream, 106: wainscot_tiles, 107: wainscot_walnut, 108: panel_ocean, 109: panel_forest, 110: panel_candy, 111: panel_space, 112: fence_picket, 113: fence_hedge, 114: fence_slats, 115: floor_oak, 116: floor_checker_mint, 117: floor_walnut, 118: floor_terracotta, 119: floor_foam, 120: floor_sand, 121: floor_moss, 122: floor_wafer, 123: floor_moon, 124: floor_lawn, 125: floor_meadow, 126: floor_paving

## Competitions and festivals (1.11.0)
- garden/fish.png - 24x16, facing right: 0: minnow, 1: goldfish, 2: perch, 3: sunfish, 4: catfish, 5: koi, 6: rain_eel, 7: frost_carp, 8: blossom_carp, 9: moonfish, 10: lantern_fish, 11: pond_king, 12: old_boot
- garden/bug_hole.png - 34x16: 0 the hole, 1 its rim in front
- ui/event_props.png - 16x16: 0: bobber, 1: hook, 2: boost, 3: cone, 4: mud, 5: flag, 6: mallet, 7: bug_green, 8: bug_red, 9: bug_gold, 10: bee_friend, 11: dizzy
- ui/contest_obstacles.png - 40x40: 0: hurdle, 1: hoop, 2: wall, 3: water, 4: tunnel
- ui/cups.png - 16x18: 0 empty, 1 bronze, 2 silver, 3 gold
- ui/festival_targets.png - 24x24: 0: flower_rose, 1: flower_gold, 2: flower_sky, 3: flower_white, 4: swim_ring, 5: beach_ball, 6: golden_duck, 7: picnic, 8: ghost, 9: bat, 10: kitten, 11: sled_red, 12: sled_present, 13: penguin, 14: balloon_rose, 15: balloon_sky, 16: balloon_gift, 17: balloon_cake, 18: pumpkin, 19: water_balloon, 20: snowball, 21: splash, 22: poof
- ui/festival_finds.png (16x16), furniture/festival_stall.png (56x60), festival_doors.png (40x18), festival_yard.png (44x36): 0: spring, 1: summer, 2: halloween, 3: winter, 4: birthday
- furniture/cup_shelf.png - 44x32: agility cup (0-3) x 4 + tricks cup (0-3)
- ghost_lamp.png 26x36, festive_tree.png 48x70: 0 on, 1 off

## Phase 7 multi-frame furniture
- fish_tank.png - 56x54: 0-3 swimming (animation)
- rocket_ride.png - 46x64: 0 parked, 1-2 flying
- toy_piano.png - 58x46: 0 quiet, 1-2 playing
- lamp_moon.png 30x46, lamp_glowshroom.png 34x40, lights_fairy.png 104x18: 0 on, 1 off
- window_porthole.png - 48x48: 0 day, 1 sunset, 2 night

## Garden and later bathroom / playroom pieces
- rooms/garden_sky_day|sunset|night.png - 480x158 backdrop behind the garden fence; garden_sky_overcast_*.png the same under grey weather
- rooms/snow_cover.png - 48x48 tile of lying snow (see-through gaps); furniture/season_wreath.png 24x24, season_pumpkins.png 36x22 (seasonal decorations)
- rooms/fence_*.png - 46 high fence tiles (see-through where the sky shows), rooms/floor_lawn|meadow|paving.png tiles
- gate_garden.png - 46x66: 0 closed, 1 open
- garden_pond.png - 98x34: 0-2 ripples (animation); garden_lantern.png - 22x54: 0 on, 1 off
- shower_stall.png - 56x92: 0 off, 1-2 running, 3 the curtain pulled shut (drawn over the pet)
- garden/crops.png - 24x30 frames, rows: carrot, strawberry, tomato, pumpkin, moonflower, sunflower, glimmerbell; columns: sprout, small, big, ripe
- garden/dig_spot.png - 18x14: 0 mound, 1 mound with a glint, 2 hole
- garden/butterfly.png - 10x8: three colours x two wing frames
- garden/grave.png - 18x22: a gravestone for a pet that died, anchored bottom-centre

## pets/accessories.png - 32x32 frames, anchor at (16, 16)
Columns: 0: party_hat, 1: straw_hat, 2: beanie, 3: wizard_hat, 4: crown, 5: hair_ribbon, 6: flower_crown, 7: round_glasses, 8: sunglasses, 9: star_shades, 10: cozy_scarf, 11: bell_collar, 12: bow_tie, 13: flower_lei, 14: friend_charm, 15: winner_medal, 16: top_hat, 17: bunny_ears, 18: swim_goggles, 19: pumpkin_hat, 20: bat_wings, 21: snow_hat, 22: antlers, 23: party_ribbon
Rows: 0 small pets, 1 large pets, 2-3 the same for one-eyed pets. The anchor is placed on the points in
src/data/pet-anchors.json, which is regenerated with the creature sheets.

## rooms/wallpaper_*.png, panel_*.png / wainscot_*.png, floor_*.png
Tiles: wallpapers and floors any size that repeats (480 wide and 112 high areas), panels 36 high.

## backgrounds/minigame_*.png (Phase 6)
minigame_meadow.png 480x270 (grass top at y 222);
*_tall.png (and menu_dusk_tall.png) are for phones held upright: 270x620, drawn from the bottom of the screen
(meadow: grass top 100 above the bottom edge, park: lawn 110 above it); the beach is drawn from the top.
 minigame_ground.png and minigame_cloth.png are tiles

## furniture/nightstand_lamp.png - 28x50 frames
0: lamp on, 1: lamp off

## furniture/toy_ball.png - 12x12 frames
0-3: roll cycle

## fonts/pixel.* - 5x7 bitmap font (BMFont XML), 8px cell, 10px line height
pixel.png is white (tint in WebGL), pixel_ink.png is the outline/shadow colour.
