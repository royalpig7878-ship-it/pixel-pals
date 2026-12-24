// What the pet did while the game was closed (ADR-52). Pure planning over away.json, tested in
// tests/events.test.js. Every event planned here is carried out by core/EventState.js (needs, coins,
// things in the bag, paw prints, the bird book) before it is reported: the report never tells of
// something that did not happen.
import { hashString } from './TimeSystem.js';

/** Random numbers that are the same for the same pet and the same absence. */
export function awayRandom(seed) {
  let h = hashString(seed) || 1;
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 2 ** 32;
  };
}

/**
 * When the pet was awake and asleep, from the needs simulation's `naps` (seconds from the start:
 * [[from, to], ...]). Returns the awake stretches [[from, to], ...].
 */
export function awakeStretches(naps, seconds) {
  const out = [];
  let t = 0;
  for (const [a, b] of naps) {
    if (a > t) out.push([t, a]);
    t = Math.max(t, b);
  }
  if (t < seconds) out.push([t, seconds]);
  return out;
}

/** Pick from { id: weight }. */
function choose(weights, random) {
  const list = Object.entries(weights).filter(([, w]) => w > 0);
  let r = random() * list.reduce((n, [, w]) => n + w, 0);
  for (const [id, w] of list) { r -= w; if (r < 0) return id; }
  return list.at(-1)?.[0] ?? null;
}

/**
 * Plan what the pet does in its awake hours: [{ kind, at (seconds from the start), what? }].
 * can: { play: [toys in the house], friend: [other pets], garden, window, bird, flop, puzzle } - only
 * what is really there. quiet(s): is it night then (the pet stays quiet)? birdUntil: how long there is
 * seed in the feeder, in seconds.
 */
export function planAway(cfg, { seconds, naps = [], can, personality, random, quiet = () => false, birdUntil = 0 }) {
  const events = [];
  const liking = cfg.byPersonality?.[personality] ?? {};
  const once = new Set(); // (a trip to the garden, the puzzle and a visitor at the feeder: once each)
  const used = new Set(); // (nor the same toy or friend twice)
  const left = (kind) => can[kind].filter((x) => !used.has(x));
  const [least, most] = cfg.every;
  for (const [from, to] of awakeStretches(naps, seconds)) {
    let t = from + 600 + random() * least * 1800;
    for (; t < to - 300; t += (least + random() * (most - least)) * 3600) {
      if (quiet(t)) continue;
      const weights = {};
      for (const [id, w] of Object.entries(cfg.weights)) {
        const has = id === 'bird' ? can.bird && t < birdUntil : Array.isArray(can[id]) ? left(id).length : can[id];
        weights[id] = has && !once.has(id) ? w * (liking[id] ?? 1) * (events.at(-1)?.kind === id ? 0.3 : 1) : 0;
      }
      const kind = choose(weights, random);
      if (!kind) continue;
      const e = { kind, at: Math.round(t) };
      if (Array.isArray(can[kind])) {
        const list = left(kind);
        e.what = list[Math.floor(random() * list.length)];
        used.add(e.what);
      }
      if (['garden', 'puzzle', 'bird', 'window'].includes(kind)) once.add(kind);
      events.push(e);
    }
  }
  return thin(events, cfg.maxEvents);
}

/** Keep at most `max`, spread over the whole time away. */
export function thin(events, max) {
  if (events.length <= max) return events;
  return Array.from({ length: max }, (_, i) => events[Math.round((i * (events.length - 1)) / (max - 1))]);
}
