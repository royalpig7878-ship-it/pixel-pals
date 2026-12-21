// Weather, seasons and the daily routine (ADR-48). Pure: data in weather.json and routines.json.
import { dayKey, hashString } from './TimeSystem.js';

// ------------------------------------------------------------------ seasons and weather
/** spring | summer | autumn | winter, from the calendar month (the south has them the other way round). */
export function seasonFor(date, cfg) {
  let month = date.getMonth() + 1;
  if (cfg.hemisphere === 'south') month = ((month + 5) % 12) + 1;
  return Object.keys(cfg.seasons).find((s) => cfg.seasons[s].includes(month)) ?? 'spring';
}

/** Which `changeHours` block of the day a time falls in (0 = from midnight). */
export const weatherBlock = (date, cfg) => Math.floor(date.getHours() / cfg.changeHours);

/**
 * The weather at a moment: { kind, season, ...kind's settings }. The same all through one block of
 * hours, picked from the season's chances with a stable random number from the date and `seed`.
 */
export function weatherFor(now, cfg, seed = '') {
  const date = new Date(now);
  const season = seasonFor(date, cfg);
  const chances = cfg.chances[season];
  const total = Object.values(chances).reduce((a, b) => a + b, 0);
  let roll = (hashString(`weather:${seed}:${dayKey(now)}:${weatherBlock(date, cfg)}`) / 2 ** 32) * total;
  let kind = Object.keys(chances)[0];
  for (const [k, n] of Object.entries(chances)) {
    if (roll < n) { kind = k; break; }
    roll -= n;
  }
  return { kind, season, ...cfg.kinds[kind] };
}

/** A weather of a given kind (debug, tests). */
export const weatherOf = (kind, season, cfg) => ({ kind, season, ...cfg.kinds[kind] });

/** "Sunny", "Clear" at night, "Rainy"... */
export const weatherLabel = (w, phase) => (phase === 'night' && w.nightLabel ? w.nightLabel : w.label);

/** Seasonal decorations up on `date`. */
export const decorationsFor = (date, cfg) => (cfg.decorations ?? []).filter((d) => d.months.includes(date.getMonth() + 1));

// ------------------------------------------------------------------ daily routine
const inPeriod = (h, p) => (p.from <= p.to ? h >= p.from && h < p.to : h >= p.from || h < p.to);

/** The routine period for a time of day (routines.json). */
export function routinePeriod(date, cfg) {
  const h = date.getHours() + date.getMinutes() / 60;
  return cfg.periods.find((p) => inPeriod(h, p)) ?? cfg.periods[0];
}

/** Behaviour weights nudged by the period of the day. */
export function routineWeights(weights, period) {
  const out = { ...weights };
  for (const [name, k] of Object.entries(period.weights ?? {})) if (out[name] !== undefined) out[name] *= k;
  return out;
}

/** The day the period started on (a night that began yesterday evening belongs to yesterday). */
export function periodDay(date, period) {
  const back = period.from > period.to && date.getHours() < period.to ? 86_400_000 : 0;
  return dayKey(date.getTime() - back);
}

/** Has the pet had this period's moment yet? `record` is pet.habits.routine. */
export const momentDone = (record, date, period) => !!record?.done?.includes(`${periodDay(date, period)}:${period.id}`);

/** Note the moment as done (keeps only the last few). */
export function markMoment(habits, date, period) {
  const r = (habits.routine ??= { done: [] });
  r.done = [...r.done.filter((k) => k !== `${periodDay(date, period)}:${period.id}`), `${periodDay(date, period)}:${period.id}`].slice(-10);
  return r;
}

/** Chance per choice that the pet starts the period's moment now. */
export function momentChance(cfg, period, personality) {
  if (!period.moment) return 0;
  return Math.min(1, cfg.chance * (cfg.personality?.[personality]?.[period.moment] ?? 1));
}
