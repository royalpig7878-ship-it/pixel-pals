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

/** Backdrops of the festival games (ADR-52). Returns the ground line (the pet's feet). */
export function festivalField(scene, kind) {
  const { w, h, tall } = view;
  const ground = tall ? h - 40 : h - 16;
  if (kind === 'meadow') {
    if (tall) scene.add.image(0, h, 'minigame_meadow_tall').setOrigin(0, 1).setDepth(0);
    else scene.add.image(0, 0, 'minigame_meadow').setOrigin(0).setDepth(0);
    // a wide flower bed to pick from
    const top = tall ? h * 0.3 : 88;
    const g = scene.add.graphics().setDepth(1);
    g.fillStyle(0x5fae6e).fillRoundedRect(8, top, w - 16, ground - top - (tall ? 60 : 32), 10);
    g.fillStyle(0x6fbf7c).fillRoundedRect(12, top + 4, w - 24, ground - top - (tall ? 68 : 40), 8);
    return ground;
  }
  const g = scene.add.graphics().setDepth(0);
  const bands = (list, to) => list.forEach((c, i) => g.fillStyle(c).fillRect(0, Math.round((to * i) / list.length), w, Math.ceil(to / list.length) + 1));
  if (kind === 'beach') {
    const sea = Math.round(h * 0.46), sand = Math.round(h * 0.7);
    bands([0x8fd3ff, 0xa9defc, 0xc9ecff], sea);
    g.fillStyle(0xffe08a).fillCircle(w - 44, tall ? 90 : 56, 15);
    g.fillStyle(0x4fa3dc).fillRect(0, sea, w, sand - sea);
    g.fillStyle(0x7cc4ec);
    for (let y = sea + 8; y < sand; y += 12) for (let x = (y % 24) * 2; x < w; x += 58) g.fillRect(x, y, 22, 2);
    g.fillStyle(0xfffaf2).fillRect(0, sand - 3, w, 4);
    g.fillStyle(0xf3dca8).fillRect(0, sand, w, h - sand);
    g.fillStyle(0xe3c68a);
    for (let x = 6; x < w; x += 31) g.fillRect(x, sand + 12 + ((x * 7) % Math.max(20, h - sand - 18)), 5, 2);
  } else if (kind === 'night') {
    const edge = Math.round(h * 0.42);
    bands([0x1c1838, 0x271f4a, 0x33275c, 0x40306c], edge);
    g.fillStyle(0xfff1c4).fillCircle(tall ? 210 : 402, tall ? 100 : 62, 16);
    g.fillStyle(0xeedd9e).fillCircle(tall ? 205 : 397, tall ? 96 : 58, 3).fillCircle(tall ? 214 : 407, tall ? 106 : 68, 4);
    g.fillStyle(0xfff1dc);
    for (let i = 0; i < 26; i++) g.fillRect((i * 97) % w, 34 + ((i * 37) % Math.max(20, edge - 58)), 1 + (i % 2), 1 + (i % 2));
    // bare trees and the hill
    g.fillStyle(0x17132e);
    for (const x of [26, w - 70]) g.fillRect(x, edge - 54, 5, 60).fillRect(x - 12, edge - 40, 14, 3).fillRect(x + 4, edge - 48, 16, 3).fillRect(x + 18, edge - 58, 3, 12).fillRect(x - 13, edge - 50, 3, 12);
    g.fillStyle(0x2c3f3c).fillRect(0, edge, w, h - edge);
    g.fillStyle(0x34504a);
    for (let y = edge + 6; y < h; y += 14) for (let x = (y * 5) % 38; x < w; x += 38) g.fillRect(x, y, 8, 2);
  } else if (kind === 'snow') {
    const edge = Math.round(h * 0.3);
    bands([0x9fc4e6, 0xb8d6f0, 0xd3e7f7], edge);
    g.fillStyle(0xe9f3fb);
    for (let x = -20; x < w + 40; x += 74) g.fillEllipse(x, edge + 6, 130, 58);
    // firs on the hill
    for (let x = 16; x < w; x += 46) {
      const y = edge - 4 + ((x * 3) % 9);
      g.fillStyle(0x3f7d58).fillTriangle(x, y - 26, x - 9, y - 8, x + 9, y - 8).fillTriangle(x, y - 18, x - 11, y + 2, x + 11, y + 2);
      g.fillStyle(0xffffff).fillTriangle(x, y - 26, x - 4, y - 18, x + 4, y - 18);
    }
    g.fillStyle(0xf4f9fd).fillRect(0, edge + 8, w, h);
    g.fillStyle(0xdbe9f4);
    for (let y = edge + 26; y < h; y += 17) for (let x = (y * 7) % 52; x < w; x += 52) g.fillRect(x, y, 12, 2);
  } else {
    // party: a striped wall, bunting and a wooden floor
    const edge = Math.round(h * 0.84);
    for (let x = 0; x < w; x += 24) g.fillStyle((x / 24) % 2 ? 0xffe1ea : 0xffeef3).fillRect(x, 0, 24, edge);
    const y0 = tall ? 44 : 30;
    g.fillStyle(0xfffaf2).fillRect(0, y0, w, 2);
    [...Array(Math.ceil(w / 22)).keys()].forEach((i) => g.fillStyle([0xff8fa3, 0x8fd3ff, 0xffd23f, 0x9ee6a8][i % 4]).fillTriangle(i * 22 + 2, y0 + 2, i * 22 + 18, y0 + 2, i * 22 + 10, y0 + 16));
    g.fillStyle(0xc98f5e).fillRect(0, edge, w, h - edge);
    g.fillStyle(0xa87350).fillRect(0, edge, w, 3);
    for (let x = 0; x < w; x += 40) g.fillRect(x, edge, 1, h - edge);
  }
  return ground;
}

/** The ring of a contest: grass, a fence and a cheering crowd of little heads. */
export function arena(scene, { ground }) {
  const { w, h } = view;
  const g = scene.add.graphics().setDepth(0);
  const fence = ground - 74;
  g.fillStyle(0x9cd7ff).fillRect(0, 0, w, fence);
  // the stand
  g.fillStyle(0x8a6fb0).fillRect(0, fence - 62, w, 62);
  const coats = [0xf0a860, 0xc9c3d6, 0x8a5a44, 0xf3e3c8, 0x7cc48b, 0xff8fa3, 0x8fd3ff];
  for (let row = 0; row < 3; row++) {
    for (let x = row % 2 ? 4 : 14; x < w; x += 20) {
      const y = fence - 46 + row * 17, c = coats[(x * 3 + row * 5) % coats.length];
      g.fillStyle(c).fillEllipse(x, y, 13, 12).fillTriangle(x - 6, y - 2, x - 5, y - 10, x - 1, y - 5).fillTriangle(x + 6, y - 2, x + 5, y - 10, x + 1, y - 5);
      g.fillStyle(0x3a2433).fillRect(x - 3, y - 1, 1, 2).fillRect(x + 2, y - 1, 1, 2);
    }
  }
  g.fillStyle(0x7cc48b).fillRect(0, fence, w, h - fence);
  g.fillStyle(0xfffaf2).fillRect(0, fence + 2, w, 3).fillRect(0, fence + 11, w, 3);
  for (let x = 8; x < w; x += 26) g.fillRect(x, fence - 3, 4, 20);
  return g;
}
