// Fishing at the garden pond (ADR-52). Pure rules over fishing.json, tested in tests/events.test.js;
// the game itself is minigames/Fishing.js.

const fits = (list, value) => !list || list.includes(value);

/** The fish that can bite now at this depth: [[id, def], ...]. */
export function fishAt(cfg, depth, { season = 'spring', weather = 'clear', phase = 'day' } = {}) {
  return Object.entries(cfg.fish).filter(([, f]) => depth >= f.depth[0] && depth <= f.depth[1] && fits(f.seasons, season) && fits(f.weather, weather) && fits(f.phases, phase));
}

/** Which fish bites, and how big it is: { id, def, size } (rolls 0..1). */
export function biteAt(cfg, depth, when, random = Math.random) {
  const pool = fishAt(cfg, depth, when);
  const total = pool.reduce((n, [, f]) => n + f.weight, 0);
  let r = random() * total;
  let [id, def] = pool.at(-1);
  for (const [k, f] of pool) {
    r -= f.weight;
    if (r < 0) { [id, def] = [k, f]; break; }
  }
  const t = random();
  return { id, def, size: Math.round(def.size[0] + (def.size[1] - def.size[0]) * t * t) }; // (big ones are rarer)
}

/** Points for a catch: the fish's own, and up to half as many again for a big one. */
export function fishPoints(def, size) {
  const [a, b] = def.size;
  const k = b > a ? (size - a) / (b - a) : 0;
  return Math.round(def.points * (1 + k * 0.5));
}

/** 0 near the edge, 1 the middle, 2 the deep end, from how far the cast went (0..1). */
export const castDepth = (power) => (power < 0.38 ? 0 : power < 0.74 ? 1 : 2);

/**
 * One moment of reeling in. `line` = { distance 0..1 (0 = landed), tension 0..1 (1 = the line snaps) }.
 * Holding winds the fish in and tightens the line, faster while it pulls; letting go loosens it,
 * but a pulling fish swims off again. Returns 'landed' | 'snapped' | null and changes `line`.
 */
export function reel(line, { holding, pulling, fight, dt, pace = 1 }) {
  const s = dt / 1000;
  if (holding) {
    line.distance -= (pulling ? 0.16 : 0.42 - fight * 0.12) * s;
    line.tension += (pulling ? 0.55 + fight * 0.75 : 0.2 + fight * 0.16) * pace * s;
  } else {
    line.tension -= 0.75 * s;
    if (pulling) line.distance += (0.06 + fight * 0.12) * pace * s;
  }
  line.tension = Math.max(0, line.tension);
  line.distance = Math.min(1, line.distance);
  if (line.tension >= 1) return 'snapped';
  return line.distance <= 0 ? 'landed' : null;
}

/** Fish that count for the collection (not the boot). */
export const realFish = (cfg) => Object.keys(cfg.fish).filter((id) => !cfg.fish[id].junk);
