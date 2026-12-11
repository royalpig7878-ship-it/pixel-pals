// Dev helper: writes an enlarged contact sheet of the generated art for visual review.
// Usage: node tools/preview-assets.mjs <out.png> [scale]
import fs from 'node:fs';
import { PixelCanvas } from './lib/canvas.mjs';
import { buildPetSheet } from './art/pet.mjs';
import * as F from './art/furniture.mjs';
import * as R from './art/room.mjs';
import * as U from './art/ui.mjs';

const out = process.argv[2] ?? 'preview.png';
const scale = Number(process.argv[3] ?? 3);
const items = [
  buildPetSheet(), F.buildBed(), F.buildWindowSheet(), F.buildBookshelf(), F.buildWardrobe(),
  F.buildNightstandSheet(), F.buildPlant(), F.buildRug(), F.buildPicture(), F.buildBallSheet(),
  R.buildWallpaperRose(), R.buildWainscot(), R.buildFloorOak(), U.buildIcons(), U.buildEmotes(), U.buildFx(),
  U.buildPanels(), U.buildButtons(), U.buildPointer(), U.buildLogo(),
];
const W = 520;
let x = 0, y = 0, rowH = 0;
const placed = [];
for (const it of items) {
  if (x + it.width > W) { x = 0; y += rowH + 4; rowH = 0; }
  placed.push([it, x, y]);
  x += it.width + 4;
  rowH = Math.max(rowH, it.height);
}
const sheetC = new PixelCanvas(W, y + rowH);
sheetC.rect(0, 0, W, y + rowH, '#7a6a80');
for (const [it, px, py] of placed) sheetC.blit(it, px, py);
fs.writeFileSync(out, sheetC.scaled(scale).toPNG());
console.log('wrote', out);
