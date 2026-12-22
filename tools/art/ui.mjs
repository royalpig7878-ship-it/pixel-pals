// UI art: need icons, emote bubbles, particles, 9-slice panels/buttons, logo.
import { PixelCanvas, sheet } from '../lib/canvas.mjs';
import { INK, INK_SOFT, NIGHT, CREAM, ROSE, GOLD, MINT, SKY, RED, PLUM, PEACH, WHITE, LEAF, WOOD } from './palette.mjs';
import { renderText } from './font.mjs';

// ------------------------------------------------------------ need icons (10x10)
const ICONS = {
  hunger: {
    rows: [
      '....k.kk..',
      '...kbkgk..',
      '.kkkbkkkk.',
      'klrrkrrrrk',
      'klrrrrrrrk',
      'krrrrrrrdk',
      'krrrrrrrdk',
      '.krrrrrdk.',
      '..kkkkkk..',
    ],
    pal: { k: INK, b: '#7a4428', g: LEAF.base, r: RED.base, l: RED.hi, d: RED.shade },
  },
  happiness: {
    rows: [
      '..kkkkk...',
      '.kllyyyk..',
      'klykyykyk.',
      'kyykyykyk.',
      'kyyyyyyyk.',
      'kykyyykok.',
      'kyykkkyok.',
      '.kyyyyok..',
      '..kkkkk...',
    ],
    pal: { k: INK, y: GOLD.base, l: GOLD.hi, o: GOLD.shade },
  },
  energy: {
    rows: [
      '....kkkk..',
      '...kyyyk..',
      '...kyyk...',
      '..kyyk....',
      '.kyyyyyk..',
      '.kkkyyk...',
      '...kyk....',
      '..kyk.....',
      '..kk......',
    ],
    pal: { k: INK, y: GOLD.base },
  },
  hygiene: {
    rows: [
      '....k.....',
      '...kbk....',
      '...kbk....',
      '..kbbbk...',
      '.kblbbbk..',
      '.klbbbbk..',
      'kblbbbbdk.',
      'kbbbbbbdk.',
      '.kbbbddk..',
      '..kkkkk...',
    ],
    pal: { k: INK, b: SKY.base, l: SKY.hi, d: SKY.shade },
  },
  health: {
    rows: [
      '..kkkkk...',
      '..klggk...',
      'kkklggkkk.',
      'kllllgggk.',
      'klggggggk.',
      'kgggggddk.',
      'kkkggdkkk.',
      '..kgddk...',
      '..kkkkk...',
    ],
    pal: { k: INK, g: MINT.base, l: MINT.hi, d: MINT.shade },
  },
  affection: {
    rows: [
      '.kk...kk..',
      'krrk.krrk.',
      'kpprkrrrk.',
      'kprrrrrrk.',
      '.krrrrrk..',
      '..krrrk...',
      '...krk....',
      '....k.....',
    ],
    pal: { k: INK, r: ROSE.base, p: ROSE.hi },
  },
  menu: {
    rows: [
      '..........',
      'kkkkkkkk..',
      'kwwwwwwk..',
      'kkkkkkkk..',
      'kwwwwwwk..',
      'kkkkkkkk..',
      'kwwwwwwk..',
      'kkkkkkkk..',
    ],
    pal: { k: INK, w: WHITE },
  },
  coin: {
    rows: [
      '..kkkkk...',
      '.kyyyyyk..',
      'kylyoyyok.',
      'kylyoyyok.',
      'kyyyoyyok.',
      'kyyyoyyok.',
      'kyyyyyyok.',
      '.kooooook.',
      '..kkkkk...',
    ],
    pal: { k: INK, y: GOLD.base, l: GOLD.hi, o: GOLD.shade },
  },
  star: {
    rows: [
      '....k.....',
      '...kyk....',
      'kkkkyykkk.',
      'kyyyyyyyk.',
      '.kyyyyyk..',
      '..kyyyyk..',
      '.kyykyyyk.',
      '.kkk.kkkk.',
    ],
    pal: { k: INK, y: GOLD.base },
  },
  home: {
    rows: [
      '....kk....',
      '...kwwk...',
      '..kwwwwk..',
      '.kwwwwwwk.',
      'kkwwwwwwkk',
      '.kwwkkwwk.',
      '.kwwkdwwk.',
      '.kkkkkkkk.',
    ],
    pal: { k: INK, w: CREAM.base, d: GOLD.base },
  },
  paw: {
    rows: [
      '.kk...kk..',
      'kppk.kppk.',
      '.kk.k.kk..',
      '...kpk....',
      '.kkkkkkk..',
      'kpppppppk.',
      'kpppppppk.',
      '.kpppppk..',
      '..kkkkk...',
    ],
    pal: { k: INK, p: ROSE.hi },
  },
  // pet journal (Phase 5)
  book: {
    rows: [
      'kkkkkkkk..',
      'krrrrrrwk.',
      'krllrrrwk.',
      'krrrrrrwk.',
      'krrhhrrwk.',
      'krrrrrrwk.',
      'krrrrrrwk.',
      'kkkkkkkwk.',
      '.kwwwwwwk.',
      '..kkkkkkk.',
    ],
    pal: { k: INK, r: PEACH.shade, l: PEACH.hi, h: ROSE.hi, w: WHITE },
  },
  // Phase 6: bag (inventory), shop stall, trophy (achievements), task scroll (daily tasks)
  bag: {
    rows: [
      '...kkkk...',
      '..k....k..',
      '.kkkkkkkk.',
      'kbbbbbbbbk',
      'kblbbbbbdk',
      'kbbbkkbbdk',
      'kbbbkybbdk',
      'kbbbbbbbdk',
      '.kkkkkkkk.',
    ],
    pal: { k: INK, b: WOOD.light, l: WOOD.hi, d: WOOD.mid, y: GOLD.base },
  },
  shop: {
    rows: [
      'kkkkkkkkkk',
      'krrwwrrwwk',
      'krrwwrrwwk',
      'kkkkkkkkkk',
      '.kccccccck',
      '.kcgcrrcck',
      '.kcgcrrcck',
      '.kddddddk.',
      '.kkkkkkkk.',
    ],
    pal: { k: INK, r: ROSE.base, w: WHITE, c: CREAM.base, g: LEAF.hi, d: WOOD.mid },
  },
  trophy: {
    rows: [
      'kkkkkkkkk.',
      'kylyyyyok.',
      'kylyyyyok.',
      '.kyyyyok..',
      '..kyyok...',
      '...kok....',
      '..kkkkk...',
      '..kdddk...',
      '..kkkkk...',
    ],
    pal: { k: INK, y: GOLD.base, l: GOLD.hi, o: GOLD.shade, d: WOOD.mid },
  },
  scroll: {
    rows: [
      '.kkkkkkk..',
      'kcccccccck',
      '.kcggcggk.',
      '.kccccccck',
      '.kcggcgk..',
      '.kccccccck',
      '.kcgggck..',
      'kccccccck.',
      '.kkkkkkk..',
    ],
    pal: { k: INK, c: CREAM.base, g: WOOD.mid },
  },
  // decorate mode (Phase 7)
  brush: {
    rows: [
      '........kk',
      '.......kwk',
      '......kwk.',
      '.....kwk..',
      '....kgk...',
      '..kkgk....',
      '.krrk.....',
      'krrrk.....',
      'krrk......',
      'kkk.......',
    ],
    pal: { k: INK, w: WOOD.light, g: GOLD.base, r: ROSE.base },
  },
  box: {
    rows: [
      '..........',
      'kkkkkkkkkk',
      'kllllllllk',
      'kkkkkkkkkk',
      '.kwwggwwk.',
      '.kwwggwwk.',
      '.kwwwwwwk.',
      '.kwwwwwwk.',
      '.kkkkkkkk.',
    ],
    pal: { k: INK, l: WOOD.hi, w: WOOD.light, g: GOLD.base },
  },
  // journal, photos and settings (Phase 8)
  egg: {
    rows: ['...kkk....', '..kwwwk...', '.kwwwwwk..', '.kwpwwwk..', 'kwwwwwpwk.', 'kwwpwwwwk.', 'kwwwwpwsk.', '.kwwwwsk..', '..kkkkk...'],
    pal: { k: INK, w: CREAM.hi, p: ROSE.base, s: CREAM.shade },
  },
  cake: {
    rows: ['....y.....', '....r.....', '....r.....', '.kkkkkkk..', 'kpppppppk.', 'kpwpwpwpk.', 'kcccccccck', 'krrrrrrrrk', 'kcccccccck', '.kkkkkkkk.'],
    pal: { k: INK, y: GOLD.base, r: RED.base, p: ROSE.hi, w: WHITE, c: CREAM.base },
  },
  camera: {
    rows: ['..........', '...kkkk...', 'kkkgggkkkk', 'kgggkkgggk', 'kggkbbkgyk', 'kgkblbbkgk', 'kgkbbbbkgk', 'kggkbbkggk', 'kkkkkkkkkk'],
    pal: { k: INK, g: PLUM.hi, b: SKY.base, l: '#ffffff', y: GOLD.base },
  },
  gear: {
    rows: ['...kkkk...', '.kkksskkk.', '.ksssssssk', 'kksskkssk.', 'kssk..kssk', 'kssk..kssk', 'kksskkssk.', '.kssssssk.', '.kkksskkk.', '...kkkk...'],
    pal: { k: INK, s: '#b8acbd' },
  },
  game: {
    rows: ['..........', '.kkkkkkkk.', 'kggggggggk', 'kgwggggrgk', 'kwwwggyggk', 'kgwggggbgk', 'kgggkkgggk', 'kggk..kggk', '.kk....kk.'],
    pal: { k: INK, g: PLUM.base, w: WHITE, r: RED.base, y: GOLD.base, b: SKY.base },
  },
  leaf: {
    rows: ['......kkkk', '...kkklllk', '..kllllhlk', '.klllhhllk', '.kllhllllk', 'kllhllllk.', 'klhllllk..', '.kllkkk...', 'ksk.......', 'kk........'],
    pal: { k: INK, l: LEAF.base, h: LEAF.hi, s: WOOD.mid },
  },
  sick: {
    rows: ['.......kk.', '......kwrk', '.....kwrk.', '....kwrk..', '...kwrk...', '..kwrk....', '.krrk.....', 'krrrk.....', 'krrk......', '.kk.......'],
    pal: { k: INK, w: WHITE, r: RED.base },
  },
  grow: {
    rows: ['....kk....', '...kggk...', '..kglggk..', '.kglgggsk.', 'kkkkggkkkk', '...kggk...', '...kggk...', '...kssk...', '...kkkk...'],
    pal: { k: INK, g: MINT.base, l: MINT.hi, s: MINT.shade },
  },
  bath: {
    rows: ['..kk..k...', '.kwbkkwk..', '.kbbk.k...', '..kk......', 'kkkkkkkkkk', 'kwwwwwwwsk', 'kwwwwwwwsk', '.kwwwwwsk.', '..kkkkkk..', '..k....k..'],
    pal: { k: INK, w: WHITE, b: SKY.hi, s: SKY.hi },
  },
  hat: {
    rows: ['..........', '..kkkkk...', '..kpppk...', '..kpppk...', '..kpppk...', '..kyyyk...', 'kkkpppkkk.', 'kppppppsk.', '.kkkkkkk..'],
    pal: { k: INK, p: PLUM.base, y: GOLD.base, s: PLUM.hi },
  },
  gem: {
    rows: ['..........', '.kkkkkkkk.', 'kllbblbbdk', 'klbbbbbbdk', '.kbbbbbdk.', '..kbbbdk..', '...kbdk...', '....kk....'],
    pal: { k: INK, b: SKY.base, l: '#ffffff', d: SKY.shade },
  },
};
export const ICON_ORDER = Object.keys(ICONS);

export function buildIcons() {
  const frames = ICON_ORDER.map((key) => {
    const c = new PixelCanvas(10, 10);
    const { rows, pal } = ICONS[key];
    c.map(rows, pal, 0, Math.floor((10 - rows.length) / 2));
    return c;
  });
  return sheet([frames], 10, 10);
}

// ------------------------------------------------------------ emote bubbles (16x16)
const SYMBOL_MAPS = {
  heart: { rows: ['.rr.rr.', 'rprrrrr', 'rprrrrr', '.rrrrr.', '..rrr..', '...r...'], pal: { r: ROSE.base, p: ROSE.hi } },
  sleep: {
    rows: ['.....zzz', '......z.', '.....zzz', 'zzzzz...', '...z....', '..z.....', '.z......', 'zzzzz...'],
    pal: { z: PLUM.base },
  },
  exclaim: { rows: ['.oo.', '.oo.', '.oo.', '.oo.', '.oo.', '....', '.oo.'], pal: { o: PEACH.shade } },
  question: { rows: ['.qqq.', 'q...q', '....q', '...q.', '..q..', '.....', '..q..'], pal: { q: SKY.shade } },
  note: { rows: ['..nnn.', '..n.nn', '..n..n', '..n...', 'nnn...', 'nnn...', '.n....'], pal: { n: MINT.shade } },
  dots: { rows: ['.......', '.......', '.......', 'd.d.d..', '.......'], pal: { d: INK_SOFT } },
  sparkle: { rows: ['...y...', '...y...', '..yyy..', 'yyywyyy', '..yyy..', '...y...', '...y...'], pal: { y: GOLD.base, w: '#ffffff' } },
  sad: { rows: ['..b..', '.bbb.', 'bblbb', 'bbbbb', '.bbb.'], pal: { b: SKY.base, l: SKY.hi } },
  // empty bubble: the game draws a need icon or a food icon inside it (requests, cravings)
  thought: { rows: ['.'], pal: {} },
  sick: { rows: ['.ggg..', 'g...g.', '..gg.g', '.g..g.', '.g.g..', '..g...'], pal: { g: MINT.shade } },
  yuck: { rows: ['g...g', '.g.g.', '..g..', '.g.g.', 'g...g'], pal: { g: LEAF.shade } },
};
export const EMOTE_ORDER = Object.keys(SYMBOL_MAPS);


export function buildEmotes() {
  const frames = EMOTE_ORDER.map((key) => {
    const c = new PixelCanvas(16, 16);
    // bubble is drawn 1px inside the frame so its outline fits
    const bubble = new PixelCanvas(14, 14);
    bubble.rect(1, 0, 12, 10, WHITE);
    bubble.rect(0, 1, 14, 8, WHITE);
    bubble.poly([[2, 9], [6, 9], [2, 13]], WHITE);
    bubble.hline(1, 12, 9, CREAM.shade);
    c.blit(bubble, 1, 0);
    c.outline(INK);
    const { rows, pal } = SYMBOL_MAPS[key];
    const w = Math.max(...rows.map((r) => r.length));
    c.map(rows, pal, 1 + Math.floor((14 - w) / 2), Math.max(1, Math.floor((10 - rows.length) / 2)));
    return c;
  });
  return sheet([frames], 16, 16);
}

// ------------------------------------------------------------ particles (8x8)
const FX = {
  heart: { rows: ['........', '.rr.rr..', 'rprrrrr.', 'rrrrrrr.', '.rrrrr..', '..rrr...', '...r....'], pal: { r: ROSE.base, p: ROSE.hi } },
  sparkle: { rows: ['........', '...w....', '...y....', '.wyWyw..', '...y....', '...w....'], pal: { y: GOLD.base, w: GOLD.hi, W: '#ffffff' } },
  star: { rows: ['........', '...y....', '..yyy...', 'yyyyyyy.', '.yyyyy..', '.yy.yy..', '.y...y..'], pal: { y: GOLD.hi } },
  dust: { rows: ['........', '........', '..dd....', '.dddd...', '..dd....'], pal: { d: '#e8d8c8' } },
  zed: { rows: ['........', 'zzzzz...', '...z....', '..z.....', '.z......', 'zzzzz...'], pal: { z: PLUM.hi } },
  note: { rows: ['..nnn...', '..n.n...', '..n.....', 'nnn.....', 'nnn.....'], pal: { n: MINT.base } },
  shell: { rows: ['........', '..ww....', '.wwws...', '..ws....'], pal: { w: '#ffffff', s: '#e8dcd0' } },
  bubble: { rows: ['........', '..bbb...', '.bwbbb..', '.bbbbb..', '.bbbbb..', '..bbb...'], pal: { b: SKY.hi, w: '#ffffff' } },
  drop: { rows: ['........', '...b....', '..bb....', '.bbwb...', '.bbbb...', '..bb....'], pal: { b: SKY.base, w: '#ffffff' } },
  steam: { rows: ['........', '..ww....', '.wwww...', 'wwwwgw..', '.wwgg...', '..gg....'], pal: { w: '#ffffff', g: '#e6eef4' } },
  crumb: { rows: ['........', '........', '...cc...', '..cdc...', '...c....'], pal: { c: '#c98448', d: '#8e5530' } },
  stink: { rows: ['..g.....', '.g......', '..g.....', '...g....', '..g.....', '.g......'], pal: { g: LEAF.hi } },
  fly: { rows: ['........', '.w.w....', '..k.....', '........'], pal: { w: '#e6eef4', k: INK } },
  leaf: { rows: ['........', '....ll..', '..llhl..', '..lhll..', '..ll....', '.s......'], pal: { l: LEAF.base, h: LEAF.hi, s: LEAF.shade } },
  petal: { rows: ['........', '...pp...', '..phpp..', '..pppp..', '...pr...'], pal: { p: ROSE.base, h: ROSE.hi, r: ROSE.shade } },
  // weather (ADR-48)
  rain: { rows: ['......w.', '......b.', '.....b..', '.....d..', '....d...', '....d...', '...d....', '...d....'], pal: { b: '#c4d8f2', d: '#5f7fb2', w: '#eef5ff' } },
  snow: { rows: ['........', '...w....', '..wWw...', '...w....'], pal: { w: '#e8f0fa', W: '#ffffff' } },
  leaf_autumn: { rows: ['........', '....ll..', '..llhl..', '..lhll..', '..ll....', '.s......'], pal: { l: '#e0822c', h: '#f6b04c', s: '#a2561c' } },  // room activities (ADR-50)
  ember: { rows: ['........', '...o....', '..oyo...', '.oyyyo..', '..oyo...', '...o....'], pal: { o: '#ff8a2a', y: '#fff3b0' } },
  paint: { rows: ['........', '..rr....', '.rrrr...', '.rrrrr..', '..rrr...', '...r....'], pal: { r: ROSE.base } },
  paint_blue: { rows: ['........', '...bb...', '..bbbb..', '.bbbbb..', '..bbb...', '..b.....'], pal: { b: SKY.shade } },
  puff: { rows: ['........', '..ww....', '.wwww...', '.wwwww..', '..www...'], pal: { w: '#f2f6ff' } },
};
export const FX_ORDER = Object.keys(FX);

export function buildFx() {
  const frames = FX_ORDER.map((key) => {
    const c = new PixelCanvas(8, 8);
    c.map(FX[key].rows, FX[key].pal);
    if (!['dust', 'steam', 'stink', 'fly', 'rain', 'snow', 'puff'].includes(key)) c.outline(INK);
    return c;
  });
  return sheet([frames], 8, 8);
}

// ------------------------------------------------------------ 9-slice panels & buttons (16x16, 4px corners)
function panel(fill, border, hi, shade, { round = true } = {}) {
  const c = new PixelCanvas(16, 16);
  c.rect(0, 0, 16, 16, border);
  c.rect(1, 1, 14, 14, fill);
  c.hline(2, 13, 1, hi);
  c.vline(1, 2, 13, hi);
  c.hline(2, 13, 14, shade);
  c.vline(14, 2, 13, shade);
  if (round) {
    for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15]]) c.clear(x, y);
    c.set(1, 1, border); c.set(14, 1, border); c.set(1, 14, border); c.set(14, 14, border);
  }
  return c;
}

export function buildPanels() {
  return sheet([[
    panel(CREAM.base, INK, '#ffffff', CREAM.shade), // 0 light
    panel([43, 29, 46, 225], NIGHT, INK_SOFT, [26, 20, 35, 225]), // 1 dark (HUD)
    panel('#3a2a40', NIGHT, '#2a1d30', '#4d3a55', { round: false }), // 2 inset (bar trough)
  ]], 16, 16);
}

function button(fill, hi, shade, pressed = false) {
  const c = new PixelCanvas(16, 16);
  const top = pressed ? 1 : 0;
  c.rect(1, top, 14, 15 - top, INK);
  c.rect(0, top + 1, 16, 13 - top, INK);
  c.rect(1, top + 1, 14, 12 - (pressed ? 0 : 1), fill);
  if (!pressed) c.rect(1, 12, 14, 2, shade);
  c.hline(2, 13, top + 1, hi);
  c.vline(1, top + 2, 10, hi);
  return c;
}

export function buildButtons() {
  return sheet([[
    button(PEACH.base, PEACH.hi, PEACH.deep),
    button(PEACH.hi, '#ffffff', PEACH.shade),
    button(PEACH.shade, PEACH.base, PEACH.deep, true),
    button('#9a8ca0', '#b8acbd', '#6e6275'),
  ]], 16, 16);
}

// ------------------------------------------------------------ hover pointer (7x6)
export function buildPointer() {
  const c = new PixelCanvas(9, 7);
  c.map(['kkkkkkk', 'kwwwwwk', '.kwwwk.', '..kwk..', '...k...'], { k: INK, w: GOLD.hi }, 1, 1);
  return c;
}

// ------------------------------------------------------------ logo
export function buildLogo() {
  const grad = ['#fff6c8', '#ffe6a0', '#ffd08a', '#ffb38a', '#ff9e9a', '#ff8fa3', '#f07a9a', '#e0607e'];
  const text = renderText('PIXEL PALS', (x, y, w, h) => grad[Math.min(grad.length - 1, Math.floor((y / h) * grad.length))], 3);
  const pad = 4;
  const c = new PixelCanvas(text.width + pad * 2, text.height + pad * 2 + 3);
  // drop shadow
  const shadow = new PixelCanvas(text.width, text.height);
  shadow.blit(text, 0, 0);
  shadow.recolour(() => true, NIGHT);
  c.blit(shadow, pad, pad + 3);
  c.blit(text, pad, pad);
  c.outline(INK, { diagonal: true });
  // gloss pixels on top-left of each letter stroke
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const p = c.get(x, y);
      const above = c.get(x, y - 1);
      if (p[3] && above[3] && above[0] === 0x2b && above[1] === 0x1d && p[0] > 200 && y < pad + 6) c.set(x, y, '#ffffff', true);
    }
  return c;
}

export function buildHeartSmall() {
  const c = new PixelCanvas(7, 6);
  c.map(['.rr.rr.', 'rprrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], { r: ROSE.base, p: ROSE.hi });
  return c;
}
