// Room customization (Phase 7, ADR-26). Pure functions over rooms.json, furniture.json and
// surfaces.json plus the saved layouts, so every rule is unit-tested without Phaser.
//
// rooms.json holds each room's DEFAULT layout. A save only stores a room once the player has
// changed it:
//   home.layouts[roomId] = { items?: [{ uid, id, x, y }], wallpaper?, panel?, floor? }
// Doors are never part of a layout: they always come from rooms.json, so the house stays
// connected. Pieces that are not standing in a room are in storage (the inventory).
import { createGrid, nearestCell, reachableFrom, contains } from './Pathfinder.js';

export const SURFACE_SLOT = Object.freeze({ wallpaper: 'wallpaper', panel: 'wainscot', floor: 'floor' });

/** What a home should always have: action -> how to call it. Missing ones only cause a warning. */
export const ESSENTIALS = Object.freeze({ eat: 'food bowl', bedtime: 'bed', bathe: 'bathtub', medicine: 'medicine shelf' });

const MIN_FLOOR_Y = 170; // furniture against the back wall
const MAX_ACTIVITIES = 30; // (the activity menu shows them on pages)
const FRONT_GAP = 10; // room to walk in front of the frontmost furniture
const DOOR_CLEAR = { half: 17, top: 150, bottom: 186 };
const WALL_BOTTOM_GAP = 2;

const hasAction = (def, action) => !!def?.actions && (def.actions.primary === action || !!def.actions[action]);

export const defaultItems = (room) => room.furniture.filter((p) => !p.door).map(({ uid, id, x, y }) => ({ uid, id, x, y }));
export const doorPlacements = (room) => room.furniture.filter((p) => p.door);
export const layoutItems = (room, layout) => layout?.items ?? defaultItems(room);

// ------------------------------------------------------------------ effective rooms
/** Activities a furniture type offers, from furniture.json or from the rooms that use it by default. */
function activityTemplates(rooms, defs, id) {
  if (defs[id]?.activities) return defs[id].activities;
  for (const room of Object.values(rooms)) {
    const own = (room.activities ?? []).filter((a) => room.furniture.find((p) => p.uid === a.furniture)?.id === id);
    if (own.length) return own;
  }
  return [];
}

/** One room as the player arranged it, in the same shape as a rooms.json entry. */
export function effectiveRoom(rooms, defs, surfaces, roomId, layout) {
  const room = rooms[roomId];
  if (!layout) return room;
  const out = { ...room, surfaces: { ...room.surfaces } };
  for (const [kind, slot] of Object.entries(SURFACE_SLOT)) {
    const def = surfaces?.[kind]?.[layout[kind]];
    if (def && out.surfaces[slot]) out.surfaces[slot] = { ...out.surfaces[slot], texture: def.texture };
  }
  if (layout.items) {
    const items = layout.items.filter((p) => defs[p.id]); // a piece removed from the game data is skipped
    out.furniture = [...doorPlacements(room), ...items];
    const placed = new Set(items.map((p) => p.uid));
    const defaults = new Set(room.furniture.map((p) => p.uid));
    const activities = (room.activities ?? []).filter((a) => a.behavior || placed.has(a.furniture));
    for (const p of items) {
      if (defaults.has(p.uid)) continue;
      for (const a of activityTemplates(rooms, defs, p.id)) {
        if (!activities.some((o) => o.action === a.action && o.label === a.label)) activities.push({ ...a, furniture: p.uid });
      }
    }
    out.activities = activities.slice(0, MAX_ACTIVITIES);
  }
  return out;
}

export function effectiveRooms(rooms, defs, surfaces, layouts = {}) {
  return Object.fromEntries(Object.keys(rooms).map((id) => [id, effectiveRoom(rooms, defs, surfaces, id, layouts?.[id])]));
}

/** First placed piece with an action: { room, uid, id }. Prefers one room, then menu order. */
export function findAction(rooms, defs, action, prefer = null) {
  const ids = Object.keys(rooms).sort((a, b) => (b === prefer) - (a === prefer) || (rooms[a].order ?? 99) - (rooms[b].order ?? 99));
  for (const id of ids) {
    const p = rooms[id].furniture.find((o) => hasAction(defs[o.id], action));
    if (p) return { room: id, uid: p.uid, id: p.id };
  }
  return null;
}

/** Names of essential pieces that are standing nowhere in the house. */
export const missingEssentials = (rooms, defs) =>
  Object.entries(ESSENTIALS).filter(([action]) => !findAction(rooms, defs, action)).map(([, label]) => label);

/** How many of a furniture type are standing in the house. */
export const placedCount = (rooms, id) => Object.values(rooms).reduce((n, r) => n + r.furniture.filter((p) => p.id === id).length, 0);

// ------------------------------------------------------------------ geometry
/** Solid floor area of a placement, or null for wall pieces, rugs and small movable things. */
export function footprintOf(def, x, y) {
  if (!def.footprint || def.layer !== 'floor' || def.movable) return null;
  const { w, h } = def.footprint;
  return { x: x - w / 2, y: y - h, w, h };
}

/** The picture's rectangle (sprites are anchored at their bottom centre). */
export const boundsOf = (def, x, y) => ({ x: x - def.size[0] / 2, y: y - def.size[1], w: def.size[0], h: def.size[1] });

const overlaps = (a, b, slack = 0) =>
  a.x + slack < b.x + b.w && b.x + slack < a.x + a.w && a.y + slack < b.y + b.h && b.y + slack < a.y + a.h;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(Math.max(lo, hi), v));

/**
 * Indoors or outdoors? furniture.json "outdoor": "only" = garden pieces (trees, the pond), true =
 * wall pieces that may also hang on the garden fence. Other floor pieces go anywhere.
 */
export function roomMismatch(room, def) {
  if (def.outdoor === 'only' && !room.outdoor) return 'outside';
  if (room.outdoor && def.layer === 'wall' && !def.outdoor) return 'inside';
  return null;
}

/** Nearest position inside the zone this kind of piece belongs to (wall, floor, rug). */
export function clampPlacement(room, def, x, y) {
  const [w, h] = def.size;
  const floorTop = room.surfaces.floor.top;
  const wallBottom = (room.surfaces.baseboard?.top ?? floorTop) - WALL_BOTTOM_GAP;
  const px = clamp(Math.round(x), Math.ceil(w / 2) + 2, 478 - Math.ceil(w / 2));
  let py = Math.round(y);
  // outdoors the only "wall" is the fence
  if (def.layer === 'wall') py = clamp(py, room.outdoor ? Math.min(wallBottom, room.surfaces.wainscot.top - 4 + h) : h, wallBottom);
  else if (def.layer === 'decal') py = clamp(py, floorTop + h + 2, 268);
  else if (footprintOf(def, 0, 0)) py = clamp(py, MIN_FLOOR_Y, room.walkable.y2 - FRONT_GAP);
  else py = clamp(py, room.walkable.y1, room.walkable.y2);
  return { x: px, y: py };
}

const approachOf = (def, p) => {
  const [ax, ay] = def.approach ?? [0, 8];
  return { x: p.x + ax, y: p.y + ay };
};

/**
 * Why a piece cannot stand at its position (null = it can): 'zone', 'door', 'overlap', 'blocks',
 * 'outside' (a garden piece indoors) or 'inside' (a picture frame on a garden fence).
 * `others` are all other placements in the room, doors included.
 */
export function placementProblem(room, defs, others, piece) {
  const def = defs[piece.id];
  const misfit = roomMismatch(room, def);
  if (misfit) return misfit;
  const at = clampPlacement(room, def, piece.x, piece.y);
  if (at.x !== piece.x || at.y !== piece.y) return 'zone';
  if (def.layer === 'decal') return null; // rugs go under everything
  const doors = others.filter((p) => p.door);
  const rest = others.filter((p) => !p.door && p.uid !== piece.uid && defs[p.id]);

  if (def.layer === 'wall') {
    const b = boundsOf(def, piece.x, piece.y);
    if (doors.some((d) => overlaps(b, boundsOf(defs[d.id], d.x, d.y)))) return 'door';
    if (rest.some((p) => defs[p.id].layer === 'wall' && overlaps(b, boundsOf(defs[p.id], p.x, p.y), 2))) return 'overlap';
    return null;
  }

  const solid = rest.map((p) => footprintOf(defs[p.id], p.x, p.y)).filter(Boolean);
  const fp = footprintOf(def, piece.x, piece.y);
  if (!fp) return solid.some((r) => contains(r, piece.x, piece.y)) ? 'overlap' : null;

  for (const d of doors) {
    if (overlaps(fp, { x: d.x - DOOR_CLEAR.half, y: DOOR_CLEAR.top, w: DOOR_CLEAR.half * 2, h: DOOR_CLEAR.bottom - DOOR_CLEAR.top })) return 'door';
  }
  if (solid.some((r) => overlaps(fp, r))) return 'overlap';
  // small fixed things (the food bowl) stay free; loose toys just get pushed aside (RoomSystem.build)
  if (rest.some((p) => defs[p.id].layer === 'floor' && !defs[p.id].movable && !footprintOf(defs[p.id], 0, 0) && contains(fp, p.x, p.y))) return 'overlap';
  return blocksTheWay(room, defs, [...rest, piece], doors) ? 'blocks' : null;
}

/** Would this arrangement wall off a door or make a piece of furniture unreachable? */
function blocksTheWay(room, defs, items, doors) {
  const w = room.walkable;
  const grid = createGrid(w, items.map((p) => footprintOf(defs[p.id], p.x, p.y)).filter(Boolean));
  const start = doors[0] ? { x: doors[0].x, y: w.y1 } : { x: room.spawn[0], y: room.spawn[1] };
  const seen = reachableFrom(grid, start.x, start.y);
  const reach = (x, y, near) => {
    const cx = clamp(x, w.x1, w.x2), cy = clamp(y, w.y1, w.y2);
    const cell = nearestCell(grid, cx, cy);
    if (cell < 0 || !seen.has(cell)) return false;
    const p = grid.point(cell);
    return Math.hypot(p.x - cx, p.y - cy) <= near;
  };
  if (doors.some((d) => !reach(d.x, w.y1, 14))) return true;
  return items.some((p) => {
    const def = defs[p.id];
    if (def.layer !== 'floor' || !def.actions) return false;
    const a = approachOf(def, p);
    return !reach(a.x, a.y, 14);
  });
}

/** A free spot for a new piece, as close as possible to a wished-for point (null if it fits nowhere). */
export function findSpot(room, defs, others, id, wish) {
  const def = defs[id];
  if (roomMismatch(room, def)) return null;
  const tried = new Set();
  const spots = [];
  const ys = def.layer === 'wall' ? [8, 146] : [160, 268];
  for (let y = ys[0]; y <= ys[1]; y += 6) for (let x = 6; x <= 474; x += 8) {
    const p = clampPlacement(room, def, x, y);
    const key = `${p.x},${p.y}`;
    if (tried.has(key)) continue;
    tried.add(key);
    spots.push({ ...p, d: (p.x - wish.x) ** 2 + (p.y - wish.y) ** 2 });
  }
  spots.sort((a, b) => a.d - b.d);
  const hit = spots.find((p) => !placementProblem(room, defs, others, { uid: '?', id, x: p.x, y: p.y }));
  return hit ? { x: hit.x, y: hit.y } : null;
}

// ------------------------------------------------------------------ new content in customised rooms
/**
 * Pieces and doors added to rooms.json after a save was made carry `since: <save version>`. Rooms
 * the player never touched simply show them. In a customised room each new piece goes to its
 * usual place, or the nearest free spot; what does not fit goes to storage, and so does anything
 * that stands in front of a new door. Mutates `layouts`; returns the ids for storage.
 */
export function addNewContent(rooms, defs, layouts, fromVersion) {
  const stored = [];
  for (const [roomId, layout] of Object.entries(layouts)) {
    const room = rooms[roomId];
    if (!room || !layout.items) continue;
    const doors = doorPlacements(room);
    if (doors.some((d) => (d.since ?? 0) > fromVersion)) {
      for (const p of [...layout.items]) {
        if (!defs[p.id] || placementProblem(room, defs, [...doors, ...layout.items.filter((o) => o !== p)], p) !== 'door') continue;
        layout.items.splice(layout.items.indexOf(p), 1);
        const spot = findSpot(room, defs, [...doors, ...layout.items], p.id, p);
        if (spot) layout.items.push({ ...p, ...spot });
        else stored.push(p.id);
      }
    }
    for (const p of room.furniture) {
      if (p.door || (p.since ?? 0) <= fromVersion || layout.items.some((o) => o.uid === p.uid)) continue;
      const others = [...doors, ...layout.items];
      const spot = placementProblem(room, defs, others, p) ? findSpot(room, defs, others, p.id, p) : { x: p.x, y: p.y };
      if (spot) layout.items.push({ uid: p.uid, id: p.id, ...spot });
      else stored.push(p.id);
    }
  }
  return stored;
}

// ------------------------------------------------------------------ editing a layout
/** The layout record to edit; the first change copies the room's default placements. */
export function editableItems(room, layouts, roomId) {
  const layout = (layouts[roomId] ??= {});
  layout.items ??= defaultItems(room);
  return layout.items;
}

/** A uid for a newly placed piece: the room's own default uid when that spot is vacant. */
export function newUid(room, items, id, random = Math.random) {
  const used = new Set(items.map((p) => p.uid));
  const own = room.furniture.find((p) => !p.door && p.id === id && !used.has(p.uid));
  if (own) return own.uid;
  let uid;
  do uid = `${id}_${Math.floor(random() * 0xffffff).toString(36)}`; while (used.has(uid));
  return uid;
}
