// Mud on a grubby or filthy pet, made from the pet's own sprite sheet (ADR-44).
//
// One fixed overlay for every creature put its spots on the face of some of them. Here the spots are
// worked out per frame from the creature's picture: only on the paws and the bottom of the body (never
// next to an eye or a mouth), only on the body itself (not on its outline or in the air), and they move
// with every animation frame. `mudPixels` is pure and tested; `mudSheet` turns a loaded sheet into a texture
// with the same frames, made once per sheet and mud level.

const MUD = ['#7a5236', '#5d3a29'];

// Spots: [share across the body, rows up from its bottom edge]. Grubby is muddy paws; filthy is mud
// splashed a little higher too. Chibi faces reach far down, so nothing goes higher than this.
const PAWS = [[0.2, 1], [0.4, 1], [0.6, 1], [0.8, 1]];
const SPOTS = {
  1: PAWS,
  2: [...PAWS, [0.3, 3], [0.7, 3], [0.5, 4], [0.12, 3], [0.88, 3]],
};
const BLOB = [[-1, 0, 0], [0, 0, 0], [1, 0, 1], [-1, -1, 1], [0, -1, 0], [1, -1, 0]];

/** Highest a spot may sit: this many rows above the body's bottom edge. */
export const MUD_ROWS = 6;

const dark = (p) => p[0] + p[1] + p[2] < 150;

/**
 * Mud pixels for one frame: on the body only (not its outline), never next to a dark line drawn in
 * it (an eye, a mouth), and only in the bottom MUD_ROWS rows.
 * @param {(x:number, y:number) => number[]|null} pixelAt [r,g,b,a] of the frame, null outside
 * @returns {Array<[number, number, number]>} x, y and the mud shade (0 light, 1 dark)
 */
export function mudPixels(pixelAt, w, h, level) {
  const spots = SPOTS[Math.min(2, level)];
  if (!spots) return [];
  const opaque = (x, y) => (pixelAt(x, y)?.[3] ?? 0) > 0;
  let bottom = -1, left = w, right = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!opaque(x, y)) continue;
      bottom = Math.max(bottom, y);
      left = Math.min(left, x); right = Math.max(right, x);
    }
  }
  if (bottom < 0) return [];
  const inside = (x, y) => opaque(x - 1, y) && opaque(x + 1, y) && opaque(x, y - 1) && opaque(x, y + 1);
  const nearLine = (x, y) => {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const p = pixelAt(x + dx, y + dy);
        // (lines low down are toes and legs: mud may touch those)
        if (p?.[3] && dark(p) && inside(x + dx, y + dy) && y + dy < bottom - 2) return true;
      }
    }
    return false;
  };
  const ok = (x, y) => {
    const p = pixelAt(x, y);
    return !!p?.[3] && !dark(p) && y > bottom - MUD_ROWS && !nearLine(x, y);
  };
  const out = new Map();
  for (const [fx, up] of spots) {
    const cx = left + Math.round(fx * (right - left));
    const cy = bottom - up;
    for (const [dx, dy, shade] of BLOB) {
      const x = cx + dx, y = cy + dy;
      if (ok(x, y)) out.set(`${x},${y}`, [x, y, shade]);
    }
  }
  return [...out.values()];
}

/** A texture with mud for every frame of `sheetKey` (same frame names). Returns its key. */
export function mudSheet(textures, sheetKey, level) {
  const key = `mud${level}:${sheetKey}`;
  if (textures.exists(key)) return key;
  const src = textures.get(sheetKey);
  const img = src.getSourceImage();
  const read = document.createElement('canvas');
  read.width = img.width;
  read.height = img.height;
  const rctx = read.getContext('2d', { willReadFrequently: true });
  rctx.drawImage(img, 0, 0);
  const data = rctx.getImageData(0, 0, img.width, img.height).data;
  const tex = textures.createCanvas(key, img.width, img.height);
  const ctx = tex.getContext();
  const names = src.getFrameNames();
  for (const name of names) {
    const f = src.get(name);
    const pixelAt = (x, y) => {
      if (x < 0 || y < 0 || x >= f.cutWidth || y >= f.cutHeight) return null;
      const i = ((f.cutY + y) * img.width + f.cutX + x) * 4;
      return [data[i], data[i + 1], data[i + 2], data[i + 3]];
    };
    for (const [x, y, shade] of mudPixels(pixelAt, f.cutWidth, f.cutHeight, level)) {
      ctx.fillStyle = MUD[shade];
      ctx.fillRect(f.cutX + x, f.cutY + y, 1, 1);
    }
  }
  tex.refresh();
  for (const name of names) {
    const f = src.get(name);
    tex.add(name, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
  }
  return key;
}
