// Several pets in one home and the collection book (ADR-40). Pure functions over the save data and
// src/data/family.json, tested in tests/family.test.js.
//
// `data.pet` is the pet the player is with; everything in the game that needs care is about that
// one. `data.family` holds the other pets as the same kind of record. They live in the home too:
// they grow up, wander from room to room and look after themselves until the player is with them.
import { hashString } from './TimeSystem.js';

/** Every pet of the home, oldest first. */
export function allPets(data) {
  return [data?.pet, ...(data?.family ?? [])].filter(Boolean).sort((a, b) => a.bornAt - b.bornAt || (a.uid < b.uid ? -1 : 1));
}

/** The player is now with pet `uid`; the one they were with joins the others. Returns it, or null. */
export function swapPet(data, uid) {
  const i = data.family.findIndex((p) => p.uid === uid);
  if (i < 0) return null;
  const [next] = data.family.splice(i, 1);
  if (data.pet) data.family.push(data.pet);
  data.pet = next;
  return next;
}

/** Needs of a pet that is not being played with: they drift slowly to a calm middle. */
export function restNeeds(needs, seconds, cfg) {
  const step = (cfg.rest.perHour * Math.max(0, seconds)) / 3600;
  const out = { ...needs };
  for (const [k, calm] of Object.entries(cfg.rest.calm)) {
    const v = out[k] ?? calm;
    out[k] = v < calm ? Math.min(calm, v + step) : Math.max(calm, v - step);
  }
  return out;
}

// ------------------------------------------------------------------ who is where
export const petsIn = (family, roomId) => family.filter((p) => p.position?.room === roomId);

/**
 * Where a pet goes next: another room that still has space, preferably the one the player is in.
 * null = out exploring (a big family does not fit in the house at once).
 */
export function nextRoom(family, pet, roomIds, { here = null } = {}, cfg, random = Math.random) {
  const { perRoom, followWeight } = cfg.roam;
  const open = roomIds.filter((id) => id !== pet.position?.room && petsIn(family, id).filter((p) => p !== pet).length < perRoom);
  if (!open.length) return null;
  const weight = (id) => (id === here ? followWeight : 1);
  let r = random() * open.reduce((s, id) => s + weight(id), 0);
  for (const id of open) {
    r -= weight(id);
    if (r < 0) return id;
  }
  return open.at(-1);
}

/** Pets that feel like a walk change rooms. Returns [{ pet, from, to }]. */
export function roam(family, roomIds, where, cfg, now = Date.now(), random = Math.random) {
  const moves = [];
  const [min, max] = cfg.roam.minutes;
  const later = () => now + (min + random() * (max - min)) * 60_000;
  for (const pet of family) {
    if (!pet.roamAt) pet.roamAt = later();
    if (now < pet.roamAt) continue;
    pet.roamAt = later();
    const from = pet.position?.room ?? null;
    // the last one with the player mostly stays, so there is usually some company
    if (from && from === where.here && petsIn(family, from).length === 1 && random() < cfg.roam.stayChance) continue;
    const to = nextRoom(family, pet, roomIds, where, cfg, random);
    if (to === null && from !== null) continue; // everywhere else is full: stay
    if (to === from) continue;
    pet.position = { ...pet.position, room: to, x: null, y: null }; // (anywhere in the room)
    moves.push({ pet, from, to });
  }
  return moves;
}

/** Nobody is left in a crowd: pets leave a room that is too full (the ones there longest first). */
export function spread(family, roomIds, cfg, random = Math.random) {
  for (const id of roomIds) {
    for (const pet of petsIn(family, id).slice(0, -cfg.roam.perRoom)) {
      pet.position = { ...pet.position, room: nextRoom(family, pet, roomIds, {}, cfg, random), x: null, y: null };
    }
  }
}

// ------------------------------------------------------------------ eggs
/** Coins for another egg. The first one beside a pet is a present. */
export function eggPrice(cfg, eggDef, { free = false } = {}) {
  return free ? 0 : cfg.eggs.prices[eggDef.rarity] ?? 0;
}

/** The same egg, but creatures that are not in the book yet are more likely to be inside. */
export const eggForFamily = (cfg, eggDef, book) => ({
  ...eggDef, pool: eggDef.pool.map((e) => ({ ...e, weight: (e.weight ?? 1) * (book[e.creature] ? 1 : cfg.eggs.newWeight) })),
});

/** Repeatable random numbers, so the eggs on offer stay the same all day. */
export function seededRandom(key) {
  let s = hashString(key) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ the collection book
/**
 * Write a pet into the book: book[creatureId] = { at, pets, forms: { form: { at, name } } }.
 * `hatched` counts it as a new pet of its kind. Returns what was new.
 */
export function recordInBook(book, pet, { hatched = false } = {}) {
  const creature = !book[pet.creatureId];
  const page = (book[pet.creatureId] ??= { at: pet.bornAt, pets: 0, forms: {} });
  if (hatched) page.pets += 1;
  const form = pet.evolution?.form ?? null;
  const isNew = !!form && !page.forms[form];
  if (isNew) page.forms[form] = { at: pet.evolution.evolvedAt ?? pet.bornAt, name: pet.name };
  return { creature, form: isNew ? form : null };
}

export const formsOf = (creature, formOrder) => formOrder.filter((f) => (creature.evolution?.forms ?? formOrder).includes(f));

/**
 * How full the book is: { creatures, allCreatures, forms, allForms, rare, allRare, looks, allLooks }.
 * Rare forms (ADR-51) every creature can take; looks are the coat patterns and eye colours seen.
 */
export function bookProgress(book, creatures, formOrder, { rare = [], looks = null } = {}) {
  const out = { creatures: 0, allCreatures: 0, forms: 0, allForms: 0, rare: 0, allRare: 0, looks: 0, allLooks: 0 };
  const lookCount = looks ? Object.keys(looks.patterns).length + Object.keys(looks.eyes).length : 0;
  for (const [id, c] of Object.entries(creatures)) {
    const forms = formsOf(c, formOrder);
    out.allCreatures += 1;
    out.allForms += forms.length;
    out.allRare += rare.length;
    out.allLooks += lookCount;
    if (!book?.[id]) continue;
    out.creatures += 1;
    out.forms += forms.filter((f) => book[id].forms?.[f]).length;
    out.rare += rare.filter((f) => book[id].forms?.[f]).length;
    if (looks) out.looks += Object.keys(book[id].looks?.patterns ?? {}).filter((p) => looks.patterns[p]).length + Object.keys(book[id].looks?.eyes ?? {}).filter((e) => looks.eyes[e]).length;
  }
  return out;
}

/** Write a pet's coat pattern and eye colour into its creature's page (ADR-51). Returns what was new. */
export function recordLook(book, pet) {
  const page = book[pet.creatureId];
  if (!page || !pet.look) return { pattern: null, eyes: null };
  const looks = (page.looks ??= { patterns: {}, eyes: {} });
  const out = { pattern: null, eyes: null };
  if (pet.look.pattern && !looks.patterns[pet.look.pattern]) { looks.patterns[pet.look.pattern] = pet.uid; out.pattern = pet.look.pattern; }
  if (pet.look.eyes && !looks.eyes[pet.look.eyes]) { looks.eyes[pet.look.eyes] = pet.uid; out.eyes = pet.look.eyes; }
  return out;
}

/** Names of the eggs a creature can hatch from. */
export const eggsWith = (eggs, creatureId) => Object.values(eggs).filter((e) => e.pool.some((p) => p.creature === creatureId)).map((e) => e.name);
