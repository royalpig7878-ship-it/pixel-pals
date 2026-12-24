// Contests against other pets (ADR-52). Pure rules over contests.json, tested in tests/events.test.js.
// The player's timing makes the score; the rivals' scores are known before the start (the same all
// day), so nothing is decided by chance at the end.
import { hashString } from './TimeSystem.js';

export const createContests = () => ({ day: null, today: 0, cups: {}, best: {} });

/** Cup ids in order: bronze, silver, gold. */
export const cupOrder = (cfg) => Object.keys(cfg.cups).sort((a, b) => cfg.cups[a].order - cfg.cups[b].order);
/** How high the best cup in a contest is: 0 none, 1 bronze ... 3 gold. */
export const cupLevel = (cfg, rec, contest) => Math.max(0, ...cupOrder(cfg).map((c, i) => (rec?.cups?.[contest]?.[c] ? i + 1 : 0)));
/** Cups won, over all contests. */
export const cupCount = (rec) => Object.values(rec?.cups ?? {}).reduce((n, c) => n + Object.keys(c).length, 0);

/**
 * Why a cup cannot be entered yet: 'locked' (win the one before it), 'tricks' (the pet knows too few),
 * or null. ctx: { tricks: how many tricks the pet knows }.
 */
export function cupBlocked(cfg, rec, contest, cup, { tricks = 0 } = {}) {
  const order = cupOrder(cfg);
  const i = order.indexOf(cup);
  if (i < 0) return 'locked';
  if (i > 0 && !rec?.cups?.[contest]?.[order[i - 1]]) return 'locked';
  if ((cfg.contests[contest].tricks?.[cup] ?? 0) > tricks) return 'tricks';
  return null;
}

/** The three rivals of a contest today: [{ name, creature, score }], best first. */
export function rivalsFor(cfg, contest, cup, day) {
  const pool = [...cfg.rivals];
  let seed = hashString(`contest:${contest}:${cup}:${day}`);
  return cfg.cups[cup].rivals.map((base) => {
    const [who] = pool.splice(seed % pool.length, 1);
    seed = Math.imul(seed ^ (seed >>> 13), 16777619) >>> 0;
    const score = base + (seed % 7) - 3;
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519) >>> 0;
    return { ...who, score };
  }).sort((a, b) => b.score - a.score);
}

/** What a tap is worth from how far off it was (ms): { grade, worth }. */
export function grade(def, off) {
  const ms = Math.abs(off);
  for (const [id, g] of Object.entries(def.grades)) if (ms <= g.ms) return { grade: id, worth: g.worth };
  return { grade: 'miss', worth: 0 };
}

/** The points out of 90 the player's timing earns: `worths` = one number 0..1 for every obstacle or move. */
export const skillScore = (cfg, worths) => (worths.length ? Math.round((worths.reduce((a, b) => a + b, 0) / worths.length) * (100 - cfg.petBonus)) : 0);

/** What the pet itself adds (0..petBonus): half for practice, half for how it feels. */
export function petBonus(cfg, contest, { tricks = 0, allTricks = 7, courseRuns = 0, needs = {} } = {}) {
  const p = cfg.contests[contest].pet ?? {};
  const practice = p.tricks ? tricks / allTricks : p.courseRuns ? courseRuns / p.courseRuns : 0;
  const mood = ((needs.happiness ?? 50) + (p.energy ? needs.energy ?? 50 : needs.affection ?? 50)) / 200;
  return Math.round(cfg.petBonus * (0.5 * Math.min(1, practice) + 0.5 * Math.min(1, mood)));
}

/** Everyone in order, the player first when level: [{ name, creature, score, you }] and the player's place (1..4). */
export function standings(rivals, player) {
  const list = [...rivals.map((r) => ({ ...r, you: false })), { ...player, you: true }].sort((a, b) => b.score - a.score || Number(b.you) - Number(a.you));
  return { list, place: list.findIndex((e) => e.you) + 1 };
}

/** Coins for a place that is not a first cup win. */
export function placeCoins(cfg, cup, place, enteredToday) {
  const coins = cfg.cups[cup].place[place - 1] ?? 0;
  return enteredToday >= cfg.paidPerDay ? Math.round(coins * cfg.reducedMultiplier) : coins;
}
