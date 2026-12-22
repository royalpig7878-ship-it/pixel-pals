import { COLORS } from '../config/constants.js';
import { view } from '../config/view.js';
import { gameState } from '../core/GameState.js';
import { animKey } from '../systems/AnimationSystem.js';
import { Outfit } from '../entities/Outfit.js';
import { LookCover } from '../entities/LookCover.js';
import { ensureSheets, hasSheet } from '../systems/CreatureSheets.js';
import { sfx } from '../systems/sfx.js';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { ItemBrowser } from './ItemBrowser.js';

const SIDE = 96; // width of the mirror next to the panel (upright: above it)
const MIRROR_H = 118;

/**
 * A live picture of a pet in its outfit, for menus (default: the pet the player is with). Returns
 * the sprite; both it and its accessories are added to `container`. A pet that was not on screen
 * yet appears as soon as its sheet is loaded.
 */
export function addPortrait(scene, container, x, y, scale = 2, pet = gameState.pet) {
  const creature = gameState.creatureOf(pet);
  const wanted = gameState.spriteOf(pet);
  const sprite = scene.add.sprite(x, y, creature.sprites.baby.key, 0).setOrigin(0.5, 1).setScale(scale).setVisible(false);
  container.add(sprite);
  const outfit = new Outfit(scene, sprite, { oneEyed: creature.oneEyed, container });
  const cover = new LookCover(scene, sprite, { container }).set(pet.look);
  const show = () => {
    if (!sprite.scene) return; // the menu is closed again
    const def = hasSheet(scene, wanted) ? wanted : creature.sprites.baby;
    sprite.setTexture(def.key, 0).setVisible(true);
    const key = animKey(def.key, 'idle');
    if (scene.anims.exists(key)) sprite.play(key);
    outfit.columns = null; // (an older pet has bigger frames)
    outfit.set(pet.outfit);
  };
  if (hasSheet(scene, wanted)) show();
  else ensureSheets(scene, [wanted], creature).then(show);
  const follow = () => { outfit.sync(); cover.sync(); };
  scene.events.on('postupdate', follow);
  sprite.once('destroy', () => { scene.events.off('postupdate', follow); cover.destroy(); });
  sprite.outfit = outfit;
  return sprite;
}

/** The wardrobe: everything the pet can wear, tried on in front of a mirror. Resolves when closed. */
export class WardrobeMenu extends ItemBrowser {
  constructor(scene, onDone) {
    const slots = gameState.content.items.slots;
    super(scene, { title: 'Wardrobe', tabs: Object.entries(slots).map(([id, s]) => ({ id, label: s.label })), shift: SIDE / 2, above: MIRROR_H + 2 });
    this.onDone = onDone;
    this.emptyText = 'Nothing yet. The shop sells accessories.';
    const mx = view.tall ? Math.round((view.w - SIDE) / 2) : this.x - SIDE - 2;
    const my = view.tall ? this.y - MIRROR_H - 2 : this.y + 20;
    this.layer.add(new NineSlice(scene, mx, my, SIDE, MIRROR_H, 'panels', 0));
    this.layer.add(scene.add.rectangle(mx + 8, my + 8, SIDE - 16, 88, 0xcfe6f2).setOrigin(0).setStrokeStyle(1, 0x8fb4cc));
    this.layer.add(scene.add.ellipse(mx + SIDE / 2, my + 90, 56, 9, 0xb4d2e2));
    this.portrait = addPortrait(scene, this.layer, mx + SIDE / 2, my + 91);
    this.layer.add(new PixelText(scene, mx + SIDE / 2, my + 102, gameState.pet.name, { ink: true, origin: [0.5, 0], color: COLORS.ink }));
    this.start();
  }

  entries(slot) {
    const items = gameState.content.items.items;
    return Object.keys(items)
      .filter((id) => items[id].category === 'accessory' && items[id].slot === slot && gameState.itemCount(id) > 0)
      .map((id) => {
        const on = gameState.outfit[slot] === id;
        const others = gameState.wearers(id);
        const line = on ? `${gameState.pet.name} is wearing this` : others.length ? `${others[0].name} is wearing this` : '';
        // the last one in the house moves over from the other pet
        const take = !on && others.length >= gameState.itemCount(id);
        return { id, def: gameState.itemDef(id), highlight: on, lines: [line], action: on ? 'Take off' : take ? 'Swap' : 'Put on' };
      });
  }

  act(e) {
    gameState.toggleWear(e.id);
    sfx('brush');
    this.portrait.outfit.set(gameState.outfit);
    this.refresh();
  }

  finish() {
    this.close();
  }

  close() {
    if (this.closed) return;
    super.close();
    this.onDone?.(null);
  }
}
