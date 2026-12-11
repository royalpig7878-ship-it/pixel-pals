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
