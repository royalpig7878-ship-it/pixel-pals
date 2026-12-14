import { Data } from '../data/index.js';

const HALF = 16; // accessories are 32x32 with their anchor in the middle
const POINT = { head: [0, 1], face: [2, 3], neck: [0, 4] }; // indices into a pet-anchors.json entry

/**
 * Hats, glasses and scarves on top of a creature sprite (ADR-30). Works for any sprite that plays
 * a creature sheet: call sync() whenever the sprite moved or changed frame and the pieces follow
 * the head, eyes and neck of that exact frame (src/data/pet-anchors.json, generated with the art).
 */
export class Outfit {
  constructor(scene, sprite, { oneEyed = false, container = null } = {}) {
    this.scene = scene;
    this.sprite = sprite;
    this.oneEyed = oneEyed;
    this.container = container;
    this.pieces = {}; // slot -> image
  }

  /** outfit: { head, face, neck } with item ids or null. */
  set(outfit) {
    for (const slot of Object.keys(POINT)) {
      const def = Data.items.items[outfit?.[slot]];
      if (!def) {
        this.pieces[slot]?.destroy();
        delete this.pieces[slot];
        continue;
      }
      if (!this.pieces[slot]) {
        this.pieces[slot] = this.scene.add.image(0, 0, 'accessories', 0);
        this.container?.add(this.pieces[slot]);
      }
      this.pieces[slot].setData('column', def.frame);
    }
    this.sync();
    return this;
  }

  sync() {
    const s = this.sprite;
    if (!s.scene) return;
    const sheet = Data.petAnchors.sets[Data.petAnchors.sheets[s.texture.key]];
    const columns = this.columns ??= s.texture.source[0].width / s.frame.width;
    const frame = Number(s.frame.name) || 0;
    const at = sheet?.[Math.floor(frame / columns)]?.[frame % columns];
    const row = (s.frame.width > 32 ? 1 : 0) + (this.oneEyed ? 2 : 0);
    const cols = Object.values(Data.items.items).filter((i) => i.category === 'accessory').length;
    const sin = Math.sin(s.rotation), cos = Math.cos(s.rotation);
    for (const [slot, img] of Object.entries(this.pieces)) {
      img.setVisible(!!at && s.visible);
      if (!at) continue;
      const [ix, iy] = POINT[slot];
      const dx = (at[ix] - s.frame.width / 2) * s.scaleX * (s.flipX ? -1 : 1);
      const dy = (at[iy] - s.frame.height) * s.scaleY; // creature sprites stand on their bottom edge
      const round = s.rotation ? (v) => v : Math.round;
      img.setPosition(round(s.x + dx * cos - dy * sin), round(s.y + dx * sin + dy * cos))
        .setFrame(row * cols + img.getData('column')).setOrigin(HALF / 32).setFlipX(s.flipX)
        .setScale(s.scaleX, s.scaleY).setRotation(s.rotation).setAlpha(s.alpha);
      if (!this.container) img.setDepth(s.depth + 0.2);
    }
  }

  destroy() {
    for (const img of Object.values(this.pieces)) img.destroy();
    this.pieces = {};
  }
}
