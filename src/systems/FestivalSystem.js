// Festivals (ADR-52): five a year, about two weeks each, always on the same days. Pure rules over
// festivals.json, tested in tests/events.test.js. Missing one costs nothing: tokens and prizes are
// kept, and what was not won can be won the next time.
import { dayKey, hashString } from './TimeSystem.js';

const DAY = 86_400_000;
const at = (year, md) => { const [m, d] = md.split('-').map(Number); return new Date(year, m - 1, d); };

/** The dates of a festival around `date`: { start, end } (end = midnight after the last day), and the year it began. */
function edition(def, date) {
  const wraps = def.to < def.from;
  for (const year of [date.getFullYear() - 1, date.getFullYear(), date.getFullYear() + 1]) {
    const start = at(year, def.from), last = at(wraps ? year + 1 : year, def.to);
    const end = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
    if (date < end) return { start, end, year };
  }
  return null;
}

/** The festival that is on: { id, def, year, daysLeft } (1 = the last day), or null. */
export function festivalOn(cfg, now) {
  const date = new Date(now);
  for (const [id, def] of Object.entries(cfg?.festivals ?? {})) {
    const e = edition(def, date);
    if (e && date >= e.start) return { id, def, year: e.year, daysLeft: Math.ceil((e.end - date) / DAY - 0.05) };
  }
  return null;
}

/** The next festival to come: { id, def, start, days } (days until it starts). */
export function nextFestival(cfg, now) {
  const date = new Date(now);
  const today = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Object.entries(cfg.festivals)
    .map(([id, def]) => { let { start } = edition(def, date); if (start <= date) start = edition(def, new Date(edition(def, date).end.getTime() + DAY)).start; return { id, def, start, days: Math.round((start - today) / DAY) }; })
    .sort((a, b) => a.start - b.start)[0];
}

/** One festival's record: tokens of all years, this year's, prizes won, and today's counts. */
export const createFestival = () => ({ tokens: 0, year: null, earned: 0, claimed: {}, yearly: null, day: null, found: [], plays: 0, bonus: 0 });

/** Bring a record up to today (a new day: new things to find; a new year: this year's count starts again). */
export function openFestival(rec, { year }, now) {
  if (rec.year !== year) Object.assign(rec, { year, earned: 0 });
  const day = dayKey(now);
  if (rec.day !== day) Object.assign(rec, { day, found: [], plays: 0, bonus: 0 });
  return rec;
}

export function addTokens(rec, n) {
  rec.tokens += n;
  rec.earned += n;
  return n;
}

/** Tokens for a game at the stall. */
export const playTokens = (cfg, stars, playsBefore) => (playsBefore >= cfg.paidPlays ? cfg.extraPlay : cfg.playTokens[stars] ?? 0);

/**
 * Today's things to find: [{ i, room, u, v }] (u, v = 0..1 across the floor of the room). The same all
 * day for the same save.
 */
export function findsToday(cfg, id, day, seed = '') {
  const { rooms } = cfg.festivals[id];
  return Array.from({ length: cfg.finds.perDay }, (_, i) => {
    const h = hashString(`fest:${seed}:${id}:${day}:${i}`);
    return { i, room: rooms[i % rooms.length], u: (h % 1000) / 1000, v: ((h >>> 10) % 1000) / 1000 };
  });
}

/** The prizes in order with how far along they are: [{ i, def, won, ready }]. */
export const prizeList = (cfg, id, rec) => cfg.festivals[id].prizes.map((def, i) => ({ i, def, won: !!rec.claimed[i], ready: !rec.claimed[i] && rec.tokens >= def.at }));

/** This year's present: { at, coins, won, ready }. */
export function yearlyPrize(cfg, rec) {
  const won = rec.yearly === rec.year;
  return { ...cfg.yearly, won, ready: !won && rec.earned >= cfg.yearly.at };
}
