// Room activities (version 1.9.0, expansion phase 5, ADR-50). Pure functions over activities.json:
// how a pet sleeps, nightlight colours, plushies, the treat puzzle and the obstacle course, paintings,
// garden birds and bugs, baking, birthdays, weather activities and the board game's opponent.
// Tested in tests/room-activities.test.js.
import { hashString } from './TimeSystem.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** A stable random number 0..1 from a string. */
export const seeded = (key) => hashString(String(key)) / 2 ** 32;
/** A little random number generator from a seed (paintings, the dance). */
export function rngFrom(seed) {
  let s = hashString(String(seed)) || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 2 ** 32;
  };
}

// ------------------------------------------------------------------ the activity record
/** Per-pet activity records, filled in as they are first needed. */
export const createPetActivity = () => ({ puzzle: { solves: 0, best: null, treatAt: 0 }, course: { runs: 0, best: null }, paintings: 0, wetUntil: 0 });
/** The player's side: nightlight, garden theme, feeder, collections, the claw machine. */
export const createPlayerActivity = () => ({
  nightlight: { color: 'star', on: true },
  gardenTheme: 'meadow', themes: ['meadow'],
  feeder: { filledAt: 0 },
  birds: {}, bugs: {},
  claw: { day: null, won: 0 },
});

// ------------------------------------------------------------------ sleep (more ways to sleep)
/**
 * The clip a sleeping pet uses: its personality's own pose most of the time, curled up when it is
 * cold, otherwise one of the three. `roll` 0..1.
 */
export function sleepStyleFor(cfg, { personality, weather = null, roll = Math.random(), spot = null }) {
  if (spot?.style && roll < 0.7) return spot.style;
  if (weather && ['snow'].includes(weather.kind)) return cfg.cold;
  const own = cfg.byPersonality[personality];
  if (own && roll < cfg.ownStyleChance) return own;
  return cfg.styles[Math.floor(roll * 997) % cfg.styles.length];
}

// ------------------------------------------------------------------ nightlight
export const nightlightColors = (cfg) => cfg.colors;
export const nightlightColor = (cfg, id) => cfg.colors.find((c) => c.id === id) ?? cfg.colors[0];

// ------------------------------------------------------------------ plushies
export const plushIds = (cfg) => Object.values(cfg.byCreature);
/** The plushie a pet likes best: its own kind if it has one, otherwise the first one owned. */
export function favouritePlush(cfg, owned, creatureId) {
  const own = cfg.byCreature[creatureId];
  if (own && owned.includes(own)) return own;
  return plushIds(cfg).find((id) => owned.includes(id)) ?? null;
}
/** A plushie the player does not have yet (random among them), or null when all eight are owned. */
export function missingPlush(cfg, owned, roll = Math.random()) {
  const left = plushIds(cfg).filter((id) => !owned.includes(id));
  return left.length ? left[Math.floor(roll * left.length) % left.length] : null;
}

// ------------------------------------------------------------------ the treat puzzle and the obstacle course
const personalityFactor = (table, personality) => table?.[personality] ?? 1;

/** Seconds to solve the puzzle: faster with practice, never below `min`. */
export function puzzleSeconds(cfg, solves, personality) {
  const t = cfg.base * cfg.practice ** solves * personalityFactor(cfg.byPersonality, personality);
  return Math.round(Math.max(cfg.min, t) * 10) / 10;
}

/** Seconds for a lap of the obstacle course: tired pets are slower, practice makes them faster. */
export function courseSeconds(cfg, { energy = 100, runs = 0, personality = null, roll = 0.5 }) {
  const tired = 1 + (1 - clamp(energy, 0, 100) / 100) * 0.5;
  const t = cfg.base * tired * cfg.practice ** Math.min(runs, 20) * personalityFactor(cfg.byPersonality, personality) * (0.95 + roll * 0.1);
  return Math.round(Math.max(cfg.min, t) * 10) / 10;
}

/** Keep the best (lowest) time; returns true when this one is a new best. */
export function recordTime(rec, seconds) {
  const best = rec.best === null || rec.best === undefined || seconds < rec.best;
  if (best) rec.best = seconds;
  return best;
}

// ------------------------------------------------------------------ paintings
/**
 * A painting: { w, h, style, palette, cells } where cells is a string of palette indexes, one per
 * cell, row by row. Small enough to keep every picture in the save.
 */
export function makePainting(cfg, { seed, personality, palette }) {
  const { w, h } = cfg;
  const style = cfg.styles[personality] ?? 'dots';
  const colors = cfg.palettes[palette] ?? Object.values(cfg.palettes)[0];
  const r = rngFrom(seed);
  const bg = colors.length - 1; // the last colour is the paper
  const grid = Array.from({ length: h }, () => Array(w).fill(bg));
  const paint = (x, y, c) => { if (x >= 0 && x < w && y >= 0 && y < h) grid[y][x] = c; };
  const pickColor = () => Math.floor(r() * (colors.length - 1));
  if (style === 'stripes') {
    const across = r() < 0.5;
    for (let i = 0; i < (across ? h : w); i++) if (r() < 0.6) { const c = pickColor(); for (let j = 0; j < (across ? w : h); j++) if (r() < 0.9) paint(across ? j : i, across ? i : j, c); }
  } else if (style === 'swirl') {
    const c1 = pickColor(), c2 = pickColor();
    for (let a = 0; a < 60; a++) { const t = a / 6, rad = a / 12; paint(Math.round(w / 2 + Math.cos(t) * rad * 1.4), Math.round(h / 2 + Math.sin(t) * rad), a % 2 ? c1 : c2); }
  } else if (style === 'blobs') {
    for (let b = 0; b < 3; b++) {
      const cx = r() * w, cy = r() * h, rad = 1.5 + r() * 2.5, c = pickColor();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot(x - cx, (y - cy) * 1.3) < rad) paint(x, y, c);
    }
  } else if (style === 'hearts') {
    for (let k = 0; k < 3; k++) {
      const x = 1 + Math.floor(r() * (w - 5)), y = 1 + Math.floor(r() * (h - 4)), c = pickColor();
      for (const [dx, dy] of [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2], [-1, 0], [3, 0], [-1, 1], [3, 1]]) paint(x + dx, y + dy, c);
    }
  } else if (style === 'splats') {
    for (let k = 0; k < 6; k++) {
      const x = Math.floor(r() * w), y = Math.floor(r() * h), c = pickColor();
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 1], [-2, -1]]) if (r() < 0.8) paint(x + dx, y + dy, c);
    }
  } else {
    for (let k = 0; k < 16; k++) paint(Math.floor(r() * w), Math.floor(r() * h), pickColor());
  }
  return { w, h, style, palette: colors, cells: grid.map((row) => row.join('')).join('') };
}

/** Which palette a pet paints with: from the room it is in and the time of day. */
export function paintingPalette(roomId, phase) {
  if (phase === 'night') return 'night';
  if (roomId === 'garden') return 'garden';
  return phase === 'evening' || roomId === 'bathroom' ? 'cool' : 'warm';
}

// ------------------------------------------------------------------ garden visitors
/** Weighted pick from entries [[id, weight]]; null when nothing has weight. */
export function pickWeighted(entries, roll) {
  const total = entries.reduce((n, [, w]) => n + w, 0);
  if (total <= 0) return null;
  let x = roll * total;
  for (const [id, w] of entries) {
    if (x < w) return id;
    x -= w;
  }
  return entries.at(-1)[0];
}

/** Birds that can visit now, with their weights: [[id, weight]]. */
export function birdWeights(cfg, { season, phase }) {
  return Object.entries(cfg.species).map(([id, b]) => {
    let w = b.weight + (b.seasons?.[season] ?? 0) + (b.phases?.[phase] ?? 0);
    if (phase === 'night' && id !== 'owl') w = 0;
    if (b.noNight && phase === 'night') w = 0;
    return [id, w];
  });
}
export const pickBird = (cfg, ctx, roll = Math.random()) => pickWeighted(birdWeights(cfg, ctx), roll);

/** Bugs that can be found now: [[id, weight]] (time of day, season and weather). */
export function bugWeights(cfg, { season, phase, weather }) {
  return Object.entries(cfg.species).map(([id, b]) => {
    const ok = (!b.phases || b.phases.includes(phase)) && (!b.seasons || b.seasons.includes(season)) && (!b.weather || b.weather.includes(weather));
    const wet = weather === 'rain' && !b.weather ? 0.3 : 1; // most bugs hide from the rain
    return [id, ok ? b.weight * wet : 0];
  });
}
export const pickBug = (cfg, ctx, roll = Math.random()) => pickWeighted(bugWeights(cfg, ctx), roll);

/** Chance to catch a bug: its own chance, times the pet's personality, a little better with energy. */
export function catchChance(cfg, bugId, { personality, energy = 100 }) {
  const base = cfg.species[bugId]?.catch ?? 0.5;
  return clamp(base * (cfg.byPersonality?.[personality] ?? 1) * (0.8 + clamp(energy, 0, 100) / 500), 0.05, 0.98);
}

/** Add a sighting / catch to a collection { id: count }; true the first time. */
export function collect(book, id) {
  book[id] = (book[id] ?? 0) + 1;
  return book[id] === 1;
}

/** Is the feeder still full (it lasts `hours` after filling)? */
export const feederFull = (feeder, hours, now) => !!feeder?.filledAt && now - feeder.filledAt < hours * 3600_000;

// ------------------------------------------------------------------ the kitchen
/** How the bake turned out from where the player stopped the bar (0..1). */
export function bakeQuality(cfg, at) {
  if (at >= cfg.perfect[0] && at <= cfg.perfect[1]) return 'perfect';
  if (at >= cfg.good[0] && at <= cfg.good[1]) return 'good';
  return at < cfg.good[0] ? 'raw' : 'burnt';
}
/** Servings from a bake: one more when perfect, one fewer (at least one) when raw or burnt. */
export function bakeServings(cfg, makes, quality) {
  if (quality === 'perfect') return makes + cfg.perfectBonus;
  if (quality === 'good') return makes;
  return Math.max(1, makes - 1);
}
/** Can this recipe be made now? Seasonal (holiday) recipes only in their season. */
export const inSeason = (recipe, season) => !recipe.season || recipe.season === season;

/** Is today within `days` days after one of the pet's birthdays (days since it hatched)? */
export function birthdayNow(pet, days, now) {
  if (!pet?.bornAt || !pet.birthdays?.length) return false;
  const age = (now - pet.bornAt) / 86_400_000;
  return pet.birthdays.some((d) => age >= d && age < d + days);
}

// ------------------------------------------------------------------ weather activities
/** Is a room activity on offer in this weather and time of day, or during a festival? (rooms.json `weather`, `phases`, `festival`) */
export function activityOnOffer(a, { weather, phase, festival = false }) {
  if (a.festival && !festival) return false;
  if (a.weather && !a.weather.includes(weather)) return false;
  if (a.phases && !a.phases.includes(phase)) return false;
  return true;
}

// ------------------------------------------------------------------ hide and seek
/** Where to hide: a big piece the pet can get behind, picked by a roll. */
export function hidingSpot(pieces, roll = Math.random()) {
  const ok = pieces.filter((p) => (p.def ?? p).hideBehind);
  return ok.length ? ok[Math.floor(roll * ok.length) % ok.length] : null;
}

// ------------------------------------------------------------------ Three in a Row (the board game)
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
/** 'X' or 'O' when someone has three in a row, 'draw' when the board is full, otherwise null. */
export function boardWinner(board) {
  for (const [a, b, c] of LINES) if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  return board.every(Boolean) ? 'draw' : null;
}
/** The square that would finish a line for `who`, or -1. */
function finishing(board, who) {
  for (const line of LINES) {
    const mine = line.filter((i) => board[i] === who).length;
    const free = line.filter((i) => !board[i]);
    if (mine === 2 && free.length === 1) return free[0];
  }
  return -1;
}
/**
 * The pet's move. With chance `smarts` it plays well (win, block, centre, corner); otherwise any free
 * square. `rand` returns 0..1.
 */
export function petMove(board, smarts, rand = Math.random, me = 'O', you = 'X') {
  const free = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  if (!free.length) return -1;
  if (rand() < smarts) {
    const win = finishing(board, me);
    if (win >= 0) return win;
    const block = finishing(board, you);
    if (block >= 0) return block;
    if (!board[4]) return 4;
    const corners = [0, 2, 6, 8].filter((i) => !board[i]);
    if (corners.length) return corners[Math.floor(rand() * corners.length)];
  }
  return free[Math.floor(rand() * free.length)];
}

// ------------------------------------------------------------------ Dance Along and Snack Stack
/** The dance: `n` moves from 0..3 (left, up, down, right), the same for one seed. */
export function danceMoves(seed, n) {
  const r = rngFrom(`dance:${seed}`);
  return Array.from({ length: n }, () => Math.floor(r() * 4));
}

/** Snack Stack: where a dropped piece overlaps the top of the stack. null = missed completely. */
export function stackDrop(top, piece) {
  const left = Math.max(top.x, piece.x), right = Math.min(top.x + top.w, piece.x + piece.w);
  if (right - left < 1) return null;
  return { x: left, w: right - left, perfect: Math.abs(piece.x - top.x) <= 1 };
}

// ------------------------------------------------------------------ Bubble Pop and Claw Catch
/** Points for a popped bubble kind. */
export const bubblePoints = (kind) => ({ bubble: 1, bubble_gold: 3, bubble_soap: -2 })[kind] ?? 0;

/** Does the claw at x (opening `reach` wide) catch a prize at px? Closer is surer. */
export function clawGrabs(x, px, reach, roll = Math.random()) {
  const d = Math.abs(x - px);
  if (d > reach) return false;
  return roll < 1 - (d / reach) * 0.6;
}
