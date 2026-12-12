// Real-world clock helpers: time-of-day phases and friendly durations.

export const DAY_PHASES = ['morning', 'day', 'evening', 'night'];

export function dayPhaseFor(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 6 && h < 10) return 'morning';
  if (h >= 10 && h < 17.5) return 'day';
  if (h >= 17.5 && h < 20.5) return 'evening';
  return 'night';
}

/** "3d 4h", "2h 15m", "12m", "just now" */
export function formatDuration(ms) {
  const totalMin = Math.floor(ms / 60000);
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return 'just now';
}

/** Live countdown: "4:07" under an hour, "1h 05m" above. */
export function formatCountdown(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Compact age label used in the HUD: "2d", "5h", "12m", "new". */
export function formatAge(ms) {
  const totalMin = Math.floor(ms / 60000);
  if (totalMin >= 1440) return `${Math.floor(totalMin / 1440)}d`;
  if (totalMin >= 60) return `${Math.floor(totalMin / 60)}h`;
  if (totalMin >= 1) return `${totalMin}m`;
  return 'new';
}

/** Local calendar day "2026-12-11": daily tasks, the shop and care streaks reset at local midnight. */
export function dayKey(now = Date.now()) {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Small stable hash of a string (seeds the daily tasks and the shop's daily special). */
export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
