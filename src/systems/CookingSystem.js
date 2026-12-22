// Home cooking (ADR-31). Pure functions over recipes.json and the pantry.
import { itemDef, countOf, addItem, consumeItem } from './InventorySystem.js';

/** All recipes in menu order with what the player has: { id, def, makes, ingredients[], ready }. */
export function recipeList(content, inventory, { season = null, bake = null } = {}) {
  return Object.entries(content.recipes.recipes)
    .filter(([, r]) => (!season || !r.season || r.season === season) && (bake === null || !!r.bake === bake))
    .sort((a, b) => a[1].order - b[1].order)
    .map(([id, r]) => {
      const ingredients = Object.entries(r.needs).map(([item, need]) => {
        const have = countOf(inventory, content, item);
        return { id: item, def: itemDef(content, item), need, have, enough: have >= need };
      });
      return { id, def: itemDef(content, r.makes[0]), makes: r.makes[1], ingredients, ready: ingredients.every((i) => i.enough), season: r.season ?? null, bake: !!r.bake };
    });
}

/** Use up the ingredients and put the dish in the pantry. Null when something is missing. */
export function cook(content, inventory, id, { season = null, servings = null } = {}) {
  const r = recipeList(content, inventory, { season }).find((e) => e.id === id);
  if (!r?.ready) return null;
  for (const i of r.ingredients) for (let n = 0; n < i.need; n++) consumeItem(inventory, content, i.id);
  const count = servings ?? r.makes;
  addItem(inventory, content, r.def.id, count);
  return { id: r.def.id, def: r.def, count, used: r.ingredients };
}
