import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import rawCreatures from '../src/data/creatures.json' with { type: 'json' };
import animationSets from '../src/data/animation-sets.json' with { type: 'json' };
import evolution from '../src/data/evolution.json' with { type: 'json' };
import { resolveCreatures } from '../src/data/resolve.js';
import { mudPixels, MUD_ROWS } from '../src/systems/MudSheets.js';

/** The generated sheets are RGBA PNGs without row filters (tools/lib/png.mjs). */
function readPNG(file) {
  const buf = fs.readFileSync(file);
  const width = buf.readUInt32BE(16), height = buf.readUInt32BE(20);
  const parts = [];
  for (let at = 8; at < buf.length;) {
    const len = buf.readUInt32BE(at), type = buf.toString('ascii', at + 4, at + 8);
    if (type === 'IDAT') parts.push(buf.subarray(at + 8, at + 8 + len));
    at += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(parts));
  const stride = width * 4;
  const rgba = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    assert.equal(raw[y * (stride + 1)], 0, 'unfiltered rows');
    raw.copy(rgba, y * stride, y * (stride + 1) + 1, (y + 1) * (stride + 1));
  }
  return { width, height, rgba };
}

const creatures = resolveCreatures(rawCreatures, animationSets, evolution);
const dark = (p) => p[0] + p[1] + p[2] < 150;

test('mud stays on the paws and the bottom of the body, away from eyes and mouths, on every frame', () => {
  let frames = 0, muddy = 0;
  const seen = new Set();
  for (const creature of Object.values(creatures)) {
    for (const def of Object.values(creature.sprites)) {
      if (seen.has(def.url)) continue;
      seen.add(def.url);
      const png = readPNG(new URL(`../public/${def.url}`, import.meta.url));
      const { frameWidth: fw, frameHeight: fh } = def;
      for (let fy = 0; fy + fh <= png.height; fy += fh) {
        for (let fx = 0; fx + fw <= png.width; fx += fw) {
          const pixelAt = (x, y) => {
            if (x < 0 || y < 0 || x >= fw || y >= fh) return null;
            const i = ((fy + y) * png.width + fx + x) * 4;
            return [png.rgba[i], png.rgba[i + 1], png.rgba[i + 2], png.rgba[i + 3]];
          };
          let bottom = -1;
          for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) if (pixelAt(x, y)[3]) bottom = y;
          if (bottom < 0) continue;
          frames += 1;
          const one = mudPixels(pixelAt, fw, fh, 1), two = mudPixels(pixelAt, fw, fh, 2);
          if (one.length) muddy += 1;
          const key = ([x, y]) => `${x},${y}`;
          const twoKeys = new Set(two.map(key));
          assert.ok(one.every((p) => twoKeys.has(key(p))), `${def.url}: filthy has all the mud of grubby`);
          for (const [x, y] of two) {
            const where = `${def.url} frame at ${fx},${fy}: ${x},${y}`;
            const p = pixelAt(x, y);
            assert.ok(p[3] && !dark(p), `${where} on the body, not on a line`);
            assert.ok(y > bottom - MUD_ROWS, `${where} low on the body`);
            // a dark pixel inside the body above the feet is an eye or a mouth: no mud next to it
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                const q = pixelAt(x + dx, y + dy);
                const inside = [[-1, 0], [1, 0], [0, -1], [0, 1]].every(([ax, ay]) => pixelAt(x + dx + ax, y + dy + ay)?.[3]);
                assert.ok(!(q?.[3] && dark(q) && inside && y + dy < bottom - 2), `${where} next to a face line`);
              }
            }
          }
        }
      }
    }
  }
  assert.ok(frames > 1000, `checked ${frames} frames`);
  assert.ok(muddy / frames > 0.9, `${muddy} of ${frames} frames show mud`);
});
