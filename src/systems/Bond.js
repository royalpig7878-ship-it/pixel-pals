// Bond (ADR-47): a long-term relationship with each pet, separate from the Affection need.
// Pure functions on a bond record { points, level, day, today, clock, presentDay }; data in bond.json.
import { dayKey } from './TimeSystem.js';

export const createBond = () => ({ points: 0, level: 1, day: null, today: {}, clock: 0, presentDay: null });

/** Level (1-based) for a points total. */
export function levelFor(points, cfg) {
  let level = 1;
  cfg.levels.forEach((l, i) => { if (points >= l.at) level = i + 1; });
  return level;
}

/** Today's counters, started afresh on a new day. */
function today(bond, now) {
  const day = dayKey(now);
  if (bond.day !== day) {
    bond.day = day;
    bond.today = {};
  }
  return bond.today;
}

/**
 * Something meaningful happened. Adds the source's points unless today's limit for it (or for the
 * whole day) is used up. Returns { gained, level, levelUp } (levelUp = the new level or null).
 */
export function gainBond(bond, cfg, source, now = Date.now()) {
  const src = cfg.sources[source];
  if (!src) throw new Error(`Unknown bond source '${source}'`);
  const t = today(bond, now);
  const times = t[source] ?? 0;
  const total = t._points ?? 0;
  let gained = 0;
  if (times < src.perDay) {
    gained = src.uncapped ? src.points : Math.max(0, Math.min(src.points, cfg.dailyMax - total));
  }
  if (gained > 0) {
    t[source] = times + 1;
    t._points = total + (src.uncapped ? 0 : gained);
    bond.points += gained;
  }
  const level = levelFor(bond.points, cfg);
  const levelUp = level > bond.level ? level : null;
  bond.level = Math.max(bond.level, level);
  return { gained, level: bond.level, levelUp };
}

/** Time with the game open and the pet awake. Returns how many `time` gains are due (usually 0). */
export function tickTogether(bond, cfg, seconds) {
  bond.clock = (bond.clock ?? 0) + seconds;
  const step = cfg.timeMinutes * 60;
  let due = 0;
  while (bond.clock >= step) {
    bond.clock -= step;
    due += 1;
  }
  return due;
}

/** What the journal shows: { level, name, points, progress 0-1, next: {name, at, unlock} | null, unlock }. */
export function bondInfo(bond, cfg) {
  const level = bond?.level ?? 1;
  const points = bond?.points ?? 0;
  const here = cfg.levels[level - 1];
  const next = cfg.levels[level] ?? null;
  const progress = next ? Math.min(1, (points - here.at) / (next.at - here.at)) : 1;
  return { level, name: here.name, points, progress, next, unlock: here.unlock };
}

/** Activities the bond has unlocked so far (shown in the Play menu wherever the pet is). */
export const bondActivities = (bond, cfg) =>
  cfg.levels.slice(0, bond?.level ?? 1).filter((l) => l.activity).map((l) => l.activity);

/** Best Friend and up: one present a day. */
export const presentDue = (bond, cfg, now = Date.now()) =>
  (bond?.level ?? 1) >= 4 && bond.presentDay !== dayKey(now) && !!cfg.present;
