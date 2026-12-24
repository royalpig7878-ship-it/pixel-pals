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
import lighting from './lighting.json';
import surfaces from './surfaces.json';
import memories from './memories.json';
import garden from './garden.json';
import recipes from './recipes.json';
import tricks from './tricks.json';
import family from './family.json';
import behaviors from './behaviors.json';
import bond from './bond.json';
import weather from './weather.json';
import routines from './routines.json';
import quests from './quests.json';
import activities from './activities.json';
import petAnchors from './pet-anchors.json';
import petColours from './pet-colours.json';
import looks from './looks.json';
import fishing from './fishing.json';
import contests from './contests.json';
import festivals from './festivals.json';
import away from './away.json';
import assets from './assets.json';
import { resolveCreatures } from './resolve.js';
import { decorIconOrder } from './decor-icons.js';

const creatures = resolveCreatures(rawCreatures, animationSets, evolution);

export const Data = Object.freeze({ creatures, animationSets, personalities, needs, eggs, furniture, rooms, lighting, surfaces, assets, food, items, evolution, preferences, shop, progression, minigames, sounds, garden, recipes, tricks, petAnchors, petColours, looks, memories, family, behaviors, bond, weather, routines, quests, activities, fishing, contests, festivals, away });

const decorIcons = new Map(decorIconOrder(furniture, surfaces).map((id, i) => [id, i]));
/** Frame of a furniture piece or surface in the 'decor_icons' thumbnail sheet. */
export const decorIcon = (id) => decorIcons.get(id) ?? 0;

/** Index of a named frame in a UI sheet, e.g. frameIndex('emotes', 'heart'). */
export function frameIndex(sheet, name) {
  const i = assets.frameNames[sheet]?.indexOf(name) ?? -1;
  if (i < 0) throw new Error(`Unknown frame '${name}' in sheet '${sheet}'`);
  return i;
}
