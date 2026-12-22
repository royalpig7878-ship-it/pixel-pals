// Garden collections (expansion phase 6, ADR-51): treasure sets and their rewards, a pet's nose for
// one kind of find, and the mystery egg. Pure rules over garden.json, tested in
// tests/collectibles.test.js. Digging itself is in GardenSystem.rollDig.

/** player.finds: claimed set rewards (set id -> time) and when the last mystery egg was dug up. */
export const createFinds = () => ({ sets: {}, mysteryEggAt: 0 });

/** Every set with its progress: [{ id, def, found, total, done, claimed }]. */
export function setProgress(cfg, collection, claimed = {}) {
  return Object.entries(cfg.sets ?? {}).map(([id, def]) => {
    const found = def.treasures.filter((t) => collection[t] > 0).length;
    return { id, def, found, total: def.treasures.length, done: found === def.treasures.length, claimed: !!claimed[id] };
  });
}

/** Sets that are complete but whose reward was not given yet. */
export const setsToClaim = (cfg, collection, claimed = {}) => setProgress(cfg, collection, claimed).filter((s) => s.done && !s.claimed);

/** The set a treasure belongs to (or null). */
export const setOf = (cfg, treasure) => Object.keys(cfg.sets ?? {}).find((id) => cfg.sets[id].treasures.includes(treasure)) ?? null;

/** The set a pet has a nose for, from its personality (garden.json noses), or null. */
export const noseFor = (cfg, personality) => cfg.noses?.[personality] ?? null;

/** Can a dig turn up a mystery egg now? Not while one waits in the bag, and only once in a while. */
export function mysteryEggReady(cfg, { ownsOne, lastAt = 0, now }) {
  const m = cfg.mysteryEgg;
  if (!m || ownsOne) return false;
  return now - lastAt >= m.cooldownDays * 86_400_000;
}
