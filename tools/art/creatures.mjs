// Placeholder creatures (baby stage). One shared "body plan" renderer draws every species
// from data (ears, tail, feet, eyes, markings, extras) so all creatures share proportions,
// outline weight and palette. Every frame faces RIGHT; the game flips for left.
//
// Sheet layout (must match src/data/animation-sets.json "standard_32"):
//   32x32 frames, 8 columns, one row per animation in ANIMATIONS order.
import { PixelCanvas, sheet, rgba } from '../lib/canvas.mjs';
import { INK, CREAM, PEACH, ROSE, GOLD, SKY, WHITE } from './palette.mjs';

/**
 * Open eyes are drawn in this colour: it looks just like INK, but the game finds these pixels to
 * give each pet its own eye colour (src/systems/PetLooks.js, ADR-51).
 */
export const PUPIL = '#2b1d2f';

export const FRAME = 32;

// ------------------------------------------------------------------ species body plans
export const SPECIES = {
  mochi_kit: {
    pal: { body: CREAM.base, shade: CREAM.shade, deep: CREAM.deep, hi: CREAM.hi, accent: PEACH.base, accentShade: PEACH.shade, earInner: ROSE.hi, blush: ROSE.base },
    ears: 'cat', tail: 'cat', patch: 'head',
  },
  puddle_pup: {
    pal: { body: '#ebc69c', shade: '#d4a676', deep: '#b8875a', hi: '#fbe3c4', accent: '#8a5a3c', accentShade: '#6e4530', earInner: '#8a5a3c', blush: ROSE.base, belly: '#fbecd8' },
    ears: 'dog', tail: 'dog', patch: 'eye', belly: true,
  },
  clover_bun: {
    pal: { body: '#f6f1fa', shade: '#ddd2ea', deep: '#c3b4d6', hi: '#ffffff', accent: '#ffffff', earInner: ROSE.hi, blush: ROSE.base, mark: '#6dbb4f' },
    ears: 'bunny', tail: 'puff', patch: 'none', mark: 'clover', size: { rx: 8.5, ry: 7 }, jump: 0.6,
  },
  maple_fox: {
    pal: { body: '#f39150', shade: '#d9733a', deep: '#b0552a', hi: '#ffb27a', accent: '#fff4e0', accentShade: '#ecd8bc', earInner: '#5c3020', earTip: '#5c3020', blush: '#ff8fa3', belly: '#fff4e0' },
    ears: 'fox', tail: 'fox', patch: 'none', belly: true,
  },
  sprout_drake: {
    pal: { body: '#86d9a2', shade: '#58b47e', deep: '#3a8a5e', hi: '#c8f2cf', belly: GOLD.hi, horn: '#fff4e0', wing: '#58b47e', wingShade: '#3a8a5e', spot: '#58b47e', accent: '#3a8a5e', blush: '#ff8fa3' },
    ears: 'horns', tail: 'dragon', patch: 'spots', belly: true, wings: true,
  },
  jelly_slime: {
    pal: { body: '#8fd6ff', shade: '#5fb0ec', deep: '#3f86cf', hi: '#e6f8ff', blush: '#ff9ec0' },
    ears: 'none', tail: 'none', patch: 'none', feet: false, slime: true, size: { rx: 9.5, ry: 7.5 },
  },
  zibbit: {
    pal: { body: '#b99ae0', shade: '#9576c4', deep: '#6f55a0', hi: '#ddc9f5', accent: '#9cf08a', blush: '#ff9ec0' },
    ears: 'antenna', tail: 'none', patch: 'none', eyes: 'big', size: { rx: 9, ry: 7.5 },
  },
  gloomling: {
    pal: { body: '#6fbfae', shade: '#4f9a8c', deep: '#367468', hi: '#a8e6d8', horn: '#fff1dc', spot: '#4f9a8c', accent: '#f6a6b2', blush: '#f6a6b2' },
    ears: 'imp', tail: 'imp', patch: 'spots', eyes: 'cyclops', fang: true,
  },
};

// ------------------------------------------------------------------ helpers
function samplePath(points, step = 0.25) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    for (let t = 0; t < 1; t += step) {
      const [ax, ay] = points[i];
      const [bx, by] = points[i + 1];
      out.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

const insideBody = (ctx, x, y, limit = 1) => {
  const bx = (x + 0.5 - ctx.cx) / ctx.rx, by = (y + 0.5 - ctx.cy) / ctx.ry;
  return bx * bx + by * by <= limit;
};

// ------------------------------------------------------------------ parts
function drawTail(spec, ctx) {
  const { c, P, cx, cy, rx, lying, o } = ctx;
  const tail = o.tail ?? 0;
  const baseX = cx - rx + 2;
  const lyingPath = [[baseX, cy + 2], [baseX - 2.5, cy + 3], [baseX - 4.5, cy + 2.5], [baseX - 5.5 + tail * 0.5, cy + 1]];
  switch (spec.tail) {
    case 'cat': {
      const pts = lying ? lyingPath : [[baseX, cy + 3], [baseX - 3, cy + 1.5], [baseX - 4.5 + tail, cy - 2.5], [baseX - 3.5 + tail * 1.8, cy - 6.5]];
      const s = samplePath(pts);
      s.forEach(([x, y], i) => c.ellipse(x, y, 1.7, 1.7, i >= s.length - 4 ? P.accent : P.body));
      break;
    }
    case 'dog': {
      const pts = lying ? lyingPath.slice(0, 3) : [[baseX, cy + 1], [baseX - 2, cy - 1.5], [baseX - 2.5 + tail * 1.5, cy - 4.5]];
      samplePath(pts).forEach(([x, y]) => c.ellipse(x, y, 1.7, 1.7, P.body));
      break;
    }
    case 'puff':
      c.circle(baseX - 1, cy + (lying ? 1.5 : 2.5), 2.8, P.accent);
      break;
    case 'fox': {
      const pts = lying
        ? [[baseX, cy + 2], [baseX - 3, cy + 3], [baseX - 6, cy + 2], [baseX - 7 + tail * 0.5, cy]]
        : [[baseX, cy + 3], [baseX - 3, cy + 2], [baseX - 5.5 + tail, cy - 1.5], [baseX - 5 + tail * 1.5, cy - 5.5]];
      const s = samplePath(pts);
      s.forEach(([x, y], i) => {
        const r = 1.6 + Math.min(1.4, i * 0.18);
        c.ellipse(x, y, r, r, i >= s.length - 3 ? P.accent : P.body);
      });
      break;
    }
    case 'dragon': {
      const pts = lying
        ? [[baseX, cy + 2], [baseX - 3, cy + 3], [baseX - 6, cy + 2.5]]
        : [[baseX, cy + 3], [baseX - 3.5, cy + 3.5], [baseX - 6.5, cy + 1 + tail * 0.8]];
      const s = samplePath(pts);
      s.forEach(([x, y], i) => {
        const r = Math.max(0.9, 2.1 - i * 0.14);
        c.ellipse(x, y, r, r, P.body);
      });
      const [tx, ty] = s[s.length - 1];
      c.poly([[tx + 1, ty - 1], [tx - 3, ty - 2.5], [tx - 2, ty + 1.5]], P.deep);
      break;
    }
    case 'imp': {
      const pts = lying
        ? [[baseX, cy + 2], [baseX - 3, cy + 3], [baseX - 6, cy + 2]]
        : [[baseX, cy + 2], [baseX - 3, cy + 3], [baseX - 5, cy + tail], [baseX - 5, cy - 3 + tail]];
      const s = samplePath(pts, 0.2);
      s.forEach(([x, y]) => c.set(x, y, P.deep));
      const [tx, ty] = s[s.length - 1];
      c.poly(lying ? [[tx - 3, ty], [tx, ty - 1.5], [tx, ty + 1.5]] : [[tx, ty - 3], [tx - 1.8, ty], [tx + 1.8, ty]], P.accent);
      break;
    }
    default:
      break;
  }
}

function drawWings(spec, ctx) {
  if (!spec.wings) return;
  const { c, P, cx, top, o } = ctx;
  const up = (o.wing ?? ((o.tail ?? 0) > 0.4 ? 1 : 0)) === 1;
  const shape = up
    ? [[cx - 3, top + 4], [cx - 8, top - 3], [cx - 12, top + 1], [cx - 9, top + 5], [cx - 5, top + 7]]
    : [[cx - 3, top + 5], [cx - 9, top + 1], [cx - 13, top + 6], [cx - 9, top + 8], [cx - 5, top + 8]];
  c.poly(shape, P.wing);
  // membrane ribs
  const [ax, ay] = shape[0];
  for (const k of [1, 2]) c.line(ax, ay, shape[k][0] + 1, shape[k][1] + 1, P.wingShade);
}

function earGeometry(spec, ctx) {
  const { cx, top, o } = ctx;
  const ears = o.ears ?? 'up';
  const drop = ears === 'down' ? 3 : ears === 'perk' ? -1 : 0;
  const spread = ears === 'down' ? 2 : 0;
  return { ears, drop, spread, cx, top };
}

/** Ears/horns drawn BEHIND the body. */
function drawBackHead(spec, ctx) {
  const { c, P } = ctx;
  const { ears, drop, spread, cx, top } = earGeometry(spec, ctx);
  switch (spec.ears) {
    case 'cat': {
      c.poly([[cx - 8.5, top + 4.5], [cx - 6.5 - spread, top - 4 + drop], [cx - 1.5, top + 1.5]], spec.patch === 'head' ? P.accent : P.body);
      c.poly([[cx + 1, top + 1.5], [cx + 6.5 + spread, top - 4.5 + drop], [cx + 8.5, top + 4.5]], P.body);
      c.poly([[cx - 7, top + 3], [cx - 6.2 - spread, top - 1.5 + drop], [cx - 3.5, top + 2]], P.earInner);
      c.poly([[cx + 3, top + 2], [cx + 6.2 + spread, top - 2 + drop], [cx + 7, top + 3]], P.earInner);
      break;
    }
    case 'fox': {
      const L = [[cx - 9, top + 4.5], [cx - 7.5 - spread, top - 6 + drop], [cx - 1.5, top + 1.5]];
      const R = [[cx + 1, top + 1.5], [cx + 7.5 + spread, top - 6.5 + drop], [cx + 9, top + 4.5]];
      c.poly(L, P.body);
      c.poly(R, P.body);
      c.poly([[cx - 7.5, top + 3], [cx - 7 - spread, top - 2.5 + drop], [cx - 3.5, top + 2]], P.earInner);
      c.poly([[cx + 3, top + 2], [cx + 7 + spread, top - 3 + drop], [cx + 7.5, top + 3]], P.earInner);
      // dark tips
      c.poly([[L[1][0] - 1, L[1][1] + 2.5], [L[1][0], L[1][1]], [L[1][0] + 2, L[1][1] + 2.5]], P.earTip);
      c.poly([[R[1][0] - 2, R[1][1] + 2.5], [R[1][0], R[1][1]], [R[1][0] + 1, R[1][1] + 2.5]], P.earTip);
      break;
    }
    case 'bunny': {
      if (ears === 'down') {
        c.ellipse(cx - 8, top + 2, 5, 1.8, P.body);
        c.ellipse(cx - 8, top + 2, 3.5, 0.8, P.earInner);
      } else {
        const lift = ears === 'perk' ? -1 : 0;
        for (const [ex, tilt] of [[cx - 3.5, 0], [cx + 3, 0.5]]) {
          c.ellipse(ex, top - 3.5 + lift + tilt, 2.1, 5.2, P.body);
          c.ellipse(ex, top - 3 + lift + tilt, 0.9, 3.6, P.earInner);
        }
      }
      break;
    }
    case 'horns': {
      c.poly([[cx - 5.5, top + 2], [cx - 6.5, top - 3 + drop * 0.3], [cx - 3, top + 1]], P.horn);
      c.poly([[cx + 2.5, top + 1], [cx + 5.5, top - 3.5 + drop * 0.3], [cx + 6, top + 2]], P.horn);
      // little head fin
      c.poly([[cx - 2, top + 1], [cx - 0.5, top - 1.5], [cx + 1, top + 1]], P.shade);
      break;
    }
    case 'imp': {
      c.poly([[cx - 6, top + 2.5], [cx - 9, top - 1.5], [cx - 8.5, top - 3.5], [cx - 7, top - 0.5], [cx - 4, top + 1.5]], P.horn);
      c.poly([[cx + 4, top + 1.5], [cx + 7, top - 0.5], [cx + 8.5, top - 3.5], [cx + 9, top - 1.5], [cx + 6, top + 2.5]], P.horn);
      break;
    }
    default:
      break;
  }
}

/** Ears drawn IN FRONT of the body (floppy dog ears). */
function drawFrontHead(spec, ctx) {
  if (spec.ears !== 'dog') return;
  const { c, P } = ctx;
  const { drop, cx, top } = earGeometry(spec, ctx);
  for (const ex of [cx - 7.5, cx + 7]) {
    c.ellipse(ex, top + 4.5 + drop * 0.5, 2.3, 4.2, P.accent);
    c.ellipse(ex + 0.5, top + 5.5 + drop * 0.5, 1.2, 2.4, P.accentShade);
  }
}

function drawBody(spec, ctx) {
  const { c, P, cx, cy, rx, ry, top, ground } = ctx;
  if (spec.slime) {
    const flat = (nx, ny, d, x, y) => y < ground;
    c.ellipse(cx, cy, rx + 0.5, ry + 1, P.body, flat);
    c.ellipse(cx, cy, rx + 0.5, ry + 1, P.shade, (nx, ny, d, x, y) => y < ground && d > 0.6 && ny > 0.1);
    c.ellipse(cx, cy, rx + 0.5, ry + 1, P.deep, (nx, ny, d, x, y) => y < ground && y >= ground - 1);
    c.ellipse(cx - 4, top + 3, 2.2, 1.3, P.hi);
    c.set(cx + 4, top + 3, P.hi);
    c.set(cx - 7, cy + 1, P.hi);
    return;
  }
  c.ellipse(cx, cy, rx, ry, P.body);
  c.ellipse(cx, cy, rx, ry, P.shade, (nx, ny, d) => d > 0.62 && ny > 0.15);
  c.ellipse(cx, cy, rx, ry, P.deep, (nx, ny, d) => d > 0.8 && ny > 0.55);
  if (spec.belly) c.ellipse(cx + 2.5, cy + 2.5, rx * 0.5, ry * 0.45, P.belly, (nx, ny, d, x, y) => insideBody(ctx, x, y, 0.8));
  if (spec.patch === 'head') {
    const inside = (nx, ny, d, x, y) => insideBody(ctx, x, y, 0.86);
    c.ellipse(cx - 5.5, top + 3, 3.8, 2.8, P.accent, inside);
    c.ellipse(cx - 5.5, top + 3, 3.8, 2.8, P.accentShade, (nx, ny, d, x, y) => inside(nx, ny, d, x, y) && ny > 0.45);
  }
  if (spec.patch === 'spots') {
    for (const [x, y] of [[cx - 5, cy - 1], [cx - 3, top + 3], [cx - 6, cy + 2.5]]) {
      if (insideBody(ctx, x, y, 0.8)) c.rect(Math.round(x), Math.round(y), 2, 1, P.spot);
    }
  }
  if (spec.patch === 'eye') {
    const ex = Math.round(ctx.fx + 3);
    const ey = ctx.ey;
    c.ellipse(ex + 1, ey + 1.5, 2.6, 2.6, P.accent, (nx, ny, d, x, y) => insideBody(ctx, x, y, 0.9));
  }
  // highlight
  c.set(cx - 2, top + 2, P.hi);
  c.set(cx - 1, top + 2, P.hi);
  c.set(cx - 2, top + 3, P.hi);
}

function drawFeet(spec, ctx) {
  if (spec.feet === false) return;
  const { c, P, cx, ground, lying, o } = ctx;
  const bob = o.bob ?? 0;
  if (lying) {
    c.ellipse(cx + 6, ground - 2, 2.6, 1.6, P.shade);
    c.ellipse(cx + 6, ground - 2.4, 1.8, 1, P.body);
    return;
  }
  if (ctx.sitting) {
    // a folded back leg and the front paws side by side
    const hx = cx - ctx.rx * 0.5;
    c.ellipse(hx, ground - 4, 4.2, 3.6, P.shade, (nx, ny, d, x, y) => y < ground);
    c.ellipse(hx + 0.3, ground - 4.4, 3.5, 3, P.body, (nx, ny, d, x, y) => y < ground);
    c.ellipse(hx + 2.5, ground - 1.5, 2.8, 1.5, P.shade);
    c.ellipse(hx + 2.5, ground - 1.9, 2, 1, P.body);
    for (const x of o.paw ? [cx + 4] : [cx + 3.5, cx + 7]) {
      c.ellipse(x, ground - 1.6, 2, 1.6, P.shade);
      c.ellipse(x, ground - 2, 1.4, 1, P.body);
    }
    return;
  }
  const feet = o.feet ?? [0, 0];
  const lift = o.lift ?? [0, 0];
  const fy = ground - 1.5 + bob + (o.tuck ? -1 : 0);
  const legs = spec.legs ?? 0;
  const spread = 4.5 + (spec.legs ? 0.5 : 0);
  const both = [[cx - spread + feet[0], fy + lift[0]], [cx + spread + feet[1], fy + lift[1]]];
  for (const [x, y] of o.paw ? both.slice(0, 1) : both) {
    // older creatures stand on short legs between body and paws
    if (legs >= 1) c.rect(Math.round(x - 1.5), Math.round(y - legs - 1), 3, Math.round(legs) + 1, P.shade);
    c.ellipse(x, y, 2.6, 1.9, P.shade);
    c.ellipse(x, y - 0.4, 1.8, 1.2, P.body);
  }
}

/** A raised front paw, [dx, dy] from the front of the chest (a slime grows a little arm). */
function drawPaw(spec, ctx) {
  const { c, P, cx, cy, rx, o } = ctx;
  if (!o.paw) return;
  const sx = cx + rx - 1.5, sy = cy + 2;
  const x = cx + rx + o.paw[0], y = cy + o.paw[1];
  for (const [px, py] of samplePath([[sx, sy], [x, y]], 0.2)) c.ellipse(px, py, 1.6, 1.6, P.shade);
  c.ellipse(x, y, 2.4, 2.2, P.shade);
  c.ellipse(x - 0.2, y - 0.4, 1.7, 1.5, P.body);
  if (spec.feet !== false) c.set(x, y, P.earInner ?? P.blush);
}

function drawMark(spec, ctx) {
  if (spec.mark !== 'clover') return;
  const { c, P, top } = ctx;
  const x = Math.round(ctx.fx), y = Math.round(top + 2);
  c.set(x, y, P.mark); c.set(x - 1, y + 1, P.mark); c.set(x + 1, y + 1, P.mark); c.set(x, y + 2, P.mark);
}

/** Antennae are drawn after the outline so the thin stalks stay 1px. */
function drawAntennae(spec, ctx) {
  if (spec.ears !== 'antenna') return;
  const { c, P, cx, top, o } = ctx;
  const sway = Math.round((o.tail ?? 0) * 1);
  const droop = (o.ears ?? 'up') === 'down' ? 2 : 0;
  for (const [bx, tx] of [[cx - 3, cx - 5 + sway], [cx + 3, cx + 5 + sway]]) {
    const ty = Math.round(top - 5 + droop);
    c.line(bx, Math.round(top), tx, ty, INK);
    c.circle(tx + 0.5, ty + 0.5 - 1, 1.9, INK);
    c.circle(tx + 0.5, ty + 0.5 - 1, 1.2, P.accent);
    c.set(tx, ty - 2, '#ffffff');
  }
}

function drawFace(spec, ctx) {
  const { c, P, o, lying } = ctx;
  const eyes = o.eyes ?? 'open';
  const fx = ctx.fx;
  const ey = ctx.ey;
  const kind = spec.eyes ?? 'normal';
  const pupil = spec.glowEyes ?? PUPIL;

  if (kind === 'cyclops') {
    const ex = Math.round(fx), eyY = ey + 1;
    switch (eyes) {
      case 'open': case 'half': case 'sad':
        c.ellipse(ex, eyY + 0.5, 3.2, 3.2, INK);
        c.ellipse(ex, eyY + 0.5, 2.3, 2.3, '#ffffff', eyes === 'open' ? null : (nx, ny) => ny > -0.1);
        c.rect(ex - 1 + (o.look ?? 0), eyY - (eyes === 'open' ? 1 : 0), 2, 2, pupil);
        if (eyes === 'open') c.set(ex - 1, eyY - 1, '#ffffff');
        break;
      case 'closed': case 'sleep':
        c.hline(ex - 2, ex + 2, eyY + 1, INK);
        if (eyes === 'sleep') { c.set(ex - 2, eyY + 2, INK); c.set(ex + 2, eyY + 2, INK); }
        break;
      case 'happy':
        c.set(ex - 3, eyY + 1, INK); c.hline(ex - 2, ex + 1, eyY - 1, INK); c.set(ex + 2, eyY + 1, INK);
        c.set(ex - 3, eyY, INK); c.set(ex + 2, eyY, INK);
        break;
      default: break;
    }
  } else {
    const big = kind === 'big';
    const w = big ? 3 : 2, h = big ? 4 : 3;
    const eyeXs = big ? [Math.round(fx - 4), Math.round(fx + 2)] : [Math.round(fx - 3), Math.round(fx + 3)];
    for (const ex of eyeXs) {
      switch (eyes) {
        case 'open':
          c.rect(ex, ey - (big ? 1 : 0), w, h, pupil);
          c.set(ex, ey - (big ? 1 : 0), '#ffffff');
          if (big) c.set(ex + 2, ey + 1, '#ffffff');
          break;
        case 'half':
          c.rect(ex, ey + 1, w, 2, pupil);
          c.set(ex, ey + 1, '#ffffff');
          break;
        case 'closed':
          c.hline(ex - 1, ex + w - 1, ey + 2, INK);
          break;
        case 'sleep':
          c.set(ex - 1, ey + 1, INK);
          c.hline(ex, ex + w - 1, ey + 2, INK);
          break;
        case 'happy':
          c.set(ex - 1, ey + 2, INK);
          c.hline(ex, ex + w - 1, ey + 1, INK);
          c.set(ex + w, ey + 2, INK);
          break;
        case 'sad':
          c.rect(ex, ey + 1, w, 2, pupil);
          c.set(ex + (ex === eyeXs[0] ? w - 1 : 0), ey + 1, '#ffffff');
          break;
        default: break;
      }
    }
    if (eyes !== 'sad' && spec.blush !== false) {
      c.hline(eyeXs[0] - 2, eyeXs[0] - 1, ey + 4, P.blush);
      c.hline(eyeXs[1] + w, eyeXs[1] + w + 1, ey + 4, P.blush);
    }
  }
  if (kind === 'cyclops' && eyes !== 'sad') {
    c.hline(Math.round(fx) - 5, Math.round(fx) - 4, ey + 4, P.blush);
    c.hline(Math.round(fx) + 4, Math.round(fx) + 5, ey + 4, P.blush);
  }

  const mx = Math.round(fx);
  const my = ey + (kind === 'cyclops' ? 5 : 4) + (lying ? 0 : 0);
  switch (o.mouth ?? 'smile') {
    case 'smile':
      c.set(mx - 1, my, INK); c.set(mx, my + 1, INK); c.set(mx + 1, my, INK);
      if (spec.fang) c.set(mx + 1, my + 1, '#ffffff');
      break;
    case 'open':
      c.rect(mx - 1, my, 3, 2, INK);
      c.set(mx, my + 1, ROSE.shade);
      break;
    case 'frown':
      c.set(mx - 1, my + 1, INK); c.set(mx, my, INK); c.set(mx + 1, my + 1, INK);
      break;
    case 'yawn':
      c.rect(mx - 1, my - 1, 3, 4, INK);
      c.hline(mx - 1, mx + 1, my + 1, ROSE.shade);
      c.set(mx, my + 2, ROSE.base);
      break;
    case 'lick':
      c.set(mx - 1, my, INK); c.set(mx, my + 1, INK); c.set(mx + 1, my, INK);
      c.rect(mx + 1, my + 1, 2, 2, ROSE.base);
      break;
    case 'flat':
      c.hline(mx - 1, mx, my + 1, INK);
      break;
    default:
      break;
  }
}

// ------------------------------------------------------------------ frame
export function drawCreatureFrame(spec, o = {}) {
  const F = spec.frame ?? FRAME;
  const c = new PixelCanvas(F, F);
  const lying = o.pose === 'lie';
  const sitting = o.pose === 'sit';
  const cx = F / 2 + (lying ? 1 : 0);
  const ground = F - 2;
  const baseRx = spec.size?.rx ?? 9;
  const baseRy = spec.size?.ry ?? 7.5;
  // (a slime "sits" by spreading out)
  const rx = (lying ? baseRx + 1.5 : sitting ? baseRx + (spec.slime ? 1.5 : -0.5) : baseRx) + (o.sx ?? 0);
  const ry = (lying ? baseRy - 2 : sitting ? baseRy + (spec.slime ? -1.5 : 0.8) : baseRy) + (o.sy ?? 0);
  const footLift = spec.feet === false ? 0.5 : lying ? 2.5 : sitting ? 1.2 : 2.5 + (spec.legs ?? 0);
  const bob = (o.bob ?? 0) * (o.bob < 0 ? spec.jump ?? 1 : 1);
  const cy = ground - footLift - ry + bob;
  const top = cy - ry;
  const fx = cx + 1 + (o.look ?? 0);
  const ey = Math.round(cy - (lying ? 0.5 : 1.5));
  const ctx = { c, P: spec.pal, cx, cy, rx, ry, top, ground, lying, sitting, o: { ...o, bob }, fx, ey };

  drawTail(spec, ctx);
  drawWings(spec, ctx);
  drawBackHead(spec, ctx);
  drawBody(spec, ctx);
  drawMark(spec, ctx);
  drawRareBody(spec, ctx);
  drawFeet(spec, ctx);
  drawFrontHead(spec, ctx);
  drawAccessory(spec, ctx);
  drawPaw(spec, ctx);
  c.outline(INK);
  drawAntennae(spec, ctx);
  drawFace(spec, ctx);
  drawFormMark(spec, ctx);
  drawRareTop(spec, ctx);
  if (spec.elder) drawBrows(spec, ctx);
  // where hats, glasses and scarves go on this frame: [head x, head top, eyes x, eyes y, neck y]
  c.anchor = [Math.round(cx), Math.round(top), Math.round(fx), ey + (spec.eyes === 'cyclops' ? 2 : 1), ey + (lying ? 5 : 6)];
  return c;
}

// ------------------------------------------------------------------ growth & evolution looks (Phase 5)
/** Accessories that stick out of the silhouette are drawn before the outline. */
function drawAccessory(spec, ctx) {
  const { c, P, cx, cy, rx, ry, top, lying } = ctx;
  const col = spec.accessoryColor ?? ROSE.base;
  const dark = mix(col, '#2b1d2e', 0.3);
  switch (spec.accessory) {
    case 'bandana': {
      // a scarf round the neck, knot at the back
      const y = Math.round(ctx.ey + (lying ? 6 : 7));
      for (let x = Math.round(cx - rx); x <= cx + rx; x++) {
        for (const yy of [y, y + 1]) if (insideBody(ctx, x, yy, 0.98)) c.set(x, yy, yy === y ? col : dark);
      }
      const kx = Math.round(cx - rx * 0.75);
      c.poly([[kx, y], [kx - 4, y + (lying ? 1 : 3)], [kx - 2, y + (lying ? 3 : 5)]], col);
      break;
    }
    case 'bow': {
      const bx = Math.round(cx - 5), by = Math.round(top + (lying ? 2 : 1));
      c.poly([[bx, by], [bx - 4, by - 3], [bx - 4, by + 2]], col);
      c.poly([[bx, by], [bx + 4, by - 3], [bx + 4, by + 2]], col);
      c.rect(bx - 1, by - 1, 2, 2, dark);
      break;
    }
    case 'crown': {
      // a little crown on the top of the head
      const x = Math.round(cx - 1), y = Math.round(top - (lying ? 0 : 1));
      c.rect(x - 3, y - 1, 7, 2, col);
      for (const dx of [-3, 0, 3]) { c.set(x + dx, y - 2, col); c.set(x + dx, y - 3, col); }
      c.hline(x - 3, x + 3, y, dark);
      c.set(x, y - 1, RUBY);
      break;
    }
    case 'tufts': {
      // scruffy fur sticking up and out
      const t = top + (lying ? 1 : 0);
      for (const [x, h] of [[cx - 3, 3], [cx, 4], [cx + 3, 2.5]]) c.poly([[x - 1.5, t + 2], [x + 0.5, t - h], [x + 1.5, t + 2]], P.body);
      c.poly([[cx - rx + 1, cy], [cx - rx - 2, cy - 1], [cx - rx + 1, cy - 2.5]], P.body);
      c.poly([[cx + rx - 1, cy + 1], [cx + rx + 2, cy], [cx + rx - 1, cy - 1.5]], P.body);
      // a few darker scruffy pixels on the body
      for (const [x, y] of [[cx - 4, cy + ry * 0.4], [cx + 2, cy + ry * 0.55], [cx - 1, top + 4]]) {
        if (insideBody(ctx, x, y, 0.85)) c.set(Math.round(x), Math.round(y), P.deep);
      }
      break;
    }
    default:
      break;
  }
}

/** Forehead marks drawn on top of the face (stars, gems). */
function drawFormMark(spec, ctx) {
  if (!spec.formMark) return;
  const { c, top, lying } = ctx;
  const x = Math.round(ctx.fx), y = Math.round(top + (lying ? 3 : 3));
  if (spec.formMark === 'star') {
    c.set(x, y - 2, GOLD.shade);
    c.set(x, y - 1, GOLD.base);
    c.hline(x - 2, x + 2, y, GOLD.shade);
    c.hline(x - 1, x + 1, y, GOLD.base);
    c.set(x, y, '#ffffff');
    c.set(x - 1, y + 1, GOLD.shade); c.set(x + 1, y + 1, GOLD.shade);
  } else if (spec.formMark === 'moon') {
    for (const [dx, dy] of [[0, -2], [-1, -1], [-1, 0], [-1, 1], [0, 2]]) c.set(x + dx, y + dy, '#ffe27a');
    c.set(x - 2, y, '#fff6c8');
  } else if (spec.formMark === 'rune') {
    c.set(x, y - 2, RUNE); c.set(x - 1, y - 1, RUNE); c.set(x + 1, y - 1, RUNE); c.vline(x, y - 1, y + 1, RUNE);
    c.set(x - 1, y + 1, RUNE); c.set(x + 1, y + 1, RUNE);
  } else if (spec.formMark === 'gem') {
    c.set(x, y - 1, SKY.hi);
    c.hline(x - 1, x + 1, y, SKY.base);
    c.set(x, y, '#ffffff');
    c.set(x, y + 1, SKY.shade);
  }
}

// ------------------------------------------------------------------ rare forms (ADR-51)
const RUBY = '#e8455f';
const RUNE = '#7ff0d0';
const RAINBOW = ['#ff7a8a', '#ffb25a', '#ffe066', '#7fdc7a', '#6fc4ff', '#b08aff'];

/** Every pixel of the body (inside the ellipse, `limit` < 1 keeps away from the edge) gets `fn`. */
function eachBodyPixel(ctx, limit, fn) {
  const { c, cx, cy, rx, ry } = ctx;
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      if (c.alpha(x, y) && insideBody(ctx, x + 0.5, y + 0.5, limit)) fn(x, y);
    }
  }
}

/** Rare-form looks painted on the body before the outline. */
function drawRareBody(spec, ctx) {
  if (!spec.rare) return;
  const { c, P, cx, cy, rx, ry, top, lying } = ctx;
  const mixAt = (x, y, col, t) => c.set(x, y, mix(hexOf(c.get(x, y)), col, t), true);
  switch (spec.rare) {
    case 'crystal': {
      // crystals growing out of its back, and the cut lines of a gem on the body
      for (const [ang, len, w] of [[-2.35, 6, 2.2], [-1.95, 4.5, 1.8], [-2.8, 4, 1.6]]) {
        const ex = cx + Math.cos(ang) * rx * 0.92, ey = cy + Math.sin(ang) * ry * 0.92;
        const nx = Math.cos(ang), ny = Math.sin(ang), px = -ny, py = nx;
        const tip = [ex + nx * len, ey + ny * len];
        c.poly([[ex + px * w - nx, ey + py * w - ny], tip, [ex - px * w - nx, ey - py * w - ny]], '#8fd0f4');
        c.poly([[ex + px * w * 0.2 - nx, ey + py * w * 0.2 - ny], tip, [ex - px * w - nx, ey - py * w - ny]], '#e2f6ff');
      }
      for (const k of [-7, -3]) for (let i = 0; i < 4; i++) {
        const x = Math.round(cx + k + i), y = Math.round(cy + 3 - i);
        if (insideBody(ctx, x, y, 0.85)) c.set(x, y, '#9ccfee');
      }
      break;
    }
    case 'golden':
      // a shine across the body
      for (const k of [-5, -3]) for (let i = 0; i < 5; i++) {
        const x = Math.round(cx + k + i), y = Math.round(cy + 3 - i);
        if (insideBody(ctx, x, y, 0.85)) c.set(x, y, k === -5 ? '#ffffff' : GOLD.hi);
      }
      break;
    case 'shadow': {
      // smoky flames on its head and a darker underside
      const t = top + (lying ? 2 : 1);
      for (const [x, h] of [[cx - 4, 4], [cx - 1, 5], [cx + 2, 3]]) {
        c.poly([[x - 1.5, t + 2], [x, t - h], [x + 1.5, t + 2]], '#6a4a9a');
        c.set(Math.round(x), Math.round(t - h + 2), '#9a7ad0');
      }
      eachBodyPixel(ctx, 1, (x, y) => { if (y > cy + ry * 0.45) mixAt(x, y, '#140c22', 0.35); });
      break;
    }
    case 'rainbow': {
      // soft bands of colour from top to bottom
      const h = (ry * 2) / RAINBOW.length;
      eachBodyPixel(ctx, 1, (x, y) => mixAt(x, y, RAINBOW[Math.min(RAINBOW.length - 1, Math.max(0, Math.floor((y - (cy - ry)) / h)))], 0.42));
      break;
    }
    case 'ancient': {
      // moss on the head and back, and glowing runes on the side
      const moss = (x, y) => insideBody(ctx, x, y, 0.95);
      c.ellipse(cx - 2, top + 1.5, 5, 1.8, '#6f9a4a', (nx, ny, d, x, y) => moss(x, y));
      c.ellipse(cx - rx * 0.6, cy - 1, 2.4, 2, '#6f9a4a', (nx, ny, d, x, y) => moss(x, y));
      for (const [x, y] of [[cx - 4, top + 1], [cx, top + 1], [cx - rx * 0.6, cy - 2]]) c.set(Math.round(x), Math.round(y), '#a8d070');
      const rx0 = Math.round(cx - rx * 0.45), ry0 = Math.round(cy + 1);
      for (const [dx, dy] of [[0, 0], [0, 1], [0, 2], [1, 2], [3, 0], [3, 1], [4, 1], [3, 2]]) {
        if (insideBody(ctx, rx0 + dx, ry0 + dy, 0.92)) c.set(rx0 + dx, ry0 + dy, RUNE);
      }
      break;
    }
    default: break;
  }
}

/** Rare-form sparkles drawn last. */
function drawRareTop(spec, ctx) {
  const { c, cx, top, rx } = ctx;
  if (spec.rare === 'crystal' || spec.rare === 'golden') {
    const col = spec.rare === 'crystal' ? '#ffffff' : '#fff6c8';
    for (const [x, y] of [[cx - rx - 1, top + 1], [cx + rx + 1, top + 4]]) {
      const X = Math.round(x), Y = Math.round(y);
      c.set(X, Y, col); c.set(X - 1, Y, withA(col)); c.set(X + 1, Y, withA(col)); c.set(X, Y - 1, withA(col)); c.set(X, Y + 1, withA(col));
    }
  }
}
const withA = (col) => `${col}99`;
const hexOf = ([r, g, b]) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;

/** Bushy white eyebrows for elders. */
function drawBrows(spec, ctx) {
  const { c, o, lying } = ctx;
  if (lying || (o.eyes ?? 'open') === 'sleep') return;
  const fx = ctx.fx, ey = ctx.ey;
  // white brows on dark fur, soft grey on light fur
  const [r, g, b] = rgba(ctx.P.body);
  const col = 0.3 * r + 0.59 * g + 0.11 * b > 185 ? '#8f8494' : WHITE;
  if (spec.eyes === 'cyclops') {
    c.hline(Math.round(fx) - 2, Math.round(fx) + 2, ey - 3, col);
    return;
  }
  const big = spec.eyes === 'big';
  const xs = big ? [Math.round(fx - 4), Math.round(fx + 2)] : [Math.round(fx - 3), Math.round(fx + 3)];
  for (const x of xs) c.hline(x - 1, x + (big ? 2 : 1), ey - (big ? 3 : 2), col);
}

function mix(a, b, t) {
  const A = rgba(a), B = rgba(b);
  const h = (v) => Math.round(v).toString(16).padStart(2, '0');
  return `#${h(A[0] + (B[0] - A[0]) * t)}${h(A[1] + (B[1] - A[1]) * t)}${h(A[2] + (B[2] - A[2]) * t)}`;
}

/**
 * The species spec for a growth stage and (adult/elder) evolution form. `stageDef.art` and
 * `formDef.art` come from src/data/evolution.json, so the art follows the game data.
 */
export function stageSpec(id, stageDef, formDef = null) {
  const base = SPECIES[id];
  const st = stageDef?.art ?? {};
  const fa = formDef?.art ?? {};
  const pal = { ...base.pal };
  const tintAll = (col, t) => { for (const k of Object.keys(pal)) pal[k] = mix(pal[k], col, t); };
  if (fa.tint) tintAll(fa.tint, fa.tintAmount ?? 0.2);
  if (st.elder) tintAll('#e6e0e8', 0.3);
  const size = base.size ?? { rx: 9, ry: 7.5 };
  return {
    ...base,
    pal,
    frame: stageDef?.frame ?? FRAME,
    size: { rx: size.rx + (st.rx ?? 0) + (fa.rx ?? 0), ry: size.ry + (st.ry ?? 0) + (fa.ry ?? 0) },
    legs: st.legs ?? 0,
    elder: !!st.elder,
    accessory: fa.accessory ?? null,
    accessoryColor: fa.accessoryColor,
    formMark: fa.mark ?? null,
    rare: fa.rare ?? null,
    glowEyes: fa.rare === 'shadow' ? '#ffe27a' : null,
  };
}

// ------------------------------------------------------------------ animations
/** Shared animation table. Row order here must match src/data/animation-sets.json. */
export const ANIMATIONS = {
  idle: [
    { bob: 0, tail: 0 }, { bob: 0, tail: 0.5 }, { bob: 0.5, sy: -0.5, sx: 0.5, tail: 1 },
    { bob: 0.5, sy: -0.5, sx: 0.5, tail: 1 }, { bob: 0, tail: 0.5 }, { bob: 0, tail: 0 },
  ],
  blink: [{ eyes: 'half' }, { eyes: 'closed' }, { eyes: 'half' }],
  // reach, weight down, pass - twice (a foot lands on frames 1 and 4)
  walk: [
    { feet: [2, -2], lift: [0, 0], bob: 0, tail: -0.5, wing: 0 },
    { feet: [1, -1], lift: [0, 0], bob: 0.5, sy: -0.5, tail: -0.2, wing: 0 },
    { feet: [-0.5, 0.5], lift: [0, -1.5], bob: -1, tail: 0.2, wing: 1 },
    { feet: [-2, 2], lift: [0, 0], bob: 0, tail: 0.5, wing: 0 },
    { feet: [-1, 1], lift: [0, 0], bob: 0.5, sy: -0.5, tail: 0.2, wing: 0 },
    { feet: [0.5, -0.5], lift: [-1.5, 0], bob: -1, tail: -0.2, wing: 1 },
  ],
  happy: [
    { bob: 1.5, sy: -1.5, sx: 1.5, eyes: 'happy', mouth: 'open', wing: 0 },
    { bob: -2, sy: 1, sx: -1, eyes: 'happy', mouth: 'open', tuck: true, ears: 'perk', wing: 1 },
    { bob: -5, sy: 0.5, sx: -0.5, eyes: 'happy', mouth: 'open', tuck: true, ears: 'perk', tail: 1, wing: 1 },
    { bob: -4, eyes: 'happy', mouth: 'open', tuck: true, tail: 0.5, wing: 0 },
    { bob: 1, sy: -1.5, sx: 1.5, eyes: 'happy', mouth: 'smile', wing: 0 },
    { bob: 0, eyes: 'happy', mouth: 'smile' },
  ],
  sleep: [
    { pose: 'lie', eyes: 'sleep', mouth: 'none', ears: 'down', wing: 0 },
    { pose: 'lie', eyes: 'sleep', mouth: 'none', ears: 'down', sy: 0.25, sx: 0.15, tail: 0.5, wing: 0 },
    { pose: 'lie', eyes: 'sleep', mouth: 'none', ears: 'down', sy: 0.5, sx: 0.3, tail: 1, wing: 0 },
  ],
  look: [
    { look: -1, ears: 'perk', mouth: 'flat' }, { look: -1, ears: 'perk', mouth: 'flat', eyes: 'half' },
    { look: 0, mouth: 'flat' }, { look: 1, ears: 'perk', mouth: 'flat' },
  ],
  sad: [
    { eyes: 'sad', mouth: 'frown', ears: 'down', bob: 0.5, sy: -0.5, wing: 0 },
    { eyes: 'sad', mouth: 'frown', ears: 'down', bob: 1, sy: -1, sx: 0.5, wing: 0 },
    { eyes: 'closed', mouth: 'frown', ears: 'down', bob: 1, sy: -1, sx: 0.5, wing: 0 },
  ],
  // head down at the bowl, chomping
  eat: [
    { bob: 1.5, sy: -1.5, sx: 1, look: 1, eyes: 'closed', mouth: 'open', tuck: true },
    { bob: 2, sy: -2, sx: 1.5, look: 1, eyes: 'happy', mouth: 'smile', tuck: true },
    { bob: 1.5, sy: -1.5, sx: 1, look: 1, eyes: 'closed', mouth: 'open', tuck: true, tail: 0.5 },
    { bob: 1, sy: -1, sx: 0.5, look: 1, eyes: 'happy', mouth: 'smile', tuck: true, tail: 1 },
  ],
  // ---- Phase 8
  // on its haunches, tail swishing
  sit: [
    { pose: 'sit', tail: 0 }, { pose: 'sit', tail: 0.6, sy: -0.3 }, { pose: 'sit', tail: 1.2, sy: -0.5, sx: 0.3 }, { pose: 'sit', tail: 0.4, eyes: 'closed' },
  ],
  // licking a paw and rubbing it over the face
  groom: [
    { pose: 'sit', paw: [-2.5, 2.5], eyes: 'closed', mouth: 'lick', look: 1 },
    { pose: 'sit', paw: [-2.5, 1.5], eyes: 'closed', mouth: 'lick', look: 1, sy: -0.4 },
    { pose: 'sit', paw: [-1.5, -1], eyes: 'closed', mouth: 'smile', look: 0.5, ears: 'down', tail: 0.5 },
    { pose: 'sit', paw: [-2.5, -3], eyes: 'closed', mouth: 'smile', look: 0, ears: 'down', tail: 0.5 },
  ],
  // a long, low stretch with a yawn, then up on the toes
  stretch: [
    { bob: 1, sy: -1, sx: 1, eyes: 'closed', mouth: 'flat', tail: 0.5 },
    { bob: 1.5, sy: -2, sx: 2, feet: [-1.5, 2.5], eyes: 'closed', mouth: 'yawn', ears: 'down', tail: 1.2, look: 1 },
    { bob: 1.5, sy: -2.5, sx: 2.5, feet: [-2, 3], eyes: 'closed', mouth: 'yawn', ears: 'down', tail: 1.6, look: 1 },
    { bob: -1, sy: 1.2, sx: -1, eyes: 'closed', mouth: 'yawn', ears: 'perk', tail: 0, wing: 1 },
    { bob: 0, sy: 0.5, sx: -0.5, eyes: 'closed', mouth: 'open', tail: 0.3 },
    { eyes: 'half', mouth: 'smile' },
  ],
  // crouch, wiggle, leap
  pounce: [
    { bob: 1.5, sy: -2, sx: 1.5, look: 1, ears: 'down', mouth: 'flat', tail: 1.2, feet: [-1, 1], wing: 0 },
    { bob: 1.5, sy: -2, sx: 1.5, look: 1, ears: 'down', mouth: 'flat', tail: -0.6, feet: [-1.5, 1], wing: 0 },
    { bob: -2.5, sy: -0.5, sx: 1.5, look: 1, ears: 'perk', mouth: 'open', tail: 0, feet: [-2.5, 2.5], lift: [0, -2.5], wing: 1 },
    { bob: -3.5, sy: -0.5, sx: 1, look: 1, ears: 'perk', mouth: 'open', tail: 1, feet: [-1.5, 3], lift: [-3, -3], wing: 1 },
    { bob: 1.5, sy: -1.5, sx: 1.5, look: 1, eyes: 'happy', mouth: 'smile', feet: [-0.5, 2], wing: 0 },
  ],
  // hello!
  wave: [
    { paw: [0, -0.5], eyes: 'happy', mouth: 'smile', tail: 0.5 },
    { paw: [1.5, -3.5], eyes: 'happy', mouth: 'open', ears: 'perk', tail: 1, bob: -0.5 },
    { paw: [0, -5], eyes: 'happy', mouth: 'open', ears: 'perk', tail: 0.3, bob: -0.5 },
  ],
  // side to side on the beat
  dance: [
    { look: -1, feet: [-0.5, 0], lift: [0, -2], bob: 0, sx: 0.5, eyes: 'happy', mouth: 'open', tail: -0.8, wing: 1 },
    { look: -1, bob: 1, sy: -1, sx: 1, eyes: 'happy', mouth: 'smile', tail: -0.3, wing: 0 },
    { look: 0, bob: -1.5, sy: 0.5, sx: -0.5, eyes: 'happy', mouth: 'open', ears: 'perk', tail: 0.3, wing: 1 },
    { look: 1, feet: [0, 0.5], lift: [-2, 0], bob: 0, sx: 0.5, eyes: 'happy', mouth: 'open', tail: 0.8, wing: 1 },
    { look: 1, bob: 1, sy: -1, sx: 1, eyes: 'happy', mouth: 'smile', tail: 1.2, wing: 0 },
    { look: 0, bob: -1.5, sy: 0.5, sx: -0.5, eyes: 'happy', mouth: 'open', ears: 'perk', tail: 0.5, wing: 1 },
  ],
  // water flies everywhere
  shake: [
    { look: -2, sx: 1, sy: -0.5, bob: 0.5, eyes: 'closed', mouth: 'flat', ears: 'down', tail: -1, wing: 1 },
    { look: 2, sx: 1, sy: -0.5, bob: 0.5, eyes: 'closed', mouth: 'flat', ears: 'perk', tail: 1.5, wing: 0 },
    { eyes: 'happy', mouth: 'smile' },
  ],
  // ah... ah... choo!
  sneeze: [
    { eyes: 'half', mouth: 'flat' },
    { eyes: 'closed', mouth: 'open', look: -1, bob: -1, sy: 0.5, ears: 'perk' },
    { eyes: 'closed', mouth: 'open', look: 2, bob: 1.5, sy: -1.5, sx: 1.5, ears: 'down', tail: 1 },
    { eyes: 'half', mouth: 'frown', bob: 0.5, sy: -0.5 },
  ],
  // ---- 1.9.0 (room activities): two more ways to sleep, and swimming
  // curled up in a tight ball, nose under the tail
  sleep_curl: [
    { pose: 'lie', eyes: 'sleep', mouth: 'none', ears: 'down', sx: -2.5, sy: 1.2, look: -1.5, tail: 1.6, wing: 0 },
    { pose: 'lie', eyes: 'sleep', mouth: 'none', ears: 'down', sx: -2.3, sy: 1.4, look: -1.5, tail: 1.8, wing: 0 },
    { pose: 'lie', eyes: 'sleep', mouth: 'none', ears: 'down', sx: -2.1, sy: 1.6, look: -1.5, tail: 2, wing: 0 },
  ],
  // flat out with the paws spread and the mouth open: snoring
  sleep_sprawl: [
    { pose: 'lie', eyes: 'sleep', mouth: 'open', ears: 'down', sx: 2.5, sy: -1.2, feet: [-3, 3], tail: 1.2, wing: 1, look: 1 },
    { pose: 'lie', eyes: 'sleep', mouth: 'open', ears: 'down', sx: 2.8, sy: -1, feet: [-3, 3], tail: 1.4, wing: 1, look: 1 },
    { pose: 'lie', eyes: 'sleep', mouth: 'flat', ears: 'down', sx: 2.6, sy: -1.3, feet: [-3, 3], tail: 1, wing: 1, look: 1 },
  ],
  // low in the water, paddling (the water hides the lower half in the game)
  swim: [
    { pose: 'lie', eyes: 'happy', mouth: 'smile', ears: 'perk', feet: [2, -2], bob: 0, tail: 0.5, wing: 1, look: 1 },
    { pose: 'lie', eyes: 'happy', mouth: 'smile', ears: 'perk', feet: [0, 0], bob: 0.5, tail: 1, wing: 0, look: 1 },
    { pose: 'lie', eyes: 'open', mouth: 'open', ears: 'perk', feet: [-2, 2], bob: 0, tail: 0.5, wing: 1, look: 1 },
    { pose: 'lie', eyes: 'happy', mouth: 'smile', ears: 'perk', feet: [0, 0], bob: -0.5, tail: 0, wing: 0, look: 1 },
  ],
};

/** Slimes have no feet: they squash-and-stretch to move. */
const SLIME_WALK = [
  { sx: 0.6, sy: -0.6 }, { sx: 1.6, sy: -1.6 }, { sx: -0.6, sy: 1, bob: -0.5 },
  { sx: -0.8, sy: 1, bob: -2 }, { sx: 1.4, sy: -1.4 }, { sx: 0, sy: 0 },
];

export function buildCreatureSheet(id, stageDef = null, formDef = null) {
  if (!SPECIES[id]) throw new Error(`Unknown species '${id}'`);
  const spec = stageDef ? stageSpec(id, stageDef, formDef) : SPECIES[id];
  const rows = Object.entries(ANIMATIONS).map(([name, frames]) => {
    const list = spec.slime && name === 'walk' ? SLIME_WALK : frames;
    return list.map((f) => drawCreatureFrame(spec, f));
  });
  const out = sheet(rows, spec.frame ?? FRAME, spec.frame ?? FRAME, 8);
  out.anchors = rows.map((row) => row.map((c) => c.anchor)); // see generate-assets.mjs
  out.pal = spec.pal;
  return out;
}

/** 64x64 app icon: the starter creature on a hill at dusk. The edges are safe to crop (round icons). */
export function buildAppIcon() {
  const out = new PixelCanvas(64, 64);
  const sky = ['#2c2145', '#3f2b5c', '#5f3b74', '#8a4f84', '#c06a86', '#ee9a86'];
  out.rect(0, 0, 64, 64, sky[0]);
  sky.forEach((c, i) => out.rect(0, i * 8, 64, 64 - i * 8, c));
  for (const [x, y] of [[9, 9], [52, 6], [44, 17], [17, 19], [31, 5], [57, 25], [6, 30]]) out.set(x, y, '#fff3c4');
  out.ellipse(32, 62, 46, 18, '#3c7a52');
  out.ellipse(32, 64, 46, 18, '#58a866');
  const pet = drawCreatureFrame(SPECIES.mochi_kit, { eyes: 'happy' });
  out.ellipse(32, 52, 13, 3, '#3c7a52');
  const big = pet.scaled(pet.width <= 32 ? 2 : 1);
  // centre the drawn part of the frame
  let x0 = big.width, x1 = 0, y1 = 0;
  for (let y = 0; y < big.height; y++) for (let x = 0; x < big.width; x++) if (big.get(x, y)[3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  out.blit(big, Math.round(32 - (x0 + x1 + 1) / 2), 52 - y1);
  return out;
}

/** 16x16 favicon: the starter creature's face. */
export function buildFavicon() {
  const full = drawCreatureFrame(SPECIES.mochi_kit, { eyes: 'happy' });
  const out = new PixelCanvas(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) out.set(x, y, full.get(x + 8, y + 9), true);
  return out;
}
