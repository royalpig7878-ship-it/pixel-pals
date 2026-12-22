import { view } from '../config/view.js';

/**
 * Plain pixel backdrops for the machine games (ADR-50), drawn from rectangles so they fit any screen:
 * bathroom tiles, a dance stage, the inside of an arcade cabinet.
 */
export function tiles(scene, { base = 0xbfe3ee, line = 0xa4cfdd, size = 16, floor = 0x8fc0cf, floorY = null } = {}) {
  const g = scene.add.graphics().setDepth(0);
  g.fillStyle(base).fillRect(0, 0, view.w, view.h);
  g.fillStyle(line);
  for (let x = 0; x < view.w; x += size) g.fillRect(x, 0, 1, view.h);
  for (let y = 0; y < view.h; y += size) g.fillRect(0, y, view.w, 1);
  if (floorY !== null) {
    g.fillStyle(floor).fillRect(0, floorY, view.w, view.h - floorY);
    g.fillStyle(line).fillRect(0, floorY, view.w, 2);
  }
  return g;
}

/** A stage: dark curtains, a wooden floor and a spotlight where the pet dances. */
export function stage(scene, { floorY, spotX }) {
  const g = scene.add.graphics().setDepth(0);
  g.fillStyle(0x2a1f3d).fillRect(0, 0, view.w, view.h);
  // curtains
  for (let x = 0; x < view.w; x += 12) {
    g.fillStyle(x % 24 ? 0x7a2a45 : 0x8c3352).fillRect(x, 0, 12, floorY);
  }
  g.fillStyle(0x5c1f35).fillRect(0, 0, view.w, 10);
  // the floor boards
  g.fillStyle(0x9a6440).fillRect(0, floorY, view.w, view.h - floorY);
  g.fillStyle(0x7d4e33);
  for (let y = floorY + 8; y < view.h; y += 9) g.fillRect(0, y, view.w, 1);
  // the spotlight
  g.fillStyle(0xfff1dc, 0.16).fillTriangle(spotX - 18, 0, spotX + 18, 0, spotX + 60, floorY + 14);
  g.fillTriangle(spotX - 18, 0, spotX - 60, floorY + 14, spotX + 60, floorY + 14);
  g.fillStyle(0xfff1dc, 0.22).fillEllipse(spotX, floorY + 10, 120, 18);
  return g;
}

/** Inside an arcade cabinet: a dark glass box with a glow along the top. */
export function cabinet(scene, { glow = 0x8fd3ff } = {}) {
  const g = scene.add.graphics().setDepth(0);
  g.fillStyle(0x1f2340).fillRect(0, 0, view.w, view.h);
  for (let y = 0; y < view.h; y += 4) g.fillStyle(y % 8 ? 0x232848 : 0x1f2340).fillRect(0, y, view.w, 2);
  g.fillStyle(glow, 0.35).fillRect(0, 0, view.w, 3);
  g.fillStyle(glow, 0.15).fillRect(0, 3, view.w, 6);
  return g;
}
