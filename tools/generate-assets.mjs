#!/usr/bin/env node
// Generates every PLACEHOLDER pixel-art asset into public/assets/.
// Run with: npm run assets
//
// These files are real PNG sprite sheets / tiles / bitmap fonts, so final hand-drawn art
// can replace them one-for-one as long as the frame sizes and layouts documented in
// public/assets/ASSETS.md are kept (or the matching entries in src/data/ are updated).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildFont } from './art/font.mjs';
import { SPECIES, buildCreatureSheet, buildFavicon, ANIMATIONS, FRAME } from './art/creatures.mjs';
import { EGG_DESIGNS, buildEggSheet, buildNest, buildCushion, buildRevealRays } from './art/eggs.mjs';
import {
  buildBed, buildWindowSheet, buildBookshelf, buildWardrobe, buildNightstandSheet,
  buildPlant, buildRug, buildPicture, buildBallSheet,
} from './art/furniture.mjs';
import {
  buildDoorSheet, buildBathtubSheet, buildSinkMirror, buildTowelRack, buildBathShelf, buildBathMat, buildDuckSheet,
  buildSconceSheet, buildFridgeSheet, buildCounterStove, buildWallCabinet, buildBowlSheet, buildTableChairs,
  buildPendantSheet, buildKitchenMat, buildSofa, buildTvSheet, buildFloorLampSheet, buildYarnSheet, buildScratchPost,
  buildRugRect, buildPictureCat,
} from './art/home.mjs';
import {
  buildWallpaperMint, buildWainscotTiles, buildFloorChecker, buildWallpaperLemon, buildFloorTerracotta,
  buildWallpaperSage, buildWainscotWalnut, buildFloorWalnut, buildGlowCool,
  buildWallpaperRose, buildWainscot, buildBaseboard, buildMolding, buildFloorOak,
  buildRoomShading, buildLightBeam, buildGlow, buildShadow, buildMenuBackground, buildCloud, buildMote,
} from './art/room.mjs';
import {
  buildIcons, buildEmotes, buildFx, buildPanels, buildButtons, buildPointer, buildLogo, buildHeartSmall,
  ICON_ORDER, EMOTE_ORDER, FX_ORDER,
} from './art/ui.mjs';
import { INK } from './art/palette.mjs';
import { buildFoodIcons, FOOD_ICON_ORDER, buildDirtOverlay, buildFeatherWand, buildToyBasket } from './art/food.mjs';
import {
  buildArcadeSheet, buildToyChestSheet, buildBeanbag, buildToyBlocks, buildTrophyShelfSheet, buildRainbowRug,
  buildWallpaperStars, buildFloorFoam, buildMeadow, buildGroundTile, buildClothTile, buildCardSheet, buildGameProps,
} from './art/playroom.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'assets');

const written = [];
function save(rel, canvas) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, canvas.toPNG());
  written.push(`${rel} (${canvas.width}x${canvas.height})`);
}
function saveText(rel, text) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  written.push(rel);
}

// Fonts: one white atlas (tintable in WebGL) and one ink-coloured atlas for shadows.
const font = buildFont(['#ffffff', INK], { face: 'pixel' });
save('fonts/pixel.png', font.canvases[0]);
save('fonts/pixel_ink.png', font.canvases[1]);
saveText('fonts/pixel.xml', font.xml);

// Creatures: a baby sheet per species, then one per later growth stage, and one per evolution
// form for adults and elders (Phase 5). Sizes/looks come from src/data/evolution.json.
const EVOLUTION = JSON.parse(fs.readFileSync(new URL('../src/data/evolution.json', import.meta.url), 'utf8'));
const CREATURES = JSON.parse(fs.readFileSync(new URL('../src/data/creatures.json', import.meta.url), 'utf8'));
for (const id of Object.keys(SPECIES)) {
  save(`pets/${id}_baby.png`, buildCreatureSheet(id));
  for (const [stage, def] of Object.entries(EVOLUTION.stages)) {
    if (stage === 'baby') continue;
    if (def.evolves || stage === 'elder') {
      for (const form of CREATURES[id].evolution.forms) save(`pets/${id}_${stage}_${form}.png`, buildCreatureSheet(id, def, EVOLUTION.forms[form]));
    } else {
      save(`pets/${id}_${stage}.png`, buildCreatureSheet(id, def));
    }
  }
}
save('ui/favicon.png', buildFavicon());

// Eggs and hatching props
for (const id of Object.keys(EGG_DESIGNS)) save(`eggs/egg_${id}.png`, buildEggSheet(id));
save('eggs/nest.png', buildNest());
save('eggs/cushion.png', buildCushion());
save('eggs/reveal_rays.png', buildRevealRays());

// Furniture
save('furniture/bed_cozy.png', buildBed());
save('furniture/window_curtained.png', buildWindowSheet());
save('furniture/bookshelf_oak.png', buildBookshelf());
save('furniture/wardrobe_oak.png', buildWardrobe());
save('furniture/nightstand_lamp.png', buildNightstandSheet());
save('furniture/plant_monstera.png', buildPlant());
save('furniture/rug_oval_rose.png', buildRug());
save('furniture/picture_landscape.png', buildPicture());
save('furniture/toy_ball.png', buildBallSheet());
// Phase 3: doors, bathroom, kitchen, living room
save('furniture/door_wood.png', buildDoorSheet('wood'));
save('furniture/door_white.png', buildDoorSheet('white'));
save('furniture/bathtub.png', buildBathtubSheet());
save('furniture/sink_mirror.png', buildSinkMirror());
save('furniture/towel_rack.png', buildTowelRack());
save('furniture/bath_shelf.png', buildBathShelf());
save('furniture/bath_mat.png', buildBathMat());
save('furniture/toy_duck.png', buildDuckSheet());
save('furniture/wall_sconce.png', buildSconceSheet());
save('furniture/fridge.png', buildFridgeSheet());
save('furniture/counter_stove.png', buildCounterStove());
save('furniture/wall_cabinet.png', buildWallCabinet());
save('furniture/food_bowl.png', buildBowlSheet());
save('furniture/table_chairs.png', buildTableChairs());
save('furniture/pendant_lamp.png', buildPendantSheet());
save('furniture/kitchen_mat.png', buildKitchenMat());
save('furniture/sofa.png', buildSofa());
save('furniture/tv_stand.png', buildTvSheet());
save('furniture/floor_lamp.png', buildFloorLampSheet());
save('furniture/toy_yarn.png', buildYarnSheet());
save('furniture/scratch_post.png', buildScratchPost());
save('furniture/rug_rect_sage.png', buildRugRect());
save('furniture/picture_portrait.png', buildPictureCat());

// Room surfaces & lighting
save('rooms/wallpaper_rose_stripes.png', buildWallpaperRose());
save('rooms/wainscot_cream.png', buildWainscot());
save('rooms/trim_baseboard.png', buildBaseboard());
save('rooms/trim_molding.png', buildMolding());
save('rooms/floor_oak.png', buildFloorOak());
save('rooms/shading_default.png', buildRoomShading({ wallBottom: 158 }));
save('rooms/light_beam.png', buildLightBeam());
save('rooms/wallpaper_mint.png', buildWallpaperMint());
save('rooms/wainscot_tiles.png', buildWainscotTiles());
save('rooms/floor_checker_mint.png', buildFloorChecker());
save('rooms/wallpaper_lemon.png', buildWallpaperLemon());
save('rooms/floor_terracotta.png', buildFloorTerracotta());
save('rooms/wallpaper_sage.png', buildWallpaperSage());
save('rooms/wainscot_walnut.png', buildWainscotWalnut());
save('rooms/floor_walnut.png', buildFloorWalnut());
save('rooms/glow_cool.png', buildGlowCool(96));
save('rooms/glow_warm.png', buildGlow(128));
save('rooms/shadow_small.png', buildShadow());

// Backgrounds
save('backgrounds/menu_dusk.png', buildMenuBackground());
save('backgrounds/cloud.png', buildCloud());
save('backgrounds/mote.png', buildMote());

// UI
save('ui/icons.png', buildIcons());
save('ui/emotes.png', buildEmotes());
save('ui/fx.png', buildFx());
save('ui/panels.png', buildPanels());
save('ui/buttons.png', buildButtons());
save('ui/pointer.png', buildPointer());
save('ui/logo.png', buildLogo());
save('ui/heart_small.png', buildHeartSmall());

// Phase 4: food & care items, pet overlays, play-together props
save('ui/food.png', buildFoodIcons());
save('pets/overlay_dirt.png', buildDirtOverlay());
save('pets/overlay_dirt_40.png', buildDirtOverlay(40));
save('ui/feather_wand.png', buildFeatherWand());
save('furniture/toy_basket.png', buildToyBasket());

// Phase 6: playroom, mini-games
save('furniture/arcade_cabinet.png', buildArcadeSheet());
save('furniture/toy_chest.png', buildToyChestSheet());
save('furniture/beanbag.png', buildBeanbag());
save('furniture/toy_blocks.png', buildToyBlocks());
save('furniture/trophy_shelf.png', buildTrophyShelfSheet());
save('furniture/rug_rainbow.png', buildRainbowRug());
save('rooms/wallpaper_stars.png', buildWallpaperStars());
save('rooms/floor_foam.png', buildFloorFoam());
save('backgrounds/minigame_meadow.png', buildMeadow());
save('backgrounds/minigame_ground.png', buildGroundTile());
save('backgrounds/minigame_cloth.png', buildClothTile());
save('ui/cards.png', buildCardSheet());
save('ui/game_props.png', buildGameProps());

// Frame-index reference, written next to the art so artists know the layout to keep.
const petRows = Object.entries(ANIMATIONS).map(([name, frames], row) => `| ${row} | ${name} | ${frames.length} |`).join('\n');
saveText('ASSETS.md', `# Generated placeholder assets

Everything in this folder is **placeholder art** produced by \`npm run assets\`
(\`tools/generate-assets.mjs\`). Replace files one-for-one with final art, keeping the
same frame sizes and frame order (or update the matching entry in \`src/data/\`).

## pets/<creature>_baby.png - ${FRAME}x${FRAME} frames, 8 columns, faces RIGHT
One sheet per species: ${Object.keys(SPECIES).join(', ')}. All share this row layout
(animation set "standard_32" in src/data/animation-sets.json):

| Row | Animation | Frames |
| --- | --- | --- |
${petRows}

## eggs/egg_<type>.png - 32x32 frames, 8 columns
Row 0: wobble (upright, lean left, upright, lean right).
Row 1: crack 1, crack 2, crack 3, bottom shell half, top shell half.
Types: ${Object.keys(EGG_DESIGNS).join(', ')}

## eggs/reveal_rays.png - 160x160 frames
0-1: alternating sunburst used behind the creature reveal

## ui/icons.png - 10x10 frames
${ICON_ORDER.map((k, i) => `${i}: ${k}`).join(', ')}

## ui/emotes.png - 16x16 frames
${EMOTE_ORDER.map((k, i) => `${i}: ${k}`).join(', ')}

## ui/food.png - 16x16 frames (food.json / items.json "icon")
${FOOD_ICON_ORDER.map((k, i) => `${i}: ${k}`).join(', ')}

## pets/<creature>_<stage>[_<form>].png (Phase 5)
child (32x32), teen (40x40), adult_<form> and elder_<form> (40x40) for forms
${Object.keys(EVOLUTION.forms).join(', ')}. Same row layout as the baby sheet.

## pets/overlay_dirt.png (32x32) and overlay_dirt_40.png (40x40), same anchor as creature sheets
0: grubby, 1: filthy

## ui/fx.png - 8x8 frames
${FX_ORDER.map((k, i) => `${i}: ${k}`).join(', ')}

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
`);

console.log(`Generated ${written.length} files into public/assets:`);
for (const w of written) console.log('  ' + w);
