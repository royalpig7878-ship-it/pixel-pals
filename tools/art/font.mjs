// 5x7 pixel font (with 1-row descenders) baked into an AngelCode BMFont (XML) atlas.
// Each glyph is a list of rows; each row is a 5-bit number, bit 4 = leftmost column.
import { PixelCanvas } from '../lib/canvas.mjs';

const G = {
  A: '0E 11 11 1F 11 11 11', B: '1E 11 11 1E 11 11 1E', C: '0E 11 10 10 10 11 0E',
  D: '1E 11 11 11 11 11 1E', E: '1F 10 10 1E 10 10 1F', F: '1F 10 10 1E 10 10 10',
  G: '0E 11 10 17 11 11 0F', H: '11 11 11 1F 11 11 11', I: '0E 04 04 04 04 04 0E',
  J: '07 02 02 02 02 12 0C', K: '11 12 14 18 14 12 11', L: '10 10 10 10 10 10 1F',
  M: '11 1B 15 15 11 11 11', N: '11 11 19 15 13 11 11', O: '0E 11 11 11 11 11 0E',
  P: '1E 11 11 1E 10 10 10', Q: '0E 11 11 11 15 12 0D', R: '1E 11 11 1E 14 12 11',
  S: '0F 10 10 0E 01 01 1E', T: '1F 04 04 04 04 04 04', U: '11 11 11 11 11 11 0E',
  V: '11 11 11 11 11 0A 04', W: '11 11 11 15 15 15 0A', X: '11 11 0A 04 0A 11 11',
  Y: '11 11 0A 04 04 04 04', Z: '1F 01 02 04 08 10 1F',
  a: '00 00 0E 01 0F 11 0F', b: '10 10 16 19 11 11 1E', c: '00 00 0E 10 10 11 0E',
  d: '01 01 0D 13 11 11 0F', e: '00 00 0E 11 1F 10 0E', f: '06 09 08 1C 08 08 08',
  g: '00 00 0F 11 11 0F 01 0E', h: '10 10 16 19 11 11 11', i: '04 00 0C 04 04 04 0E',
  j: '02 00 06 02 02 02 12 0C', k: '10 10 12 14 18 14 12', l: '0C 04 04 04 04 04 0E',
  m: '00 00 1A 15 15 11 11', n: '00 00 16 19 11 11 11', o: '00 00 0E 11 11 11 0E',
  p: '00 00 1E 11 11 1E 10 10', q: '00 00 0F 11 11 0F 01 01', r: '00 00 16 19 10 10 10',
  s: '00 00 0F 10 0E 01 1E', t: '08 08 1C 08 08 09 06', u: '00 00 11 11 11 13 0D',
  v: '00 00 11 11 11 0A 04', w: '00 00 11 11 15 15 0A', x: '00 00 11 0A 04 0A 11',
  y: '00 00 11 11 11 0F 01 0E', z: '00 00 1F 02 04 08 1F',
  0: '0E 11 13 15 19 11 0E', 1: '04 0C 04 04 04 04 0E', 2: '0E 11 01 02 04 08 1F',
  3: '1F 02 04 02 01 11 0E', 4: '02 06 0A 12 1F 02 02', 5: '1F 10 1E 01 01 11 0E',
  6: '06 08 10 1E 11 11 0E', 7: '1F 01 02 04 08 08 08', 8: '0E 11 11 0E 11 11 0E',
  9: '0E 11 11 0F 01 02 0C',
  '!': '04 04 04 04 04 00 04', '"': '0A 0A 00 00 00 00 00', '#': '0A 0A 1F 0A 1F 0A 0A',
  $: '04 0F 14 0E 05 1E 04', '%': '18 19 02 04 08 13 03', '&': '0C 12 14 08 15 12 0D',
  "'": '04 04 00 00 00 00 00', '(': '02 04 08 08 08 04 02', ')': '08 04 02 02 02 04 08',
  '*': '00 04 15 0E 15 04 00', '+': '00 04 04 1F 04 04 00', ',': '00 00 00 00 0C 04 08',
  '-': '00 00 00 1F 00 00 00', '.': '00 00 00 00 00 0C 0C', '/': '00 01 02 04 08 10 00',
  ':': '00 0C 0C 00 0C 0C 00', ';': '00 0C 0C 00 0C 04 08', '<': '02 04 08 10 08 04 02',
  '=': '00 00 1F 00 1F 00 00', '>': '08 04 02 01 02 04 08', '?': '0E 11 01 02 04 00 04',
  '@': '0E 11 01 0D 15 15 0E', '[': '0E 08 08 08 08 08 0E', '\\': '00 10 08 04 02 01 00',
  ']': '0E 02 02 02 02 02 0E', '^': '04 0A 11 00 00 00 00', _: '00 00 00 00 00 00 1F',
  '`': '08 04 00 00 00 00 00', '{': '02 04 04 08 04 04 02', '|': '04 04 04 04 04 04 04',
  '}': '08 04 04 02 04 04 08', '~': '00 00 08 15 02 00 00',
};

// Custom symbol glyphs mapped onto unused code points (used inline in UI strings).
const SYMBOLS = {
  '♥': '00 0A 1F 1F 0E 04 00', // ♥ heart
  '•': '00 00 0E 0E 0E 00 00', // • bullet
  '▶': '08 0C 0E 0F 0E 0C 08', // ▶ arrow right
  '◀': '02 06 0E 1E 0E 06 02', // ◀ arrow left
};

export const CELL_H = 8;
export const LINE_HEIGHT = 10;

function glyphRows(spec) {
  return spec.split(' ').map((h) => parseInt(h, 16));
}

/** Build atlas + BMFont XML. Returns {png: PixelCanvas per colour, xml}. */
export function buildFont(colours, { face = 'pixel', file = 'pixel.png' } = {}) {
  const glyphs = { ...G, ...SYMBOLS };
  const entries = [];
  for (const [ch, spec] of Object.entries(glyphs)) {
    const rows = glyphRows(spec);
    let minCol = 5, maxCol = -1;
    rows.forEach((r) => {
      for (let c = 0; c < 5; c++) if (r & (1 << (4 - c))) { minCol = Math.min(minCol, c); maxCol = Math.max(maxCol, c); }
    });
    entries.push({ ch, code: ch.codePointAt(0), rows, minCol, width: maxCol - minCol + 1 });
  }
  entries.push({ ch: ' ', code: 32, rows: [], minCol: 0, width: 0, advance: 4 });

  const perRow = 16;
  const cellW = 6;
  const atlasW = perRow * cellW;
  const atlasH = Math.ceil(entries.length / perRow) * (CELL_H + 1);
  const canvases = colours.map(() => new PixelCanvas(atlasW, atlasH));

  const chars = entries.map((e, i) => {
    const ax = (i % perRow) * cellW;
    const ay = Math.floor(i / perRow) * (CELL_H + 1);
    e.rows.forEach((r, y) => {
      for (let c = 0; c < 5; c++) {
        if (r & (1 << (4 - c))) canvases.forEach((cv, ci) => cv.set(ax + c - e.minCol, ay + y, colours[ci]));
      }
    });
    const width = Math.max(e.width, 1);
    const advance = e.advance ?? e.width + 1;
    return `    <char id="${e.code}" x="${ax}" y="${ay}" width="${width}" height="${CELL_H}" xoffset="0" yoffset="0" xadvance="${advance}" page="0" chnl="15"/>`;
  });

  const xml = `<?xml version="1.0"?>
<font>
  <info face="${face}" size="${CELL_H}" bold="0" italic="0" charset="" unicode="1" stretchH="100" smooth="0" aa="1" padding="0,0,0,0" spacing="1,1"/>
  <common lineHeight="${LINE_HEIGHT}" base="7" scaleW="${atlasW}" scaleH="${atlasH}" pages="1" packed="0"/>
  <pages>
    <page id="0" file="${file}"/>
  </pages>
  <chars count="${entries.length}">
${chars.join('\n')}
  </chars>
</font>
`;
  return { canvases, xml, glyphs };
}

/** Render a string with the font into a canvas at an integer scale (used for the logo). */
export function renderText(text, colourFn, scale = 1) {
  const glyphs = { ...G, ...SYMBOLS };
  const metrics = [...text].map((ch) => {
    if (ch === ' ') return { rows: [], minCol: 0, width: 3 };
    const rows = glyphRows(glyphs[ch]);
    let minCol = 5, maxCol = -1;
    rows.forEach((r) => {
      for (let c = 0; c < 5; c++) if (r & (1 << (4 - c))) { minCol = Math.min(minCol, c); maxCol = Math.max(maxCol, c); }
    });
    return { rows, minCol, width: maxCol - minCol + 1 };
  });
  const width = metrics.reduce((s, m) => s + m.width + 1, -1);
  const out = new PixelCanvas(width * scale, CELL_H * scale);
  let x = 0;
  for (const m of metrics) {
    m.rows.forEach((r, y) => {
      for (let c = 0; c < 5; c++) {
        if (!(r & (1 << (4 - c)))) continue;
        for (let sy = 0; sy < scale; sy++)
          for (let sx = 0; sx < scale; sx++) {
            const px = (x + c - m.minCol) * scale + sx;
            const py = y * scale + sy;
            out.set(px, py, colourFn(px, py, out.width, out.height));
          }
      }
    });
    x += m.width + 1;
  }
  return out;
}
