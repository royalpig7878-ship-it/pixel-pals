// Photos in the journal (ADR-36). A photo is not an image but a small description of what was in
// view: the room's surfaces, the furniture around the pet, and the pet itself. The journal draws
// it again from the game's own art (src/ui/PhotoView.js), so a whole album fits in the save file.
// Pure functions, tested in tests/memories.test.js.

export const PHOTO_W = 96, PHOTO_H = 64;
const ROOM_W = 480, ROOM_H = 270;

/** The journal's entry for a memory type: exact, or the longest prefix ending in "_". */
export function memoryStyle(cfg, type) {
  if (cfg.types[type]) return cfg.types[type];
  const prefix = Object.keys(cfg.types).filter((k) => k.endsWith('_') && type.startsWith(k)).sort((a, b) => b.length - a.length)[0];
  return cfg.types[prefix] ?? cfg.default;
}

/** Milestone stamps: { label, icon, memory } with the first memory that counts, or null. */
export function milestones(cfg, memories) {
  return cfg.milestones.map((m) => ({ ...m, memory: memories.find((x) => m.types.includes(x.type)) ?? null }));
}

/** Top-left corner of the picture: the pet a little below the middle, never outside the room. */
export function photoView(pet) {
  const clamp = (v, max) => Math.max(0, Math.min(max, Math.round(v)));
  return { x: clamp(pet.x - PHOTO_W / 2, ROOM_W - PHOTO_W), y: clamp(pet.y - PHOTO_H * 0.8, ROOM_H - PHOTO_H) };
}

/**
 * Describe the scene around the pet.
 *   room      { id, surfaces } (resolved with the player's wallpaper and floor)
 *   pet       { x, y, sprite (texture key), frame, flip, outfit, depth, look }
 *   furniture [{ id, x, y, width, height, frame, angle, depth }]
 *   friends   other pets in the room, like `pet`
 */
export function composePhoto({ room, phase, lampOn = true, pet, furniture, friends = [], party = false }) {
  const v = photoView(pet);
  const s = room.surfaces;
  const seen = furniture
    .filter((f) => f.x + f.width / 2 > v.x && f.x - f.width / 2 < v.x + PHOTO_W && f.y > v.y && f.y - f.height < v.y + PHOTO_H)
    .sort((a, b) => a.depth - b.depth);
  const photo = {
    room: room.id,
    phase,
    at: [v.x, v.y],
    walls: ['wallpaper', 'wainscot', 'floor'].map((k) => s[k]?.texture ?? null),
    pet: [pet.sprite, pet.frame, Math.round(pet.x), Math.round(pet.y), pet.flip ? 1 : 0],
    items: seen.map((f) => [f.id, Math.round(f.x), Math.round(f.y), f.frame, ...(f.angle ? [Math.round(f.angle)] : [])]),
    behind: seen.filter((f) => f.depth <= pet.depth).length, // how many of them the pet stands in front of
  };
  const worn = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([, id]) => id));
  const outfit = worn(pet.outfit);
  if (Object.keys(outfit).length) photo.outfit = outfit;
  // its coat pattern, eye colour and trait (ADR-51)
  const lookOf = (l) => (l ? { pattern: l.pattern, eyes: l.eyes, ...(l.trait ? { trait: l.trait } : {}) } : null);
  if (pet.look) photo.look = lookOf(pet.look);
  // [texture key, frame, x, y, flip, furniture behind it, behind the pet?, outfit?]
  const inPhoto = friends
    .filter((f) => f.x > v.x - 12 && f.x < v.x + PHOTO_W + 12 && f.y > v.y && f.y < v.y + PHOTO_H + 16)
    .sort((a, b) => a.depth - b.depth);
  if (inPhoto.some((f) => f.look)) photo.friendLooks = inPhoto.map((f) => lookOf(f.look));
  const company = inPhoto
    .map((f) => {
      const o = worn(f.outfit);
      return [f.sprite, f.frame, Math.round(f.x), Math.round(f.y), f.flip ? 1 : 0, seen.filter((s2) => s2.depth <= f.depth).length, f.depth <= pet.depth ? 1 : 0, ...(Object.keys(o).length ? [o] : [])];
    });
  if (company.length) photo.friends = company;
  if (!lampOn) photo.dark = 1;
  if (party) photo.party = 1;
  return photo;
}

/**
 * Keep at most `max` photos: ordinary automatic ones go first, then milestones, the player's own
 * photos last; the oldest of each first. Returns the memories that lost their photo.
 */
export function trimPhotos(memories, max, isMilestone = () => false) {
  const withPhoto = memories.filter((m) => m.photo);
  const rank = (m) => (m.type === 'photo' ? 2 : isMilestone(m) ? 1 : 0);
  const drop = withPhoto.sort((a, b) => rank(a) - rank(b) || a.at - b.at).slice(0, Math.max(0, withPhoto.length - max));
  for (const m of drop) delete m.photo;
  return drop;
}
