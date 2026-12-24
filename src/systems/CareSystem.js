// Care rules (ADR-17): what food, activities, sickness and medicine do to a pet. Pure functions
// over plain save data + src/data/needs.json, so every rule is unit-tested without Phaser.
// GameState applies the results; BehaviorSystem and the UI only present them.

export function createCareRecord() {
  return { treatDay: '', treatsToday: 0, recent: {}, lastRequest: {}, lastFridgeFind: 0 };
}

export function createConditionRecord() {
  return { sick: null }; // { type, since } while ill
}

const dayKey = (now) => new Date(now).toISOString().slice(0, 10);
const isSweet = (food, foodContent) => !!foodContent.categories[food.category]?.sweet || food.tags?.includes('sweet');

/**
 * What happens when the pet is offered a food.
 * @returns {{refused:false|'full', deltas:object, favorite:boolean, discovered:boolean,
 *            tooManyTreats:boolean, growthTags:string[]}}
 */
export function feedResult(pet, food, creature, config, foodContent, now = Date.now()) {
  const care = config.care;
  const sweet = isSweet(food, foodContent);
  // A full pet still has room for a snack or a treat, but not for another meal.
  const light = sweet || food.category === 'snack' || food.category === 'fruit';
  if (pet.needs.hunger >= care.fullAbove && !light) {
    return { refused: 'full', deltas: {}, favorite: false, discovered: false, disliked: false, tooManyTreats: false, growthTags: [] };
  }
  const deltas = { ...food.effects };
  const favorite = !!creature?.favoriteFoods?.includes(food.id);
  const discovered = favorite && !pet.preferences?.discoveredFoods?.includes(food.id);
  if (favorite) deltas.happiness = (deltas.happiness ?? 0) + care.favoriteHappinessBonus;
  // Phase 5: every creature has a food it dislikes. It still eats (less), but is not pleased.
  const disliked = !!creature?.dislikedFoods?.includes(food.id);
  if (disliked) {
    deltas.hunger = Math.round((deltas.hunger ?? 0) * 0.75);
    deltas.happiness = -4;
  }

  let tooManyTreats = false;
  if (sweet) {
    const today = dayKey(now);
    const treats = pet.care?.treatDay === today ? pet.care.treatsToday : 0;
    if (treats >= care.treatsPerDay) {
      tooManyTreats = true;
      deltas.happiness = Math.round((deltas.happiness ?? 0) / 2);
      deltas.health = (deltas.health ?? 0) - care.treatHealthPenalty;
    }
  }
  if (food.messy) deltas.hygiene = (deltas.hygiene ?? 0) - (food.effects.hygiene ? 0 : food.messy);
  return { refused: false, deltas, favorite, discovered, disliked, tooManyTreats, growthTags: [...(food.tags ?? [])] };
}

/** Record that a food was eaten (treat counter, discovered favourites, evolution leanings). */
export function recordMeal(pet, food, result, foodContent, now = Date.now()) {
  pet.care ??= createCareRecord();
  if (isSweet(food, foodContent)) {
    const today = dayKey(now);
    if (pet.care.treatDay !== today) {
      pet.care.treatDay = today;
      pet.care.treatsToday = 0;
    }
    pet.care.treatsToday += 1;
  }
  if (result.discovered) pet.preferences.discoveredFoods.push(food.id);
  if (result.disliked) {
    pet.preferences.dislikedFoods ??= [];
    if (!pet.preferences.dislikedFoods.includes(food.id)) pet.preferences.dislikedFoods.push(food.id);
  }
  // Phase 5 evolution reads these leanings ("fed lots of healthy food", "sweet tooth"...).
  pet.evolution.points ??= {};
  for (const tag of result.growthTags) pet.evolution.points[tag] = (pet.evolution.points[tag] ?? 0) + 1;
  pet.evolution.points.meals = (pet.evolution.points.meals ?? 0) + 1;
}

/**
 * Doing the same activity again and again is less fun: each repeat inside the boredom window
 * multiplies the happiness gain by `factor` (never below `minimum`). Records this use.
 */
export function activityGain(pet, activityId, config, now = Date.now()) {
  const b = config.care.boredom;
  pet.care ??= createCareRecord();
  const windowMs = b.windowMinutes * 60_000;
  const recent = (pet.care.recent[activityId] ?? []).filter((t) => now - t < windowMs);
  const multiplier = Math.max(b.minimum, b.factor ** recent.length);
  recent.push(now);
  pet.care.recent[activityId] = recent.slice(-6);
  // forget activities that are no longer recent
  for (const [k, list] of Object.entries(pet.care.recent)) if (!list.some((t) => now - t < windowMs)) delete pet.care.recent[k];
  return multiplier;
}

/** Scale the happiness part of a set of need deltas (boredom, interruptions...). */
export function scaleHappiness(deltas, multiplier) {
  if (deltas.happiness === undefined || deltas.happiness <= 0) return { ...deltas };
  return { ...deltas, happiness: Math.round(deltas.happiness * multiplier * 10) / 10 };
}

/** Too tired to play / walk far. */
export const isTired = (needs, config) => needs.energy < config.care.tiredBelow;

/** 0 clean, 1 grubby, 2 filthy. */
export function dirtLevel(hygiene, config) {
  if (hygiene < config.dirt.level2Below) return 2;
  if (hygiene < config.dirt.level1Below) return 1;
  return 0;
}

/** Which illness a neglected pet comes down with, from what was neglected most. */
export function sicknessType(needs, config) {
  const types = config.sickness.types;
  const byCause = (cause) => Object.keys(types).find((k) => types[k].cause === cause);
  if (needs.hygiene <= needs.hunger && needs.hygiene < config.health.neglectThreshold) return byCause('hygiene');
  if (needs.hunger < config.health.neglectThreshold) return byCause('hunger');
  return byCause('other');
}

/**
 * Health thresholds turn sickness on and off (deterministic, so it is fair and predictable):
 * below `sickBelow` the pet falls ill; it gets better on its own above `recoverAbove`.
 * @returns {null|{event:'sick'|'recovered', type:string}}
 */
export function updateCondition(pet, config, now = Date.now(), since = now) {
  pet.condition ??= createConditionRecord();
  const s = config.sickness;
  const sick = pet.condition.sick;
  if (!sick && pet.needs.health < s.sickBelow) {
    const type = sicknessType(pet.needs, config);
    pet.condition.sick = { type, since: Math.min(since, now) };
    return { event: 'sick', type };
  }
  if (sick && pet.needs.health >= s.recoverAbove) {
    pet.condition.sick = null;
    return { event: 'recovered', type: sick.type };
  }
  return null;
}

/**
 * How ill a sick pet is (ADR-43). A pet that stays sick for `death.afterHours` (no medicine, and not
 * looked after well enough to get better by itself) dies; time with the game closed counts.
 * With `canDie` false (the player's setting, ADR-52) it stays very ill until it gets care: `safe` is then
 * true and the level stops at 'critical'.
 * @returns {null|{hours:number, left:number, level:'sick'|'serious'|'critical'|'dead', safe:boolean}} hours sick and hours left
 */
export function illness(pet, config, now = Date.now(), { canDie = true } = {}) {
  const sick = pet?.condition?.sick;
  const d = config.sickness.death;
  if (!sick || !d) return null;
  const hours = Math.max(0, (now - sick.since) / 3_600_000);
  const left = Math.max(0, d.afterHours - hours);
  const level = left <= 0 && canDie ? 'dead' : left <= d.criticalHours ? 'critical' : hours >= d.seriousHours ? 'serious' : 'sick';
  return { hours, left, level, safe: !canDie };
}

/**
 * Give a care item. Medicine cures sickness (and boosts health); a healthy pet refuses it.
 * @returns {{refused:false|'healthy', deltas:object, cured:boolean}}
 */
export function medicineResult(pet, item) {
  const sick = !!pet.condition?.sick;
  const needsIt = sick || pet.needs.health < 60;
  if (!needsIt) return { refused: 'healthy', deltas: {}, cured: false };
  return { refused: false, deltas: { ...item.effects }, cured: sick && !!item.cures };
}

export function cure(pet) {
  pet.condition ??= createConditionRecord();
  const was = pet.condition.sick;
  pet.condition.sick = null;
  return was;
}

/** Extra decay while sick, merged into the creature's own rate multipliers. */
export function needRateMultipliers(base, pet, config) {
  const out = { ...(base ?? {}) };
  if (pet.condition?.sick) {
    for (const [k, m] of Object.entries(config.sickness.decayMultipliers)) out[k] = (out[k] ?? 1) * m;
  }
  return out;
}

/**
 * The need the pet should ask the player about now (thought bubble + walking to the right
 * room), respecting a per-need cooldown. Exhaustion is handled by going to bed instead.
 */
export function needRequest(pet, config, now = Date.now()) {
  const cooldown = config.care.requestCooldownSeconds * 1000;
  const last = pet.care?.lastRequest ?? {};
  let worst = null;
  for (const key of config.order) {
    if (!config.requests[key]) continue;
    const v = pet.needs[key];
    const threshold = key === 'health' ? config.sickness.sickBelow + 10 : config.lowWarning;
    if (v >= threshold) continue;
    if (now - (last[key] ?? 0) < cooldown) continue;
    if (!worst || v < pet.needs[worst]) worst = key;
  }
  return worst;
}

export function markRequested(pet, need, now = Date.now()) {
  pet.care ??= createCareRecord();
  pet.care.lastRequest[need] = now;
}

/** Fridge peeks sometimes turn up a snack (once per cooldown). */
export function fridgeFind(pet, foodContent, now = Date.now(), random = Math.random, pick) {
  const f = foodContent.fridgeFinds;
  pet.care ??= createCareRecord();
  if (now - (pet.care.lastFridgeFind ?? 0) < f.cooldownMinutes * 60_000) return null;
  const id = pick(f.pool, random);
  if (id) pet.care.lastFridgeFind = now;
  return id;
}
