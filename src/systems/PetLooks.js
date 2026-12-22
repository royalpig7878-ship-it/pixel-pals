// Pet looks (expansion phase 6, ADR-51): every pet has a coat pattern, an eye colour, an idle habit
// and, once grown up, a trait from how it was raised. src/data/looks.json says what there is.
//
// The looks are not separate sprite sheets (8 creatures x 13 sheets x 6 patterns x 6 eye colours
// would be thousands). Like the mud (MudSheets.js), they are worked out from the pet's own sheet:
// `lookPixels` finds the fur by its colours (pet-colours.json, written with the art), the open
// eyes by the pupil colour, and places patterns from each frame's head anchor (pet-anchors.json),
// so they move with every animation frame. It is pure and tested; `lookSheet` turns a loaded sheet
// into an overlay texture with the same frames, holding only the pixels that change.
import { weightedItem } from './InventorySystem.js';
import { seededRandom } from './FamilySystem.js';

const INK = [43, 29, 46];
const WHITE = [255, 250, 242];

const weights = (table) => Object.fromEntries(Object.entries(table).map(([id, d]) => [id, d.weight ?? 1]));

/** A new pet's look, picked once from `seed` (its uid) so it never changes: { pattern, eyes, habit } (the trait comes when it grows up). */
export function rollLook(cfg, seed) {
  const random = seededRandom(`look:${seed}`);
  return {
    pattern: weightedItem(weights(cfg.patterns), random) ?? 'plain',
    eyes: weightedItem(weights(cfg.eyes), random) ?? 'ink',
    habit: weightedItem(weights(cfg.habits), random) ?? null,
  };
}

/**
 * The trait a pet grows up with (looks.json traits): the one whose evolution metric is furthest past
 * its line (`min`: above it; `max`: below it), or null when nothing stands out.
 */
export function upbringingTrait(cfg, metrics) {
  let best = null, by = 0;
  for (const [id, t] of Object.entries(cfg.traits ?? {})) {
    const v = metrics[t.metric];
    if (v == null) continue;
    const past = t.max != null ? t.max - v : v - (t.min ?? 1);
    if (past > by) { best = id; by = past; }
  }
  return best;
}

/** Words for a look: { pattern, eyes, habit, trait } names (null where there is none). */
export function lookWords(cfg, look) {
  if (!look) return { pattern: null, eyes: null, habit: null, trait: null };
  return {
    pattern: cfg.patterns[look.pattern]?.name ?? null,
    eyes: cfg.eyes[look.eyes]?.name ?? null,
    habit: cfg.habits[look.habit]?.name ?? null,
    trait: cfg.traits?.[look.trait]?.name ?? null,
  };
}

// ------------------------------------------------------------------ pixels
const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgbHex = (c) => `#${c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const lum = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;
const same = (p, c) => !!p && p[3] > 0 && p[0] === c[0] && p[1] === c[1] && p[2] === c[2];

// Pattern places in pixels from the head anchor: x from the head's middle, y down from its top.
const SPOTS = [[-6, 3], [-3, 7], [-9, 8], [2, 11], [-6, 12]];
const SCRUFF = [[-9, 6], [-8, 11], [-3, 1], [4, 2], [6, 13], [-10, 9]];
const SHINE = [[-5, 2], [-6, 3], [-6, 4], [-5, 5]];

/**
 * The pixels to draw over one frame for a look.
 * @param {(x:number, y:number) => number[]|null} pixelAt [r,g,b,a] of the frame, null outside
 * @param {object} o { look, cfg (looks.json), anchor: [head x, head top, eyes x, eyes y, neck y], colours: [body, shade, deep, hi, blush], pupil }
 * @returns {Array<[number, number, string]>} x, y and a colour
 */
export function lookPixels(pixelAt, w, h, { look, cfg, anchor, colours, pupil }) {
  if (!look || !anchor || !colours) return [];
  const [body, shade, deep, hi, blush] = colours.map(hexRgb);
  const fur = [body, shade, deep];
  const pup = hexRgb(pupil);
  const out = new Map();
  const put = (x, y, c) => out.set(`${x},${y}`, [x, y, typeof c === 'string' ? c : rgbHex(c)]);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : pixelAt(x, y));
  const isFur = (x, y) => fur.some((c) => same(at(x, y), c));
  const [hx, top, ex, ey] = anchor;
  // the face (eyes, cheeks and mouth) is left alone by the patterns on the body
  const face = (x, y) => Math.abs(x - ex) <= 6 && y >= ey - 2 && y <= ey + 5;
  const light = lum(body) > 215;
  const markOf = (p) => (lum(body) > 110 ? mix(p, mix(deep, INK, 0.3), 0.6) : mix(p, WHITE, 0.38));
  const paleOf = (p) => (light ? mix(p, deep, 0.45) : mix(p, WHITE, 0.72));
  const paint = (x, y, tone, { anywhere = false } = {}) => {
    if (!isFur(x, y) || (!anywhere && face(x, y))) return;
    put(x, y, tone(at(x, y).slice(0, 3)));
  };

  switch (look.pattern) {
    case 'spots':
      for (const [dx, dy] of SPOTS) for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) paint(hx + dx + ox, top + dy + oy, markOf);
      break;
    case 'patch':
      for (let y = top; y < h; y++) for (let x = 0; x < w; x++) {
        const nx = (x - (hx - 5)) / 4.2, ny = (y - (top + 6)) / 3.6;
        if (nx * nx + ny * ny <= 1) paint(x, y, markOf);
      }
      break;
    case 'stripes':
      for (const dx of [-2, 0, 2]) for (const dy of [1, 2]) paint(ex + dx, top + dy, markOf, { anywhere: true });
      for (const dx of [-9, -7, -5]) for (let dy = 5; dy <= 9; dy++) paint(hx + dx, top + dy, markOf);
      break;
    case 'socks': {
      let bottom = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((at(x, y)?.[3] ?? 0) > 0) bottom = y;
      for (let y = bottom - 3; y <= bottom; y++) for (let x = 0; x < w; x++) paint(x, y, paleOf);
      break;
    }
    case 'blaze':
      for (let y = top + 1; y <= ey + 1; y++) paint(ex, y, paleOf, { anywhere: true });
      for (const dx of [-1, 1]) for (const y of [top + 1, top + 2]) paint(ex + dx, y, paleOf, { anywhere: true });
      break;
    default: break;
  }

  // eyes: every open eye's pupil pixels; the bottom row a little darker
  const isPupil = (x, y) => same(at(x, y), pup);
  const iris = cfg.eyes[look.eyes]?.color;
  if (iris) {
    const c = hexRgb(iris);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (isPupil(x, y)) put(x, y, isPupil(x, y + 1) ? c : mix(c, INK, 0.45));
    }
  }

  switch (look.trait) {
    case 'rosy':
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (same(at(x, y), blush)) put(x, y, mix(blush, [255, 79, 122], 0.55));
      break;
    case 'glossy':
      for (const [dx, dy] of SHINE) paint(hx + dx, top + dy, (p) => mix(mix(p, hi, 1), WHITE, 0.5));
      break;
    case 'scruffy':
      for (const [dx, dy] of SCRUFF) paint(hx + dx, top + dy, (p) => mix(p, deep, 0.75), { anywhere: true });
      break;
    case 'bright':
      // a twinkle in the bottom corner of each eye
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (isPupil(x, y) && !isPupil(x + 1, y) && !isPupil(x, y + 1) && (isPupil(x - 1, y) || isPupil(x, y - 1))) put(x, y, '#ffffff');
      }
      break;
    case 'dreamy':
      // heavy lids: the top row of each open eye takes the colour of the fur
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const p = at(x, y);
        const topPupil = isPupil(x, y) && !isPupil(x, y - 1) && isPupil(x, y + 1);
        const glint = same(p, [255, 255, 255]) && isPupil(x, y + 1) && !isPupil(x, y - 1);
        if (topPupil || glint) put(x, y, shade);
      }
      break;
    default: break;
  }
  return [...out.values()];
}

/**
 * An overlay texture with the look for every frame of `sheetKey` (same frame names), made once per
 * sheet and look. Returns its key, or null when the look changes nothing on this sheet.
 * `data` = { cfg: looks.json, anchors: pet-anchors.json, colours: pet-colours.json }.
 */
export function lookSheet(textures, sheetKey, look, data) {
  if (!look || !textures.exists(sheetKey)) return null;
  const key = `look:${look.pattern}:${look.eyes}:${look.trait ?? '-'}:${sheetKey}`;
  if (textures.exists(key)) return key;
  if (made.has(key)) return made.get(key);
  const anchorSet = data.anchors.sets[data.anchors.sheets[sheetKey]];
  const colourSet = data.colours.sets[data.colours.sheets[sheetKey]];
  if (!anchorSet || !colourSet) return null;
  const src = textures.get(sheetKey);
  const img = src.getSourceImage();
  const read = document.createElement('canvas');
  read.width = img.width;
  read.height = img.height;
  const rctx = read.getContext('2d', { willReadFrequently: true });
  rctx.drawImage(img, 0, 0);
  const pixels = rctx.getImageData(0, 0, img.width, img.height).data;
  const names = src.getFrameNames();
  const first = src.get(names[0]);
  const columns = Math.max(1, Math.round(img.width / first.cutWidth));
  const draws = [];
  for (const name of names) {
    const f = src.get(name);
    const n = Number(name) || 0;
    const anchor = anchorSet[Math.floor(n / columns)]?.[n % columns];
    const pixelAt = (x, y) => {
      const i = ((f.cutY + y) * img.width + f.cutX + x) * 4;
      return [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]];
    };
    for (const [x, y, col] of lookPixels(pixelAt, f.cutWidth, f.cutHeight, { look, cfg: data.cfg, anchor, colours: colourSet, pupil: data.colours.pupil })) {
      draws.push([f.cutX + x, f.cutY + y, col]);
    }
  }
  if (!draws.length) {
    made.set(key, null);
    return null;
  }
  const tex = textures.createCanvas(key, img.width, img.height);
  const ctx = tex.getContext();
  for (const [x, y, col] of draws) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, 1, 1);
  }
  tex.refresh();
  for (const name of names) {
    const f = src.get(name);
    tex.add(name, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
  }
  return key;
}
const made = new Map(); // looks that turned out to change nothing on a sheet
