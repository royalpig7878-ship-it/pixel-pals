// Single entry point for all data-driven content. Gameplay code reads content from here
// and never hard-codes creature, egg, furniture or room definitions.
import rawCreatures from './creatures.json';
import animationSets from './animation-sets.json';
import personalities from './personalities.json';
import needs from './needs.json';
import eggs from './eggs.json';
import furniture from './furniture.json';
import food from './food.json';
import items from './items.json';
import evolution from './evolution.json';
import preferences from './preferences.json';
import shop from './shop.json';
import progression from './progression.json';
import minigames from './minigames.json';
import sounds from './sounds.json';
import rooms from './rooms.json';
import assets from './assets.json';
import { resolveCreatures } from './resolve.js';

const creatures = resolveCreatures(rawCreatures, animationSets, evolution);

export const Data = Object.freeze({ creatures, animationSets, personalities, needs, eggs, furniture, rooms, assets, food, items, evolution, preferences, shop, progression, minigames, sounds });

/** Index of a named frame in a UI sheet, e.g. frameIndex('emotes', 'heart'). */
export function frameIndex(sheet, name) {
  const i = assets.frameNames[sheet]?.indexOf(name) ?? -1;
  if (i < 0) throw new Error(`Unknown frame '${name}' in sheet '${sheet}'`);
  return i;
}
