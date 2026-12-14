// Mini-game rules (Phase 6, ADR-24): who may play, stars, rewards, personal bests, and the
// pure parts of the games themselves (memory board, scoring). The games' real-time parts live in
// src/minigames/ and only report a score.

/** Reason the pet can't play right now, or null. */
export function cannotPlay(pet, cfg) {
  if (!pet) return 'nopet';
  if (pet.sleeping) return 'sleeping';
  if (pet.condition?.sick) return 'sick';
  if (pet.needs.energy < cfg.minEnergy) return 'tired';
  return null;
}

export function starsFor(def, score) {
  return def.stars.filter((s) => score >= s).length;
}

/** Pick an item from a weight table { id: weight }. */
export function weightedChoice(table, random = Math.random) {
  const entries = Object.entries(table ?? {});
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = random() * total;
  for (const [id, w] of entries) {
    r -= w;
    if (r < 0) return id;
  }
  return entries.at(-1)?.[0] ?? null;
}

/**
 * Rewards for one finished game. Coins drop to `reducedMultiplier` after `fullRewardPlays` games
 * in a day (keeps grinding one game from out-earning caring for the pet).
 */
export function gameRewards(def, cfg, score, playsToday, random = Math.random) {
  const stars = starsFor(def, score);
  let coins = Math.min(def.maxCoins, Math.round(score * def.coinsPerPoint));
  const reduced = playsToday >= cfg.fullRewardPlays;
  if (reduced) coins = Math.round(coins * cfg.reducedMultiplier);
  const chance = cfg.dropChance?.[stars] ?? 0;
  const drop = chance && random() < chance ? weightedChoice(def.drops, random) : null;
  // a game is fun even when lost, but more fun when it goes well
  const scale = 0.6 + 0.2 * stars;
  const needs = Object.fromEntries(Object.entries(def.needs).map(([k, v]) => [k, v > 0 ? Math.round(v * scale) : v]));
  return { stars, coins, reduced, drop, needs };
}

/** Record a played game: plays today, total plays, best score. */
export function recordGame(player, id, score, day) {
  player.minigames ??= {};
  const rec = (player.minigames[id] ??= { best: 0, plays: 0, day: null, today: 0 });
  if (rec.day !== day) {
    rec.day = day;
    rec.today = 0;
  }
  rec.today += 1;
  rec.plays += 1;
  const newBest = score > rec.best;
  if (newBest) rec.best = score;
  return { best: rec.best, newBest, playsToday: rec.today };
}

export function playsToday(player, id, day) {
  const rec = player.minigames?.[id];
  return rec && rec.day === day ? rec.today : 0;
}

// ------------------------------------------------------------------ memory match
/** A shuffled board of `pairs` pairs drawn from `symbols`. */
export function memoryBoard(pairs, symbols, random = Math.random) {
  const pool = [...symbols];
  const chosen = [];
  for (let i = 0; i < pairs && pool.length; i++) chosen.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  const cards = [...chosen, ...chosen];
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

/** 10 points per pair found, minus 2 per wasted try. */
export function memoryScore(matched, tries) {
  return Math.max(0, matched * 10 - Math.max(0, tries - matched) * 2);
}

// ------------------------------------------------------------------ Treasure Hunt
/** Where the chests are buried: `chests` different tiles, never side by side. */
export function treasureIsland(cols, rows, chests, random = Math.random) {
  const out = [];
  for (let guard = 0; out.length < chests && guard < 200; guard++) {
    const i = Math.floor(random() * cols * rows);
    if (!out.length || stepsToChest(cols, i, out) > 1) out.push(i);
  }
  return out;
}

/** Steps (no diagonals) from a tile to the nearest chest; Infinity when there is none. */
export function stepsToChest(cols, i, chests) {
  return Math.min(Infinity, ...chests.map((c) => Math.abs((c % cols) - (i % cols)) + Math.abs(Math.floor(c / cols) - Math.floor(i / cols))));
}
