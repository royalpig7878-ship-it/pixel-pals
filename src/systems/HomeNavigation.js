// Home navigation (ADR-14). Pure functions over src/data/rooms.json so they are unit-tested
// without Phaser. Rooms are connected by doors: a door is a furniture placement with
//   "door": { "to": "<roomId>", "arrive": "<uid of the matching door in that room>" }
// Travel between non-adjacent rooms follows the shortest chain of doors (BFS).

/** Rooms sorted for menus (by "order", then id). */
export function roomList(rooms) {
  return Object.entries(rooms)
    .map(([id, def]) => ({ id, ...def }))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.id.localeCompare(b.id));
}

/** All doors in a room: [{ uid, to, arrive, x, y }]. */
export function doorsOf(rooms, roomId) {
  return (rooms[roomId]?.furniture ?? [])
    .filter((p) => p.door)
    .map((p) => ({ uid: p.uid, to: p.door.to, arrive: p.door.arrive, x: p.x, y: p.y }));
}

/**
 * Shortest route from one room to another as a list of hops:
 *   [{ from, to, exit: <door uid in `from`>, arrive: <door uid in `to`> }, ...]
 * [] when already there, null when unreachable or a room is unknown / locked.
 */
export function findRoute(rooms, from, to) {
  if (!rooms[from] || !rooms[to] || rooms[to].unlocked === false) return null;
  if (from === to) return [];
  const prev = new Map([[from, null]]);
  const queue = [from];
  while (queue.length) {
    const room = queue.shift();
    for (const d of doorsOf(rooms, room)) {
      if (prev.has(d.to) || !rooms[d.to] || rooms[d.to].unlocked === false) continue;
      prev.set(d.to, { from: room, to: d.to, exit: d.uid, arrive: d.arrive });
      if (d.to === to) {
        const route = [];
        for (let hop = prev.get(to); hop; hop = prev.get(hop.from)) route.unshift(hop);
        return route;
      }
      queue.push(d.to);
    }
  }
  return null;
}

/**
 * Problems with the door graph (used by tests and logged in dev builds): doors that lead to
 * unknown rooms, arrival doors that do not exist or do not lead back, unreachable rooms.
 */
export function validateDoors(rooms, startRoom = Object.keys(rooms)[0]) {
  const problems = [];
  for (const roomId of Object.keys(rooms)) {
    for (const d of doorsOf(rooms, roomId)) {
      if (!rooms[d.to]) { problems.push(`${roomId}/${d.uid}: leads to unknown room '${d.to}'`); continue; }
      const back = doorsOf(rooms, d.to).find((o) => o.uid === d.arrive);
      if (!back) problems.push(`${roomId}/${d.uid}: arrival door '${d.arrive}' not found in '${d.to}'`);
      else if (back.to !== roomId || back.arrive !== d.uid) problems.push(`${roomId}/${d.uid}: '${d.to}/${d.arrive}' does not lead back`);
    }
  }
  for (const roomId of Object.keys(rooms)) {
    if (rooms[roomId].unlocked !== false && !findRoute(rooms, startRoom, roomId)) problems.push(`${roomId}: unreachable from ${startRoom}`);
  }
  return problems;
}

/** Can this creature do this furniture action? (e.g. only some creatures use the scratching post) */
export function canPerform(actionCfg, creature) {
  const cats = actionCfg?.requires?.categories;
  return !cats || cats.includes(creature?.category);
}

/**
 * Contextual activity menu: the current room's activities first, then the rest of the home
 * (each labelled with its room). Activities the creature cannot do are marked unavailable.
 */
export function activityMenu(rooms, furnitureDefs, currentRoom, creature, extra = []) {
  const entry = (roomId, a) => {
    // (activities with a `behavior` are things the pet does without furniture, e.g. exploring the garden)
    const placement = rooms[roomId].furniture.find((p) => p.uid === a.furniture);
    const cfg = furnitureDefs[placement?.id]?.actions?.[a.action];
    return { ...a, room: roomId, roomName: rooms[roomId].name, here: roomId === currentRoom, available: canPerform(cfg, creature) };
  };
  // `extra`: things the pet does wherever it is (bond unlocks such as dancing together, ADR-47)
  const here = [...(rooms[currentRoom]?.activities ?? []), ...extra].map((a) => entry(currentRoom, a));
  const elsewhere = roomList(rooms)
    .filter((r) => r.id !== currentRoom && r.unlocked !== false)
    .flatMap((r) => (r.activities ?? []).map((a) => entry(r.id, a)));
  return { here, elsewhere };
}

/** Room a sleeping pet belongs in: the current one if it has a bed, else the first room that does. */
export function roomWithAction(rooms, furnitureDefs, action, prefer) {
  const has = (id) => rooms[id]?.furniture.some((p) => {
    const a = furnitureDefs[p.id]?.actions;
    return a && (a.primary === action || a[action]);
  });
  if (prefer && has(prefer)) return prefer;
  return roomList(rooms).find((r) => has(r.id))?.id ?? null;
}
