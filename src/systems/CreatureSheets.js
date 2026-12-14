import { registerSheetAnimations } from './AnimationSystem.js';

/**
 * Creature sheets are loaded when they are needed (ADR-38): every species has a dozen of them, and
 * a pet wears one at a time. The babies come with the game (eggs, title screen); the rest goes
 * through here. Uses the game-wide texture manager, so a sheet is only ever loaded once.
 */
const loading = new Map(); // texture key -> promise

function loadSheet(scene, def, creature) {
  const textures = scene.sys.textures;
  if (textures.exists(def.key)) return Promise.resolve(true);
  if (!loading.has(def.key)) {
    const img = new Image();
    const done = new Promise((resolve) => {
      img.onload = () => {
        if (!textures.exists(def.key)) textures.addSpriteSheet(def.key, img, { frameWidth: def.frameWidth, frameHeight: def.frameHeight });
        registerSheetAnimations(scene.sys.anims, def, creature.animations);
        resolve(true);
      };
      img.onerror = () => { console.warn(`[CreatureSheets] could not load ${def.url}`); resolve(false); };
    }).finally(() => loading.delete(def.key));
    loading.set(def.key, done);
    img.src = def.url;
  }
  return loading.get(def.key);
}

/** Load the given sprite sheets of a creature if they are missing. Resolves false if one failed. */
export async function ensureSheets(scene, defs, creature) {
  const res = await Promise.all(defs.map((d) => loadSheet(scene, d, creature)));
  return res.every(Boolean);
}

export const hasSheet = (scene, def) => scene.sys.textures.exists(def.key);

/** A sheet that can stand in for a missing one (offline before it was ever loaded). */
export const orBaby = (scene, def, creature) => (hasSheet(scene, def) ? def : creature.sprites.baby);
