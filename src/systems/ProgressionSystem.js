// Achievements, daily tasks and progression stats (Phase 6, ADR-23). Pure functions over the save
// data and progression.json. Stats are plain counters in player.stats; a few values are derived
// from the rest of the save (see statValue), so existing saves get credit for what they did.
import { hashString } from './TimeSystem.js';

export function bump(stats, key, n = 1) {
  stats[key] = (stats[key] ?? 0) + n;
  return stats[key];
}

/** Value of a stat key; "a+b" adds keys. */
export function statValue(data, key) {
  if (key.includes('+')) return key.split('+').reduce((sum, k) => sum + statValue(data, k), 0);
  if (key.startsWith('memory:')) {
    const type = key.slice(7);
    return data.memories.filter((m) => m.type === type).length;
  }
  if (key.startsWith('best:')) {
    const rec = data.player.minigames?.[key.slice(5)];
    return Math.max(rec?.best ?? 0, rec?.bests?.hard ?? 0); // (a score on hard counts too, one on easy does not)
  }
  if (key === 'treasures') return Object.keys(data.player.collection ?? {}).length;
  const pets = [data.pet, ...(data.family ?? [])].filter(Boolean);
  if (key === 'streak') return Math.max(0, ...pets.map((p) => p.relationship?.best ?? 0));
  // what one single pet can do: two half-trained pets do not know every trick together
  if (key === 'tricks') return Math.max(0, ...pets.map((p) => Object.values(p.tricks ?? {}).filter((t) => t.learnedAt).length));
  if (key === 'pets') return pets.length;
  if (key === 'creatures') return Object.keys(data.player.book ?? {}).length;
  if (key === 'forms') return Object.values(data.player.book ?? {}).reduce((n, b) => n + Object.keys(b.forms ?? {}).length, 0);
  return data.player.stats?.[key] ?? 0;
}

// ------------------------------------------------------------------ achievements
export function achievementProgress(data, def) {
  const value = statValue(data, def.stat);
  return { value: Math.min(value, def.goal), goal: def.goal, done: !!data.player.achievements?.[def.id] };
}

/** Unlock every achievement whose goal is met. Returns the newly unlocked definitions. */
export function checkAchievements(data, prog, now = Date.now()) {
  data.player.achievements ??= {};
  const unlocked = [];
  for (const def of prog.achievements) {
    if (data.player.achievements[def.id]) continue;
    if (statValue(data, def.stat) >= def.goal) {
      data.player.achievements[def.id] = now;
      unlocked.push(def);
    }
  }
  return unlocked;
}

// ------------------------------------------------------------------ daily tasks
/** The day's tasks: picked from the pool with a seed from the date, so they are stable all day. */
export function pickDailyTasks(prog, day, { family = false } = {}) {
  const pool = prog.daily.tasks.filter((t) => family || !t.family); // (some need more than one pet)
  const out = [];
  let seed = hashString(`daily:${day}`);
  while (out.length < prog.daily.count && pool.length) {
    const i = seed % pool.length;
    const [task] = pool.splice(i, 1);
    // never two tasks on the same stat (e.g. "play a game" and "play 3 games")
    if (!out.some((t) => t.stat === task.stat)) out.push(task);
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519) >>> 0;
  }
  return out;
}

/** Start a new day's tasks if the day changed. Returns true for a new day. */
export function ensureDaily(data, prog, day) {
  if (data.player.daily?.day === day) return false;
  data.player.daily = {
    day,
    tasks: pickDailyTasks(prog, day, { family: !!data.family?.length }).map((t) => ({ id: t.id, base: statValue(data, t.stat), done: false })),
    allDone: false,
  };
  return true;
}

export function dailyProgress(data, prog) {
  const daily = data.player.daily;
  if (!daily) return [];
  return daily.tasks.map((t) => {
    const def = prog.daily.tasks.find((d) => d.id === t.id);
    if (!def) return null;
    const value = Math.min(def.goal, statValue(data, def.stat) - t.base);
    return { def, value: Math.max(0, value), goal: def.goal, done: t.done };
  }).filter(Boolean);
}

/** Mark finished tasks. Returns { completed: [defs], allDone: bool (just now) }. */
export function checkDaily(data, prog) {
  const daily = data.player.daily;
  const out = { completed: [], allDone: false };
  if (!daily) return out;
  for (const t of daily.tasks) {
    if (t.done) continue;
    const def = prog.daily.tasks.find((d) => d.id === t.id);
    if (def && statValue(data, def.stat) - t.base >= def.goal) {
      t.done = true;
      out.completed.push(def);
    }
  }
  if (!daily.allDone && daily.tasks.length && daily.tasks.every((t) => t.done)) {
    daily.allDone = true;
    out.allDone = true;
  }
  return out;
}

/** Coins for the first visit of the day: more for a care streak. */
export function dailyBonus(prog, streak = 0) {
  const b = prog.dailyBonus;
  return b.base + b.perStreakDay * Math.min(streak, b.maxStreakDays);
}

/** Coins for special events and discoveries (memory types; streak_N counts as "streak"). */
export function eventReward(prog, memoryType) {
  const key = memoryType.startsWith('streak_') ? 'streak' : memoryType;
  return prog.eventRewards?.[key] ?? 0;
}

export const fillName = (text, name) => text.replaceAll('{name}', name);
