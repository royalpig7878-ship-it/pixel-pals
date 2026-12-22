// The garden (ADR-29). Pure functions over garden.json and the saved `home.garden` record:
//   { plots: [{ crop, grown, at, wetUntil } | null, ...], spots: [{ id, u, v }], nextSpotAt }
// Growth is based on timestamps, so crops also grow while the game is closed. `grown` counts
// milliseconds of growth up to `at`; watered soil grows at full speed, dry soil slower.
import { weightedItem } from './InventorySystem.js';

const MIN = 60_000;
export const STAGES = 4; // sprout, small, big, ripe

export function createGardenRecord(cfg, now) {
  return { plots: Array(cfg.plots).fill(null), spots: [], nextSpotAt: now };
}

const growMs = (cfg, plot) => cfg.crops[plot.crop].growMinutes * MIN;

/** Milliseconds of growth a plot has reached at `now`. */
export function grownAt(cfg, plot, now) {
  const elapsed = Math.max(0, now - plot.at);
  const wet = Math.max(0, Math.min(now, plot.wetUntil ?? 0) - plot.at);
  return Math.min(growMs(cfg, plot), plot.grown + wet + (elapsed - Math.min(wet, elapsed)) * cfg.drySpeed);
}

/** What a plot looks like right now (null = bare soil). */
export function plotView(cfg, plot, now) {
  if (!plot || !cfg.crops[plot.crop]) return null;
  const total = growMs(cfg, plot);
  const grown = grownAt(cfg, plot, now);
  const ripe = grown >= total;
  const wetLeft = Math.max(0, (plot.wetUntil ?? 0) - now);
  const left = total - grown;
  const ms = left <= wetLeft ? left : wetLeft + (left - wetLeft) / cfg.drySpeed;
  return {
    crop: plot.crop,
    def: cfg.crops[plot.crop],
    progress: grown / total,
    stage: ripe ? STAGES - 1 : Math.min(STAGES - 2, Math.floor((grown / total) * (STAGES - 1))),
    ripe,
    wet: wetLeft > 0,
    minutesLeft: ripe ? 0 : Math.max(1, Math.ceil(ms / MIN)),
  };
}

export const cropForSeed = (cfg, seedId) => Object.keys(cfg.crops).find((id) => cfg.crops[id].seed === seedId) ?? null;

export function plant(cfg, garden, i, seedId, now) {
  const crop = cropForSeed(cfg, seedId);
  if (!crop || i < 0 || i >= cfg.plots || garden.plots[i]) return false;
  garden.plots[i] = { crop, grown: 0, at: now, wetUntil: 0 };
  return true;
}

/** Water a growing plot. False when there is nothing to water. */
export function water(cfg, garden, i, now) {
  const plot = garden.plots[i];
  const v = plotView(cfg, plot, now);
  if (!v || v.ripe || v.wet) return false;
  plot.grown = grownAt(cfg, plot, now);
  plot.at = now;
  plot.wetUntil = now + cfg.wetMinutes * MIN;
  return true;
}

/** Magic plant food: everything that still grows is ripe now. Returns how many plants. */
export function ripenAll(cfg, garden, now) {
  let n = 0;
  for (const plot of garden.plots) {
    if (!plot || plotView(cfg, plot, now)?.ripe) continue;
    plot.grown = growMs(cfg, plot);
    plot.at = now;
    n += 1;
  }
  return n;
}

/** Pick a ripe plot: { crop, item, count } and bare soil again, or null. */
export function harvest(cfg, garden, i, now, random = Math.random) {
  const v = plotView(cfg, garden.plots[i], now);
  if (!v?.ripe) return null;
  garden.plots[i] = null;
  const y = v.def.yields;
  return { crop: v.crop, item: y.item, count: y.min + Math.floor(random() * (y.max - y.min + 1)) };
}

// ------------------------------------------------------------------ buried finds
/** Let new dig spots appear. Returns how many. */
export function growSpots(cfg, garden, now, random = Math.random) {
  let added = 0;
  const every = cfg.spots.everyMinutes * MIN;
  while (garden.spots.length < cfg.spots.max && garden.nextSpotAt <= now) {
    garden.spots.push({ id: `${now.toString(36)}${Math.floor(random() * 1e6).toString(36)}`, u: Math.round(random() * 1000) / 1000, v: Math.round(random() * 1000) / 1000 });
    garden.nextSpotAt += every;
    added += 1;
  }
  // a clock that was set back must not stop finds for days
  if (garden.nextSpotAt > now + every * cfg.spots.max) garden.nextSpotAt = now + every;
  return added;
}

/** A treasure map: as many new dig spots as the garden can hold. Returns how many appeared. */
export function markSpots(cfg, garden, now, random = Math.random) {
  const before = garden.nextSpotAt;
  garden.nextSpotAt = now - cfg.spots.everyMinutes * MIN * cfg.spots.max;
  const n = growSpots(cfg, garden, now, random);
  garden.nextSpotAt = Math.max(before, now + cfg.spots.everyMinutes * MIN);
  return n;
}

/** Use up a spot; the next one appears a while after digging. */
export function removeSpot(cfg, garden, id, now) {
  const i = garden.spots.findIndex((s) => s.id === id);
  if (i < 0) return false;
  garden.spots.splice(i, 1);
  garden.nextSpotAt = Math.max(garden.nextSpotAt, now + cfg.spots.everyMinutes * MIN);
  return true;
}

export function rollTreasure(cfg, random = Math.random, nose = null) {
  const rarity = weightedItem(Object.fromEntries(Object.entries(cfg.rarities).map(([id, r]) => [id, r.weight])), random);
  const ids = Object.keys(cfg.treasures).filter((id) => cfg.treasures[id].rarity === rarity);
  // a pet with a nose for a set (ADR-51) finds those more often
  const liked = nose ? new Set(cfg.sets?.[nose]?.treasures ?? []) : null;
  if (!liked?.size) return ids[Math.floor(random() * ids.length)];
  return weightedItem(Object.fromEntries(ids.map((id) => [id, liked.has(id) ? cfg.noseWeight ?? 2 : 1])), random);
}

/**
 * What is buried here: { type: 'treasure'|'seed'|'food'|'special'|'egg', id } or { type: 'coins', amount }.
 * The very first dig is always a treasure; special items the player already has turn into one.
 * `nose`: the set the pet has a nose for; `eggReady`: a mystery egg may come up (Collections.js).
 */
export function rollDig(cfg, { first = false, owns = () => false, nose = null, eggReady = false } = {}, random = Math.random) {
  if (!first && eggReady && cfg.mysteryEgg && random() < cfg.mysteryEgg.chance) return { type: 'egg', id: cfg.mysteryEgg.item };
  const type = first ? 'treasure' : weightedItem(cfg.dig, random);
  if (type === 'seed') return { type, id: weightedItem(cfg.digSeeds, random) };
  if (type === 'food') return { type, id: weightedItem(cfg.digFoods, random) };
  if (type === 'coins') return { type, amount: cfg.digCoins[0] + Math.floor(random() * (cfg.digCoins[1] - cfg.digCoins[0] + 1)) };
  if (type === 'special') {
    const id = cfg.special.find((s) => !owns(s));
    if (id) return { type, id };
  }
  return { type: 'treasure', id: rollTreasure(cfg, random, nose) };
}

// ------------------------------------------------------------------ muddy paws
/** Leave muddy paw prints in a room ({x, y, flip}); returns how many were added. */
export function addPrints(cfg, roomState, points) {
  const list = (roomState.prints ??= []);
  const room = Math.max(0, cfg.mess.maxPrints - list.length);
  const added = points.slice(0, room);
  list.push(...added.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), flip: !!p.flip })));
  return added.length;
}
