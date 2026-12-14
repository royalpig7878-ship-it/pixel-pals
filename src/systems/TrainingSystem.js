// Tricks (ADR-32). Pure functions over tricks.json and the pet record:
//   pet.tricks = { trickId: { xp, learnedAt } }, pet.training = { day, lessons, shown }

export const trickXp = (pet, id) => pet.tricks?.[id]?.xp ?? 0;
export const knows = (pet, id) => !!pet.tricks?.[id]?.learnedAt;
export const learnedTricks = (cfg, pet) => trickList(cfg, pet).filter((t) => t.learned).map((t) => t.id);

export function trickList(cfg, pet) {
  return Object.entries(cfg.tricks)
    .sort((a, b) => a[1].order - b[1].order)
    .map(([id, def]) => {
      const missing = (def.requires ?? []).filter((r) => !knows(pet, r));
      return { id, def, xp: trickXp(pet, id), progress: Math.min(1, trickXp(pet, id) / cfg.learnAt), learned: knows(pet, id), locked: missing.length > 0, missing };
    });
}

/** Today's training record (lessons and the paid show reset every local day). */
export function trainingDay(pet, day) {
  if (pet.training?.day !== day) pet.training = { day, lessons: 0, shown: false };
  return pet.training;
}

/** Why there can be no lesson right now (null = go ahead). */
export function cannotTrain(cfg, pet, id, day) {
  const t = trickList(cfg, pet).find((e) => e.id === id);
  if (!t) return 'unknown';
  if (t.learned) return 'learned';
  if (t.locked) return 'locked';
  if (trainingDay(pet, day).lessons >= cfg.lessonsPerDay) return 'enough';
  return null;
}

/** Happy pets that take to training learn faster. */
export function lessonGain(cfg, pet, random = Math.random) {
  const nature = cfg.personality[pet.personality.primary] ?? 1;
  const mood = 0.7 + 0.5 * Math.min(1, (pet.needs.happiness ?? 50) / 80);
  return Math.max(5, Math.round(cfg.lessonXp * nature * mood * (0.85 + random() * 0.3)));
}

/** One lesson: { gain, xp, learned } (learned = just now). */
export function lesson(cfg, pet, id, day, now = Date.now(), random = Math.random) {
  if (cannotTrain(cfg, pet, id, day)) return null;
  const rec = ((pet.tricks ??= {})[id] ??= { xp: 0, learnedAt: null });
  const gain = lessonGain(cfg, pet, random);
  rec.xp = Math.min(cfg.learnAt, rec.xp + gain);
  pet.training.lessons += 1;
  const learned = rec.xp >= cfg.learnAt;
  if (learned) rec.learnedAt = now;
  return { gain, xp: rec.xp, learned };
}

/** Coins for a show: only the first one each day, more with more tricks. */
export function showReward(cfg, pet, day) {
  if (trainingDay(pet, day).shown) return 0;
  return Math.min(cfg.show.maxCoins, cfg.show.coinsPerTrick * learnedTricks(cfg, pet).length);
}
