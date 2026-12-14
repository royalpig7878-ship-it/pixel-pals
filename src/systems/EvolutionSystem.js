// Aging and evolution (ADR-19, ADR-20). Pure functions over the pet record and
// src/data/evolution.json, so growth and evolution outcomes are unit-tested without Phaser.
//
// - Aging is real elapsed time since hatching (offline time counts).
// - A care log samples the needs over time (averages, neglect time) and counts pastimes and
//   foods. At adulthood the evolution form with the best score wins: deterministic, so the
//   player's way of raising the pet decides the outcome, never a dice roll.
import { spriteName } from '../data/resolve.js';

export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;
const CARE_NEEDS = ['hunger', 'happiness', 'energy', 'hygiene', 'health', 'affection'];
const WELLBEING_NEEDS = ['hunger', 'happiness', 'energy', 'hygiene', 'health'];

export function createEvolutionRecord() {
  return { points: {}, activity: {}, care: createCareLog(), form: null };
}

export function createCareLog() {
  return { seconds: 0, sums: {}, neglectSeconds: 0 };
}

export const ageHours = (pet, now = Date.now()) => Math.max(0, (now - pet.bornAt) / HOUR_MS);

/** Hours that count for growing up: real age plus what good food added (pet.growth, food.json "growth"). */
export const growthHours = (pet, now = Date.now()) => ageHours(pet, now) + (pet.growth?.minutes ?? 0) / 60;

/** A meal helps the pet grow. Returns the minutes gained (limited per day). */
export function growFromFood(pet, food, cfg, day) {
  if (!cfg) return 0;
  const g = (pet.growth ??= { minutes: 0, day, today: 0 });
  if (g.day !== day) Object.assign(g, { day, today: 0 });
  const best = Math.max(0, ...(food.tags ?? []).map((t) => cfg.minutes[t] ?? 0));
  const gain = Math.min(best, Math.max(0, cfg.dailyMaxMinutes - g.today));
  g.minutes += gain;
  g.today += gain;
  return gain;
}

export const ageDays = (pet, now = Date.now()) => ageHours(pet, now) / 24;

/** The stage a creature should be at for its age. */
export function stageAt(creature, hours) {
  let current = creature.growthStages[0].stage;
  for (const g of creature.growthStages) if (hours >= g.minAgeHours) current = g.stage;
  return current;
}

export const stageIndex = (creature, stage) => creature.growthStages.findIndex((g) => g.stage === stage);

/** Next stage and how far along the pet is towards it (null at the last stage). */
export function nextStageInfo(creature, pet, now = Date.now()) {
  const i = stageIndex(creature, pet.stage);
  const cur = creature.growthStages[i];
  const next = creature.growthStages[i + 1];
  if (!next) return null;
  const h = growthHours(pet, now);
  const span = next.minAgeHours - cur.minAgeHours;
  return { stage: next.stage, inHours: Math.max(0, next.minAgeHours - h), progress: Math.min(1, Math.max(0, (h - cur.minAgeHours) / span)) };
}

/** Sprite definition for the pet's current look (stage + evolution form). */
export function spriteFor(creature, pet) {
  const form = pet.evolution?.form ?? creature.evolution?.forms?.[0] ?? null;
  return creature.sprites[spriteName(pet.stage, form)] ?? creature.sprites[pet.stage] ?? creature.sprites.baby;
}

/** Stages the pet has grown through since its current one, in order (usually 0 or 1). */
export function growthSteps(creature, pet, now = Date.now()) {
  const target = stageIndex(creature, stageAt(creature, growthHours(pet, now)));
  const from = stageIndex(creature, pet.stage);
  return creature.growthStages.slice(from + 1, target + 1).map((g) => g.stage);
}

// ------------------------------------------------------------------ care log
/** Add `seconds` of time spent with these needs to the pet's care log. */
export function recordCare(pet, needs, seconds, evo) {
  if (seconds <= 0) return;
  pet.evolution ??= createEvolutionRecord();
  const log = (pet.evolution.care ??= createCareLog());
  log.seconds += seconds;
  for (const k of CARE_NEEDS) log.sums[k] = (log.sums[k] ?? 0) + (needs[k] ?? 0) * seconds;
  const below = evo.metrics.neglectBelow;
  if (['hunger', 'happiness', 'energy', 'hygiene'].some((k) => (needs[k] ?? 100) < below)) log.neglectSeconds += seconds;
}

/** Average of each need over the pet's life (70 before any data). */
export function careAverages(pet) {
  const log = pet.evolution?.care;
  const out = {};
  for (const k of CARE_NEEDS) out[k] = log?.seconds ? log.sums[k] / log.seconds : 70;
  return out;
}

// ------------------------------------------------------------------ evolution
/** Count a pastime (evolution category from preferences.json) for the evolution metrics. */
export function recordPastimeCategory(pet, category) {
  if (!category) return;
  pet.evolution ??= createEvolutionRecord();
  pet.evolution.activity ??= {};
  pet.evolution.activity[category] = (pet.evolution.activity[category] ?? 0) + 1;
}

/** All the numbers the evolution forms are scored on, each roughly 0..1. */
export function evolutionMetrics(pet, evo, now = Date.now()) {
  const avg = careAverages(pet);
  const log = pet.evolution?.care;
  const act = pet.evolution?.activity ?? {};
  const points = pet.evolution?.points ?? {};
  const days = Math.max(1, Math.ceil(ageDays(pet, now)));
  const totalAct = Object.values(act).reduce((s, v) => s + v, 0);
  const meals = points.meals ?? 0;
  const m = {
    wellbeing: WELLBEING_NEEDS.reduce((s, k) => s + avg[k], 0) / WELLBEING_NEEDS.length / 100,
    affection: Math.max(avg.affection, pet.needs?.affection ?? 0) / 100,
    consistency: Math.min(1, (pet.relationship?.days?.length ?? 0) / days),
    neglect: log?.seconds ? log.neglectSeconds / log.seconds : 0,
    grime: 1 - avg.hygiene / 100,
  };
  for (const [name, cats] of Object.entries(evo.metrics.activity)) {
    m[name] = cats.reduce((s, c) => s + (act[c] ?? 0), 0) / Math.max(5, totalAct);
  }
  for (const [name, tags] of Object.entries(evo.metrics.food)) {
    m[name] = tags.reduce((s, t) => s + (points[t] ?? 0), 0) / Math.max(3, meals);
  }
  return m;
}

/** Every available form with its score, best first (ties keep formOrder). */
export function formScores(pet, creature, evo, now = Date.now()) {
  const metrics = evolutionMetrics(pet, evo, now);
  const allowed = creature.evolution?.forms ?? evo.formOrder;
  return evo.formOrder
    .filter((f) => allowed.includes(f))
    .map((form, order) => {
      const def = evo.forms[form];
      let score = def.base ?? 0;
      for (const [metric, w] of Object.entries(def.weights)) score += w * (metrics[metric] ?? 0);
      return { form, score: Math.round(score * 1000) / 1000, order };
    })
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(({ form, score }) => ({ form, score }));
}

export const chooseForm = (pet, creature, evo, now = Date.now()) => formScores(pet, creature, evo, now)[0]?.form ?? null;

/** "Sunny Mochi Kit" */
export function formName(creature, form, evo) {
  return form ? `${evo.forms[form]?.name ?? form} ${creature.species}` : creature.species;
}

// ------------------------------------------------------------------ birthdays
/** Age milestones (in days) reached but not celebrated yet. */
export function dueBirthdays(pet, evo, now = Date.now()) {
  const done = pet.birthdays ?? [];
  const days = ageDays(pet, now);
  return evo.birthdays.filter((d) => days >= d && !done.includes(d));
}

export function birthdayText(name, days) {
  if (days === 1) return `${name} is one day old!`;
  if (days === 7) return `Happy one-week birthday, ${name}!`;
  if (days === 365) return `${name} is one year old! Happy birthday!`;
  return `${name} is ${days} days old today!`;
}
