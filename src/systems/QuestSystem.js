// Quests (expansion phase 4, ADR-49). Pure functions over the save and quests.json.
// - Daily quests are the daily tasks (ProgressionSystem), shown on the journal's Quests page.
// - Personal quests belong to one pet: a few at a time, picked for its personality and how far
//   along it is, never one it cannot do with what the player has. Saved in pet.quests.
// - Long-term quests belong to the player and come in steps. Saved in player.quests.
// Rewards are claimed by the player. A claim marks the quest first and pays second, so a reward
// can never be paid twice (and a reload cannot repeat it: the mark is saved with the coins).
import { statValue } from './ProgressionSystem.js';
import { hashString } from './TimeSystem.js';

export const createPetQuests = () => ({ active: [], done: {}, counts: {} });
export const createPlayerQuests = () => ({ long: {} });

/** Count something this pet did with the player (counted from when a quest starts). */
export function countFor(pet, key, n = 1) {
  if (!pet) return;
  const q = (pet.quests ??= createPetQuests());
  q.counts[key] = (q.counts[key] ?? 0) + n;
}

/**
 * The value of a progress key.
 * - `pet:<key>`        something counted for this pet (relative: minus the value when the quest started)
 * - `petTricks`        tricks this pet knows;  `bond`: its bond level;  `rooms`: rooms it did something in with you;
 *                      `petStage`: how grown up it is (0 baby ... 4 elder)
 * - `petMemory:<type>` memories of that type for this pet
 * - `stage`            the furthest any pet has grown (1 child ... 4 elder)
 * - `owned:<set>`      pieces of a furniture collection the player owns (in storage or placed)
 * - `recipes`          different recipes cooked
 * - anything else: ProgressionSystem.statValue (creatures, forms, treasures...)
 * ctx: { content, owns(id) -> bool }
 */
export function questValue(data, pet, key, ctx) {
  const counts = pet?.quests?.counts ?? {};
  if (key.startsWith('pet:')) return counts[key.slice(4)] ?? 0;
  if (key === 'petTricks') return Object.values(pet?.tricks ?? {}).filter((t) => t.learnedAt).length;
  if (key === 'bond') return pet?.bond?.level ?? 1;
  if (key === 'petStage') return Object.keys(ctx.content.evolution?.stages ?? {}).indexOf(pet?.stage);
  if (key === 'rooms') return Object.keys(counts).filter((k) => k.startsWith('room:')).length;
  if (key.startsWith('petMemory:')) {
    const type = key.slice(10);
    return data.memories.filter((m) => m.type === type && (m.pet ?? data.pet?.uid) === pet?.uid).length;
  }
  if (key === 'stage') return bestStage(data, ctx.content);
  if (key.startsWith('owned:')) return (ctx.content.quests.collections[key.slice(6)]?.pieces ?? []).filter((id) => ctx.owns(id)).length;
  if (key === 'recipes') return Object.keys(data.player.stats ?? {}).filter((k) => k.startsWith('recipe:')).length;
  return statValue(data, key);
}

/** How far any pet has grown up: 0 baby, 1 child, 2 teen, 3 adult, 4 elder. */
export function bestStage(data, content) {
  const order = Object.keys(content.evolution?.stages ?? {});
  const seen = [data.pet, ...(data.family ?? [])].filter(Boolean).map((p) => p.stage);
  for (const m of data.memories) if ((m.type === 'grew' || m.type === 'evolution') && m.stage) seen.push(m.stage);
  return Math.max(0, ...seen.map((s) => order.indexOf(s)));
}

const partsOf = (def) => def.parts ?? [{ progress: def.progress, goal: def.goal }];
const relative = (key) => key.startsWith('pet:');

/** Progress of one active personal quest: { parts: [{text, value, goal}], value, goal, complete }. */
export function personalProgress(data, pet, entry, def, ctx) {
  const parts = partsOf(def).map((p, i) => {
    const raw = questValue(data, pet, p.progress, ctx) - (relative(p.progress) ? entry.base?.[i] ?? 0 : 0);
    return { text: p.text ?? null, value: Math.max(0, Math.min(p.goal, raw)), goal: p.goal };
  });
  const value = parts.reduce((n, p) => n + p.value, 0), goal = parts.reduce((n, p) => n + p.goal, 0);
  return { parts, value, goal, complete: parts.every((p) => p.value >= p.goal) };
}

/**
 * Can this pet do this quest now? Not done before, its (discovered) personality, old enough, close enough,
 * and everything it needs is there (ctx.has(requirement)). A quest that is already complete
 * (e.g. the favourite food was found before quests existed) is not handed out.
 */
export function eligible(data, pet, def, ctx) {
  const q = pet.quests ?? createPetQuests();
  if (q.done[def.id] || q.active.some((a) => a.id === def.id)) return false;
  // a personality quest only once that trait has been discovered (it would give it away)
  const p = pet.personality ?? {};
  const known = [p.revealed && p.primary, p.secondaryRevealed && p.secondary].filter(Boolean);
  if (def.personality && !def.personality.some((id) => known.includes(id))) return false;
  const order = Object.keys(ctx.content.evolution?.stages ?? {});
  if (def.minStage && order.indexOf(pet.stage) < order.indexOf(def.minStage)) return false;
  if (def.minBond && (pet.bond?.level ?? 1) < def.minBond) return false;
  if (!(def.requires ?? []).every((r) => ctx.has(r))) return false;
  return !partsOf(def).every((part) => !relative(part.progress) && questValue(data, pet, part.progress, ctx) >= part.goal);
}

/**
 * Fill the pet's quest list: a personality quest as soon as that trait is discovered (on top of
 * the rest), and up to `active` others (quests.json), earliest tier first, in an order of its own
 * (a hash of the pet and the quest). Returns the new entries.
 */
export function assignQuests(data, pet, cfg, ctx, now = Date.now()) {
  const q = (pet.quests ??= createPetQuests());
  const added = [];
  const rank = (d) => [d.personality ? 0 : 1, d.tier ?? 1, hashString(`${pet.uid}:${d.id}`)];
  const pool = cfg.personal.filter((d) => eligible(data, pet, d, ctx))
    .sort((a, b) => { const [x, y] = [rank(a), rank(b)]; return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; });
  const isPersonal = (id) => !!cfg.personal.find((d) => d.id === id)?.personality;
  for (const def of pool) {
    if (!def.personality && q.active.filter((a) => !isPersonal(a.id)).length >= cfg.active) continue;
    const entry = { id: def.id, at: now, base: partsOf(def).map((p) => (relative(p.progress) ? questValue(data, pet, p.progress, ctx) : 0)) };
    q.active.push(entry);
    added.push(entry);
  }
  return added;
}

/** Take a finished personal quest off the list. Returns its definition, or null (not there / not finished). */
export function finishPersonal(data, pet, cfg, id, ctx, now = Date.now()) {
  const q = pet?.quests;
  const i = q?.active.findIndex((a) => a.id === id) ?? -1;
  const def = cfg.personal.find((d) => d.id === id);
  if (i < 0 || !def || !personalProgress(data, pet, q.active[i], def, ctx).complete) return null;
  q.active.splice(i, 1);
  q.done[id] = now;
  return def;
}

// ------------------------------------------------------------------ long-term quests
/** { step (index of the next step), steps, value, goal, complete (this step), finished (all steps) }. */
export function longProgress(data, def, ctx) {
  const rec = data.player.quests?.long?.[def.id] ?? { step: 0 };
  const steps = def.steps.length;
  const value = questValue(data, data.pet, def.progress, ctx);
  if (rec.step >= steps) return { step: steps, steps, value, goal: def.steps[steps - 1].goal, complete: false, finished: true };
  const goal = def.steps[rec.step].goal;
  return { step: rec.step, steps, value: Math.min(value, goal), goal, complete: value >= goal, finished: false };
}

/** Move a long-term quest on by one step. Returns the step claimed ({goal, reward}) or null. */
export function finishLongStep(data, def, ctx, now = Date.now()) {
  const p = longProgress(data, def, ctx);
  if (!p.complete) return null;
  const long = ((data.player.quests ??= createPlayerQuests()).long ??= {});
  const rec = (long[def.id] ??= { step: 0 });
  rec.step = p.step + 1;
  rec.at = now;
  return def.steps[p.step];
}

/** "60 coins, Straw Hat and 2 Carrot Seeds" */
export function rewardText(reward, nameOf) {
  const parts = [];
  if (reward.coins) parts.push(`${reward.coins} coins`);
  for (const [id, n] of Object.entries(reward.items ?? {})) parts.push(n > 1 ? `${n} ${nameOf(id)}` : nameOf(id));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? '';
}
