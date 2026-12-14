// Inventory (ADR-16). Pure functions over the saved `player.inventory` object ({ itemId: count }).
// Foods (src/data/food.json) and care items (src/data/items.json) share one inventory.
// Furniture in storage and owned wallpapers/floors (Phase 7) live in it too.
// "Staple" foods are always available and never run out. The shop arrives in Phase 6;
// until then items come from the starter pantry and fridge finds.
import { SURFACE_KINDS } from '../data/decor-icons.js';

/** Definition of a food, item, furniture piece or room surface, with its `kind`. */
export function itemDef(content, id) {
  const f = content.food?.foods?.[id];
  if (f) return { id, kind: 'food', ...f };
  const i = content.items?.items?.[id];
  if (i) return { id, kind: 'item', ...i };
  const piece = content.furniture?.[id];
  if (piece && piece.category !== 'door') return { id, kind: 'furniture', ...piece };
  for (const slot of SURFACE_KINDS) {
    const s = content.surfaces?.[slot]?.[id];
    if (s) return { id, kind: 'surface', slot, maxOwned: 1, staple: !!s.starter, ...s };
  }
  return null;
}

export function countOf(inventory, content, id) {
  const def = itemDef(content, id);
  if (!def) return 0;
  if (def.staple) return Infinity;
  return Math.max(0, inventory?.[id] ?? 0);
}

export const hasItem = (inventory, content, id, n = 1) => countOf(inventory, content, id) >= n;

/** Add n of an item. Unknown ids are rejected. Returns the new count. */
export function addItem(inventory, content, id, n = 1) {
  const def = itemDef(content, id);
  if (!def) throw new Error(`Unknown item '${id}'`);
  if (def.staple) return Infinity;
  inventory[id] = Math.max(0, (inventory[id] ?? 0) + n);
  return inventory[id];
}

/** Use one item. Returns false (and changes nothing) if there is none. */
export function consumeItem(inventory, content, id) {
  if (!hasItem(inventory, content, id)) return false;
  const def = itemDef(content, id);
  if (!def.staple) {
    inventory[id] -= 1;
    if (inventory[id] <= 0) delete inventory[id];
  }
  return true;
}

/** Foods the player can serve right now, grouped and ordered by category, staples first. */
export function availableFoods(inventory, content) {
  const cats = content.food.categories;
  return Object.keys(content.food.foods)
    .map((id) => itemDef(content, id))
    .filter((f) => countOf(inventory, content, f.id) > 0)
    .map((f) => ({ ...f, count: countOf(inventory, content, f.id) }))
    .sort((a, b) => (cats[a.category]?.order ?? 99) - (cats[b.category]?.order ?? 99) || (b.staple ? 1 : 0) - (a.staple ? 1 : 0));
}

/** A fresh copy of the starter pantry (new games and the v3 save migration). */
export function starterInventory(content) {
  return { ...(content.food?.starterPantry ?? {}), ...(content.garden?.starterSeeds ?? {}) };
}

/** Weighted pick from a {id: weight} pool. */
export function weightedItem(pool, random = Math.random) {
  const entries = Object.entries(pool).filter(([, w]) => w > 0);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  if (!total) return null;
  let r = random() * total;
  for (const [id, w] of entries) {
    r -= w;
    if (r < 0) return id;
  }
  return entries[entries.length - 1][0];
}
