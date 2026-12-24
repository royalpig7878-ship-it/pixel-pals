// Pure needs simulation. All needs are 0-100 "satisfaction" values: higher is better
// (a full Hunger bar means a well-fed pet). No Phaser dependency, so it is unit-tested.

export const clampNeed = (v) => Math.max(0, Math.min(100, v));

export function createInitialNeeds(config) {
  const out = {};
  for (const key of config.order) out[key] = config.needs[key].start;
  return out;
}

/**
 * Advance needs by `seconds` of time.
 * @param {object} needs current values
 * @param {number} seconds elapsed (scaled) seconds
 * @param {object} config src/data/needs.json
 * @param {{sleeping?:boolean, offline?:boolean, rateMultipliers?:object, sleepMultiplier?:number}} ctx
 * @returns {object} new needs (input is not mutated)
 */
export function tickNeeds(needs, seconds, config, ctx = {}) {
  if (seconds <= 0) return { ...needs };
  const hours = seconds / 3600;
  const out = { ...needs };
  const offlineMult = ctx.offline ? config.offline.rateMultiplier : 1;
  // A hungry, tired or dirty pet gets unhappy faster (Phase 4).
  const c = config.happinessCoupling;
  const neglected = !!c && !ctx.sleeping && c.needs.some((k) => (needs[k] ?? 100) < c.below);

  for (const key of config.order) {
    const def = config.needs[key];
    let rate = (def.decayPerHour ?? 0) * (ctx.rateMultipliers?.[key] ?? 1) * offlineMult;
    if (ctx.sleeping) rate *= def.sleepDecayMultiplier ?? 1;
    if (key === 'happiness' && neglected) rate *= c.multiplier;
    out[key] = (out[key] ?? def.start) - rate * hours;
  }

  if (ctx.sleeping) {
    // Energy decay is replaced by regeneration while asleep (faster with the lights off).
    out.energy = needs.energy + config.needs.energy.sleepRegenPerHour * (ctx.sleepMultiplier ?? 1) * hours;
  }

  // Health only moves when other needs are neglected (or all comfortably met).
  const h = config.health;
  const lowCount = h.neglectNeeds.filter((k) => out[k] < h.neglectThreshold).length;
  if (lowCount > 0) {
    out.health -= h.penaltyPerLowNeedPerHour * lowCount * hours * offlineMult;
  } else if (h.neglectNeeds.every((k) => out[k] >= h.recoverThreshold)) {
    out.health += h.recoverPerHour * hours;
  }

  for (const key of config.order) {
    let v = clampNeed(out[key]);
    if (ctx.offline) {
      // Never punish the player harshly for being away: needs bottom out at a floor.
      const floor = key === 'health' ? config.offline.healthFloor : config.offline.floor;
      v = Math.max(Math.min(needs[key], floor), v);
    }
    out[key] = v;
  }
  return out;
}

/**
 * Simulate time passing while the game was closed. The pet naps by itself when tired.
 * `sickAt`: seconds into the time away at which a pet that was well fell ill (null if it did not),
 * so the illness counts from then and not from when the player came back.
 * @returns {{needs:object, sleeping:boolean, simulatedSeconds:number, cappedSeconds:number, sickAt:number|null, naps:number[][]}}
 *   naps = when it was asleep: [[from, to], ...] in seconds from the start.
 */
export function simulateOffline(needs, seconds, config, { sleeping = false, rateMultipliers, sick = false } = {}) {
  const off = config.offline;
  const capped = Math.max(0, Math.min(seconds, off.maxHours * 3600));
  const step = off.stepMinutes * 60;
  let remaining = capped;
  let current = { ...needs };
  let asleep = sleeping;
  let sickAt = null;
  const naps = asleep ? [[0, capped]] : [];
  const sickBelow = config.sickness?.sickBelow ?? -1;
  while (remaining > 0) {
    const dt = Math.min(step, remaining);
    current = tickNeeds(current, dt, config, { sleeping: asleep, offline: true, rateMultipliers });
    if (!sick && sickAt === null && current.health < sickBelow) sickAt = capped - remaining + dt;
    const at = capped - remaining + dt;
    if (!asleep && current.energy < config.sleep.autoSleepBelow) {
      asleep = true;
      naps.push([at, capped]);
    } else if (asleep && current.energy >= config.sleep.wakeAbove) {
      asleep = false;
      naps.at(-1)[1] = at;
    }
    remaining -= dt;
  }
  return { needs: current, sleeping: asleep, simulatedSeconds: capped, cappedSeconds: seconds - capped, sickAt, naps };
}

/** The need most in want of attention, or null if everything is fine. */
export function mostUrgentNeed(needs, config, threshold = config.lowWarning) {
  let worst = null;
  for (const key of config.order) {
    if (needs[key] < threshold && (worst === null || needs[key] < needs[worst])) worst = key;
  }
  return worst;
}

/** Coarse mood used by behaviour and UI. */
export function moodOf(needs) {
  if (needs.health < 30) return 'unwell';
  if (needs.energy < 20) return 'exhausted';
  if (needs.hunger < 20) return 'starving';
  if (needs.happiness < 30) return 'sad';
  const avg = (needs.hunger + needs.happiness + needs.energy + needs.hygiene) / 4;
  if (avg > 75) return 'happy';
  return 'content';
}
