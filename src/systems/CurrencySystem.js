// Coins (Phase 6, ADR-22). Pure functions over the saved `player` record:
// { coins, stats: { coinsEarned, ... }, ledger: [{ at, amount, reason }] }.
// Every coin that enters or leaves goes through earn() / spend(), so the ledger and the
// "coins earned" statistic (achievements) can never drift from the balance.

export function ensureWallet(player) {
  player.coins ??= 0;
  player.stats ??= {};
  player.ledger ??= [];
  return player;
}

function log(player, amount, reason, now, size) {
  player.ledger.push({ at: now, amount, reason });
  if (player.ledger.length > size) player.ledger.splice(0, player.ledger.length - size);
}

/** Add coins. Returns the amount actually added (whole, non-negative). */
export function earn(player, amount, reason = '', now = Date.now(), { ledgerSize = 30 } = {}) {
  ensureWallet(player);
  const n = Math.max(0, Math.round(amount));
  if (!n) return 0;
  player.coins += n;
  player.stats.coinsEarned = (player.stats.coinsEarned ?? 0) + n;
  log(player, n, reason, now, ledgerSize);
  return n;
}

export const canAfford = (player, amount) => (player.coins ?? 0) >= amount;

/** Take coins. Returns false (and changes nothing) when the player cannot afford it. */
export function spend(player, amount, reason = '', now = Date.now(), { ledgerSize = 30 } = {}) {
  ensureWallet(player);
  const n = Math.max(0, Math.round(amount));
  if (!canAfford(player, n)) return false;
  player.coins -= n;
  player.stats.coinsSpent = (player.stats.coinsSpent ?? 0) + n;
  log(player, -n, reason, now, ledgerSize);
  return true;
}
