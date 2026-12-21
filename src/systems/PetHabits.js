// Living-pet rules (Phase 1 of the expansion, ADR-46). Pure functions over plain data, tested in
// tests/habits.test.js. BehaviorSystem uses them to choose behaviours; the rules themselves are in
// src/data/behaviors.json (cooldowns, gates) and src/data/personalities.json (weights, greetings).

/** A pet's learned habits (saved with the pet). */
export function createHabits() {
  return { spots: {} }; // furnitureId -> times it rested there
}

/**
 * Behaviour weights after the rules: a behaviour the pet did recently is cooling down, and one it
 * isn't up to (too tired, too hungry, sick) is left out.
 * @param {Record<string, number>} weights
 * @param {{cfg: {cooldowns?: object, gates?: object}, used?: Record<string, number>, now?: number,
 *   needs: Record<string, number>, sick?: boolean}} state  used = when each behaviour last started (ms)
 */
export function applyRules(weights, { cfg, used = {}, now = 0, needs, sick = false }) {
  const out = { ...weights };
  for (const [name, seconds] of Object.entries(cfg.cooldowns ?? {})) {
    if (out[name] && used[name] !== undefined && now - used[name] < seconds * 1000) out[name] = 0;
  }
  for (const [name, gate] of Object.entries(cfg.gates ?? {})) {
    if (!out[name]) continue;
    const short = (need, min) => min !== undefined && (needs[need] ?? 100) < min;
    if ((gate.active && sick) || short('energy', gate.minEnergy) || short('hunger', gate.minHunger) || short('happiness', gate.minHappiness)) {
      out[name] = 0;
    }
  }
  return out;
}

/** The pet rested on this piece of furniture. */
export function noteSpot(habits, furnitureId) {
  habits.spots[furnitureId] = (habits.spots[furnitureId] ?? 0) + 1;
  return habits.spots[furnitureId];
}

/**
 * The favourite resting place: the one it rested on most, at least `minVisits` times.
 * @param {string[]|null} among  only these furniture ids (e.g. the ones in this room); null = anywhere
 * @returns {string|null}
 */
export function favoriteSpot(habits, among = null, minVisits = 2) {
  let best = null;
  let most = minVisits - 1;
  for (const [id, n] of Object.entries(habits?.spots ?? {})) {
    if (among && !among.includes(id)) continue;
    if (n > most || (n === most && best !== null && id < best)) {
      best = id;
      most = n;
    }
  }
  return best;
}

/** Is a point at least `distance` away from every point in `keep` (doors, the bowl, the bed...)? */
export function clearOf(point, keep, distance) {
  return keep.every((k) => Math.hypot(point.x - k.x, point.y - k.y) >= distance);
}

/** A personality's chance (0-1) to come over and watch when the player does something nearby. */
export function comeOverChance(personalities, record) {
  const p = personalities[record?.primary]?.comesOver ?? 0;
  const s = personalities[record?.secondary]?.comesOver;
  return s === undefined ? p : p * 0.75 + s * 0.25;
}
