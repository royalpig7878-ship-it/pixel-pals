// Personality, preferences and relationship (ADR-21). Pure functions over the pet record and
// personalities.json / preferences.json / evolution.json ("personality", "relationship").
//
// A pet has a primary and a secondary trait. Both are hidden at first: each time the pet does
// one of its traits' signature behaviours on its own the player gets a clue, then a hint, then
// the reveal. Traits shape behaviour weights, need rates and which pastimes it enjoys most.

import { dayKey } from './TimeSystem.js';

export function createPersonalityRecord(primary, secondary = null) {
  return {
    primary,
    secondary,
    clues: { primary: 0, secondary: 0 },
    lastClueAt: 0,
    hinted: false,
    revealed: false,
    secondaryRevealed: false,
  };
}

export function pickSecondary(pool, primary, random = Math.random) {
  const options = pool.filter((p) => p !== primary);
  return options.length ? options[Math.floor(random() * options.length)] : null;
}

/** Deterministic secondary trait for pets from older saves (stable per pet uid). */
export function secondaryFromUid(pool, primary, uid) {
  let h = 0;
  for (const ch of String(uid)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return pickSecondary(pool, primary, () => (h % 1000) / 1000);
}

/** Behaviour weights: the primary trait, nudged by the secondary. */
export function blendedWeights(personalities, record, cfg) {
  const main = personalities[record.primary]?.behaviorWeights ?? {};
  const second = personalities[record.secondary]?.behaviorWeights;
  const k = cfg.secondaryWeight;
  if (!second) return { ...main };
  const out = {};
  for (const key of new Set([...Object.keys(main), ...Object.keys(second)])) {
    out[key] = (main[key] ?? 0) * (1 - k) + (second[key] ?? 0) * k;
  }
  return out;
}

/** Multiply need-rate tables together ({need: multiplier}). */
export function combineRates(...tables) {
  const out = {};
  for (const t of tables) for (const [k, v] of Object.entries(t ?? {})) out[k] = (out[k] ?? 1) * v;
  return out;
}

export function personalityRates(personalities, record) {
  const second = personalities[record.secondary]?.needRates ?? {};
  // the secondary trait counts for half
  const half = Object.fromEntries(Object.entries(second).map(([k, v]) => [k, 1 + (v - 1) / 2]));
  return combineRates(personalities[record.primary]?.needRates, half);
}

/**
 * The pet did `behavior` on its own. Counts a clue if it is a signature of one of its traits
 * (at most one clue per cooldown) and reports discoveries.
 * @returns {null|{event:'clue'|'hint'|'reveal'|'secondary', trait:string}}
 */
export function observeBehavior(record, personalities, behavior, cfg, now = Date.now()) {
  const isPrimary = personalities[record.primary]?.signatures?.includes(behavior);
  const isSecondary = record.secondary && personalities[record.secondary]?.signatures?.includes(behavior);
  if (!isPrimary && !isSecondary) return null;
  if (now - (record.lastClueAt ?? 0) < cfg.clueCooldownSeconds * 1000) return null;
  // the primary trait is discovered first; secondary clues only count once it is known
  if (isPrimary && !record.revealed) {
    record.lastClueAt = now;
    record.clues.primary += 1;
    if (record.clues.primary >= cfg.revealAt) {
      record.revealed = true;
      record.hinted = true;
      return { event: 'reveal', trait: record.primary };
    }
    if (!record.hinted && record.clues.primary >= cfg.hintAt) {
      record.hinted = true;
      return { event: 'hint', trait: record.primary };
    }
    return { event: 'clue', trait: record.primary };
  }
  if (isSecondary && record.revealed && !record.secondaryRevealed) {
    record.lastClueAt = now;
    record.clues.secondary += 1;
    if (record.clues.secondary >= cfg.secondaryRevealAt) {
      record.secondaryRevealed = true;
      return { event: 'secondary', trait: record.secondary };
    }
    return { event: 'clue', trait: record.secondary };
  }
  return null;
}

/**
 * Look into the crystal ball: always the next real step (the hint, then the trait, then the
 * second trait). Same results as observeBehavior; null when there is nothing left to find out.
 */
export function revealClue(record, personalities, cfg, now = Date.now()) {
  const trait = !record.revealed ? record.primary : !record.secondaryRevealed ? record.secondary : null;
  const behavior = personalities[trait]?.signatures?.[0];
  if (!behavior) return null;
  record.lastClueAt = 0;
  if (record.revealed) record.clues.secondary = cfg.secondaryRevealAt - 1;
  else record.clues.primary = (record.hinted ? cfg.revealAt : cfg.hintAt) - 1;
  return observeBehavior(record, personalities, behavior, cfg, now);
}

/** What the player currently knows, e.g. "???", '??? "Every soft surface is a bed."', "Lazy, a bit Shy". */
export function personalityLabel(record, personalities) {
  const p = personalities[record.primary];
  if (!record.revealed) return record.hinted ? `??? "${p.hint}"` : '???';
  const s = personalities[record.secondary];
  return record.secondaryRevealed && s ? `${p.name}, a bit ${s.name.toLowerCase()}` : p.name;
}

// ------------------------------------------------------------------ pastimes & preferences
/** Which pastime kind (preferences.json) an action or behaviour belongs to. */
export function kindOf(prefs, { furnitureId = null, action }) {
  for (const [kind, def] of Object.entries(prefs.kinds)) {
    for (const a of def.actions) {
      if (a === action) return kind;
      const [f, act] = a.split(':');
      if (act === action && (f === '*' || f === furnitureId)) return kind;
    }
  }
  return null;
}

/**
 * How much the pet enjoys a pastime: personality likes x creature favourite.
 * @returns {{multiplier:number, favorite:boolean}}
 */
export function enjoyment(personalities, record, creature, prefs, kind) {
  if (!kind) return { multiplier: 1, favorite: false };
  const main = personalities[record.primary]?.likes?.[kind] ?? 1;
  const second = personalities[record.secondary]?.likes?.[kind] ?? 1;
  const favorite = !!creature?.favoriteActivities?.includes(kind);
  const multiplier = main * (1 + (second - 1) / 2) * (favorite ? prefs.favoriteMultiplier : 1);
  return { multiplier: Math.round(multiplier * 100) / 100, favorite };
}

/**
 * Count a pastime; a creature's favourite is discovered after `discoverAfter` times.
 * @returns {{kind:string, favorite:boolean, discovered:boolean}}
 */
export function recordPastime(pet, creature, prefs, kind) {
  pet.preferences ??= {};
  pet.preferences.pastimes ??= {};
  pet.preferences.discoveredActivities ??= [];
  const n = (pet.preferences.pastimes[kind] = (pet.preferences.pastimes[kind] ?? 0) + 1);
  const favorite = !!creature?.favoriteActivities?.includes(kind);
  const discovered = favorite && n >= prefs.discoverAfter && !pet.preferences.discoveredActivities.includes(kind);
  if (discovered) pet.preferences.discoveredActivities.push(kind);
  return { kind, favorite, discovered };
}

export const dislikes = (creature, foodId) => !!creature?.dislikedFoods?.includes(foodId);

// ------------------------------------------------------------------ relationship

export function createRelationship() {
  return { streak: 0, best: 0, lastDay: '', days: [] };
}

/**
 * The player cared for the pet today. Consecutive days build a streak (rewarding consistent
 * interaction). One missed day is forgiven (ADR-52): the streak goes on, and the next grace day is
 * there again after cfg.graceAfter days in a row (rel.grace counts them down). Two missed days start a
 * new streak.
 * @returns {null|{streak:number, milestone:boolean, grace:boolean}} null if today was already counted
 */
export function markInteraction(rel, cfg, now = Date.now()) {
  const today = dayKey(now);
  if (rel.lastDay === today) return null;
  const kept = rel.lastDay === dayKey(now - 86_400_000);
  const grace = !kept && rel.streak > 0 && graceReady(rel, cfg) && rel.lastDay === dayKey(now - 2 * 86_400_000);
  rel.streak = kept || grace ? rel.streak + 1 : 1;
  rel.grace = grace ? cfg.graceAfter : kept ? Math.max(0, (rel.grace ?? 0) - 1) : 0;
  rel.best = Math.max(rel.best, rel.streak);
  rel.lastDay = today;
  rel.days.push(today);
  if (rel.days.length > cfg.maxDaysKept) rel.days.splice(0, rel.days.length - cfg.maxDaysKept);
  return { streak: rel.streak, milestone: cfg.streakMemories.includes(rel.streak), grace };
}

/** Would a missed day be forgiven now? */
export const graceReady = (rel, cfg) => !!cfg.graceAfter && !(rel?.grace > 0);

/** Affection gains grow with the streak (up to +50% at 10+ days). */
export function streakBonus(rel, cfg) {
  const days = Math.min(Math.max(0, (rel?.streak ?? 0) - 1), cfg.maxBonusDays);
  return 1 + days * cfg.streakBonusPerDay;
}
