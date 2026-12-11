// Pure egg rules: which eggs are offered, what hatches from them, and incubation progress.
// No Phaser here, so everything is unit-tested in tests/eggs.test.js.
//
// Odds model (ADR-10): an egg's pool lists creatures with an optional per-egg weight
// (default 1). The final weight is   entry.weight x rarities[creature.rarity].weight,
// so a creature's global rarity always matters and each egg can still bias its pool.

/** Pick one item by weight. `weightOf(item)` must be >= 0. */
export function weightedChoice(items, weightOf, random = Math.random) {
  const weighted = items.map((it) => [it, Math.max(0, weightOf(it))]).filter(([, w]) => w > 0);
  const total = weighted.reduce((s, [, w]) => s + w, 0);
  if (!weighted.length) return null;
  let r = random() * total;
  for (const [it, w] of weighted) {
    r -= w;
    if (r < 0) return it;
  }
  return weighted[weighted.length - 1][0];
}

/** The eggs shown on the selection screen: the `always` eggs, then weighted unique picks. */
export function rollEggOffer(eggsData, random = Math.random) {
  const { count, always = [] } = eggsData.offer;
  const offer = always.filter((id) => eggsData.eggs[id]);
  let candidates = Object.keys(eggsData.eggs).filter((id) => !offer.includes(id));
  while (offer.length < count && candidates.length) {
    const id = weightedChoice(candidates, (c) => eggsData.eggs[c].offerWeight ?? 0, random);
    if (!id) break;
    offer.push(id);
    candidates = candidates.filter((c) => c !== id);
  }
  return offer;
}

/** Every possible creature for an egg with its exact chance (sums to 1). */
export function creatureOdds(eggDef, creatures, rarities) {
  const rows = eggDef.pool
    .filter((e) => creatures[e.creature])
    .map((e) => {
      const rarity = creatures[e.creature].rarity;
      return { creature: e.creature, rarity, weight: (e.weight ?? 1) * (rarities[rarity]?.weight ?? 1) };
    });
  const total = rows.reduce((s, r) => s + r.weight, 0) || 1;
  return rows.map((r) => ({ ...r, chance: r.weight / total }));
}

export function rollCreature(eggDef, creatures, rarities, random = Math.random) {
  const odds = creatureOdds(eggDef, creatures, rarities);
  return weightedChoice(odds, (o) => o.weight, random)?.creature ?? null;
}

/** Fresh incubation record stored in the save while the player waits. */
export function createEggRecord({ eggType, eggDef, creatureId, now, uid }) {
  return {
    uid,
    type: eggType,
    creatureId, // decided now (hidden) so reloading cannot re-roll the result
    laidAt: now,
    hatchAt: now + eggDef.hatchMinutes * 60_000,
    warmth: 0, // seconds shaved off by the player warming the egg
    pats: 0,
  };
}

/**
 * Incubation progress from wall-clock time, so it advances offline for free.
 * crack: 0 whole, 1-3 increasingly cracked (visual hint the hatch is close).
 */
export function eggProgress(egg, now) {
  const total = Math.max(1, egg.hatchAt - egg.laidAt);
  const elapsed = Math.max(0, now - egg.laidAt + egg.warmth * 1000);
  const progress = Math.min(1, elapsed / total);
  const remainingMs = Math.max(0, total - elapsed);
  const crack = progress >= 0.95 ? 3 : progress >= 0.85 ? 2 : progress >= 0.66 ? 1 : 0;
  return { progress, remainingMs, ready: remainingMs <= 0, crack };
}

/** Warm the egg (player pats it). Returns seconds gained (0 once the cap is reached). */
export function warmEgg(egg, eggDef) {
  const gain = Math.max(0, Math.min(eggDef.warmSecondsPerPat, eggDef.maxWarmSeconds - egg.warmth));
  egg.warmth += gain;
  egg.pats += 1;
  return gain;
}

// ------------------------------------------------------------------ names
export const NAME_MAX = 10;
const NAME_CHARS = /[^A-Za-z0-9 '\-.]/g;

/** Normalize a player-entered name; returns '' when nothing usable is left. */
export function sanitizeName(raw) {
  return String(raw ?? '')
    .replace(NAME_CHARS, '')
    .replace(/\s+/g, ' ')
    .trimStart()
    .slice(0, NAME_MAX)
    .trim();
}
